import type {
  QuestionnaireDataService,
  DataPipelineService,
  AppServerService,
  RemoteConfigService,
  ProtocolConfig,
  AssessmentConfig,
  Question,
  QuestionnaireResult,
  StorageService,
  LoggerService,
  EventBus,
} from '../types';
import { EVENTS } from './EventBus';
import { SchemaType } from './pipeline';
import { repairUtf8, repairUtf8Deep } from './utf8';

const STORAGE_KEY = '@radarbase/questionnaire_definitions';
const DEFAULT_QUESTIONNAIRE_TYPE = '_armt';
const DEFAULT_QUESTIONNAIRE_FORMAT = '.json';
const GIT_API_URI = 'https://api.github.com/repos';
const MAX_RETRY_ATTEMPTS = 2;
const RETRY_BASE_DELAY_MS = 1_000;

/** Remote config key — 'appserver' (default) or 'github' for direct GitHub API calls. */
const GITHUB_FETCH_STRATEGY_KEY = 'github_fetch_strategy';

type FetchStrategy = 'appserver' | 'github';

async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxAttempts = MAX_RETRY_ATTEMPTS,
  baseDelay = RETRY_BASE_DELAY_MS,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (e) {
      lastError = e;
      if (attempt < maxAttempts - 1) {
        await new Promise(r => setTimeout(r, baseDelay * Math.pow(2, attempt)));
      }
    }
  }
  throw lastError;
}

export class DefaultQuestionnaireDataService implements QuestionnaireDataService {
  private definitions: Map<string, Question[]> = new Map();
  /** Kept apart from `definitions` so sign-out's `clear()` doesn't lose them. */
  private bundled = new Map<string, Question[]>();
  private localOnly = new Set<string>();
  /** Whether the on-disk cache has been read. `definitions.size` can't say: bundled entries fill it too. */
  private cacheRestored = false;
  private fetchStrategy: FetchStrategy = 'appserver';
  /** The last protocol and language loaded, so `refresh()` can repeat that load. */
  private lastProtocol: ProtocolConfig | null = null;
  private lastLanguage = 'en';
  /** Set only for the duration of a `refresh()`, which is what lets the loop past its cache check. */
  private refreshing = false;

  constructor(
    private readonly storage: StorageService,
    private readonly logger: LoggerService,
    private readonly bus: EventBus,
    private readonly pipeline: DataPipelineService,
    private readonly appServer: AppServerService,
    private readonly remoteConfig: RemoteConfigService,
  ) { }

  async loadDefinitions(
    protocol: ProtocolConfig,
    language = 'en',
    options?: { refetch?: boolean },
  ): Promise<void> {
    // Kept so `refresh()` can re-run this without the caller having to hold the protocol itself —
    // the sync button is pressed from a header that knows nothing about protocols.
    this.lastProtocol = protocol;
    this.lastLanguage = language;

    // Resolve fetch strategy from remote config
    await this.resolveFetchStrategy();

    await this.restoreCachedDefinitions();

    // Fetch definitions for each assessment that has a questionnaire config
    for (const assessment of protocol.protocols) {
      if (!assessment.questionnaire?.repository) continue;
      // Already held is already good enough on a normal load — the definitions rarely change and a
      // refetch per launch would cost a request each. `refresh()` is the way to say otherwise.
      if (!this.refreshing && !options?.refetch && this.definitions.has(assessment.name)) continue;

      try {
        const questions = await retryWithBackoff(() =>
          this.fetchQuestionnaire(assessment, language),
        );
        if (questions.length > 0) {
          this.definitions.set(assessment.name, formatQuestionHeaders(questions));
        }
      } catch (e) {
        this.logger.log(
          `Failed to fetch questionnaire for ${assessment.name} after retries: ${e}`,
        );
        // Try English fallback if language-specific fetch failed
        if (language !== 'en') {
          try {
            const questions = await retryWithBackoff(() =>
              this.fetchQuestionnaire(assessment, 'en'),
            );
            if (questions.length > 0) {
              this.definitions.set(assessment.name, formatQuestionHeaders(questions));
            }
          } catch {
            this.logger.log(`Fallback fetch also failed for ${assessment.name}`);
          }
        }
      }
    }

    await this.persist();
    this.logger.log(`QuestionnaireDataService: loaded ${this.definitions.size} definitions`);
  }

  /** Folds the on-disk cache into `definitions`, once. */
  private async restoreCachedDefinitions(): Promise<void> {
    if (this.cacheRestored) return;
    this.cacheRestored = true;
    const cached = await this.storage.get<Record<string, Question[]>>(STORAGE_KEY);
    if (!cached) return;
    for (const [name, questions] of Object.entries(cached)) {
      // Repaired on the way out: a definition cached before the decoding fix is never refetched
      // (see the `has` check in `loadDefinitions`), so this is its only chance to heal.
      this.definitions.set(name, repairUtf8Deep(questions));
    }
  }

  registerBundled(assessmentName: string, questions: Question[], options?: { localOnly?: boolean }): void {
    const formatted = formatQuestionHeaders(questions);
    this.definitions.set(assessmentName, formatted);
    this.bundled.set(assessmentName, formatted);
    if (options?.localOnly) this.localOnly.add(assessmentName);
  }

  /**
   * Re-fetch every definition, ignoring what is already held.
   *
   * Registered as a sync step, so the header's refresh reaches questionnaire text as well as the
   * schedule. Without it a definition is fetched once and kept for the life of the install: a study
   * that fixes a typo, adds a translation, or corrects mis-encoded copy has no way to reach a
   * participant who already has the old version.
   *
   * A no-op before the first `loadDefinitions` — there is no protocol yet to say what to fetch.
   */
  async refresh(): Promise<void> {
    if (!this.lastProtocol) return;
    this.refreshing = true;
    try {
      await this.loadDefinitions(this.lastProtocol, this.lastLanguage);
    } finally {
      this.refreshing = false;
    }
  }

  async getQuestions(assessmentName: string): Promise<Question[]> {
    // Not held yet: the cache may still have it.
    if (!this.definitions.has(assessmentName)) await this.restoreCachedDefinitions();
    return this.definitions.get(assessmentName) ?? this.bundled.get(assessmentName) ?? [];
  }

  async submitResult(result: QuestionnaireResult): Promise<void> {
    if (this.localOnly.has(result.assessmentName)) {
      this.logger.log(`Demo questionnaire not uploaded: ${result.assessmentName}`, result.answers);
      this.bus.emit(EVENTS.QUESTIONNAIRE_COMPLETED, result);
      return;
    }
    await this.pipeline.submit(SchemaType.ASSESSMENT, {
      task: { name: result.assessmentName, timestamp: result.taskTimestamp },
      data: {
        answers: result.answers,
        timestamps: result.timestamps,
        startTime: result.startTime,
        endTime: result.endTime,
      },
    });
    await this.pipeline.submit(SchemaType.TIMEZONE, {});
    await this.pipeline.flush();

    this.bus.emit(EVENTS.QUESTIONNAIRE_COMPLETED, result);
    this.logger.log(`Questionnaire submitted: ${result.assessmentName}`);
  }

  async clear(): Promise<void> {
    this.definitions.clear();
    this.cacheRestored = false;
    await this.storage.set(STORAGE_KEY, null);
  }

  // ---------------------------------------------------------------------------
  // Private
  // ---------------------------------------------------------------------------

  private async resolveFetchStrategy(): Promise<void> {
    try {
      const config = await this.remoteConfig.forceFetch();
      const strategy = config.getOrDefault(GITHUB_FETCH_STRATEGY_KEY, 'appserver');
      this.fetchStrategy = strategy === 'github' ? 'github' : 'appserver';
    } catch {
      this.fetchStrategy = 'appserver';
    }
    this.logger.log(`Questionnaire fetch strategy: ${this.fetchStrategy}`);
  }

  private async fetchQuestionnaire(
    assessment: AssessmentConfig,
    language: string,
  ): Promise<Question[]> {
    const metadata = assessment.questionnaire!;
    const githubUrl = formatQuestionnaireUri(metadata.repository!, metadata.name, language);

    this.logger.log(
      `Fetching questionnaire for ${assessment.name} via ${this.fetchStrategy}: ${githubUrl}`,
    );

    const data =
      this.fetchStrategy === 'appserver'
        ? await this.fetchViaAppServer(githubUrl)
        : await this.fetchDirectFromGithub(githubUrl);

    return parseGithubContent(data);
  }

  private async fetchViaAppServer(githubUrl: string): Promise<any> {
    return this.appServer.fetchFromGithub(githubUrl);
  }

  private async fetchDirectFromGithub(githubUrl: string): Promise<any> {
    const response = await fetch(githubUrl);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    // Not `response.json()`: that decodes with the response's charset, and raw GitHub content comes
    // back without one, so iOS reads UTF-8 as Latin-1 — see `repairUtf8`.
    return JSON.parse(repairUtf8(await response.text()));
  }

  private async persist(): Promise<void> {
    const obj: Record<string, Question[]> = {};
    for (const [name, questions] of this.definitions) {
      obj[name] = questions;
    }
    await this.storage.set(STORAGE_KEY, obj);
  }
}

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

/** Parse GitHub API content response (base64-encoded) or direct JSON array. */
function parseGithubContent(data: any): Question[] {
  // GitHub API returns { content: base64, encoding: 'base64' }
  if (data.content && data.encoding === 'base64') {
    // `decodeBase64Utf8`, not bare `atob`: see the note on that function. `atob` hands back one
    // character per byte, so every curly quote and dash in the study's copy arrives in pieces.
    return JSON.parse(decodeBase64Utf8(data.content)) as Question[];
  }
  // Direct JSON array (raw content or appserver proxy)
  if (Array.isArray(data)) return data as Question[];

  throw new Error('Unexpected response format');
}

/**
 * Build a GitHub API URL for a questionnaire definition.
 *
 * Input repository URL pattern:
 *   https://raw.githubusercontent.com/ORG/REPO/BRANCH/PATH/
 * Output:
 *   https://api.github.com/repos/ORG/REPO/contents/PATH/NAME/NAME_armt_LANG.json?ref=BRANCH
 */
/**
 * Decodes base64 content from the GitHub contents API as UTF-8.
 *
 * `atob` alone is not enough: it returns a *binary string* — one character per byte — so a multi-byte
 * UTF-8 character is split into separate characters. A curly apostrophe (`’`, bytes E2 80 99) comes
 * out as `â` followed by two control characters, which is why questionnaire text showed up as
 * "Aesopâs fables" and "Press âStartâ".
 *
 * So: take `atob`'s bytes back out and decode them properly.
 */
function decodeBase64Utf8(base64: string): string {
  const binary = atob(base64.replace(/\s/g, ''));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  if (typeof TextDecoder !== 'undefined') {
    return new TextDecoder('utf-8').decode(bytes);
  }
  // Fallback for runtimes without TextDecoder: percent-encode each byte, which decodeURIComponent
  // then reads as UTF-8.
  return decodeURIComponent(
    Array.from(bytes, (byte) => `%${byte.toString(16).padStart(2, '0')}`).join(''),
  );
}

function formatQuestionnaireUri(repository: string, name: string, language: string): string {
  try {
    const url = new URL(repository);
    const parts = url.pathname.split('/').filter(Boolean);
    const org = parts[0];
    const repo = parts[1];
    const branch = parts[2] ?? 'master';
    const directory = parts.slice(3).join('/');

    const langSuffix = language !== 'en' ? `_${language}` : '';
    const fileName = `${name}${DEFAULT_QUESTIONNAIRE_TYPE}${langSuffix}${DEFAULT_QUESTIONNAIRE_FORMAT}`;
    const path = directory ? `${directory}/${name}/${fileName}` : `${name}/${fileName}`;

    return `${GIT_API_URI}/${org}/${repo}/contents/${path}?ref=${branch}`;
  } catch {
    const langSuffix = language !== 'en' ? `_${language}` : '';
    return `${repository}${name}/${name}${DEFAULT_QUESTIONNAIRE_TYPE}${langSuffix}${DEFAULT_QUESTIONNAIRE_FORMAT}`;
  }
}

function formatQuestionHeaders(questions: Question[]): Question[] {
  const groupHeaders: Record<string, string> = {};

  for (const q of questions) {
    if (q.matrix_group_name && q.section_header) {
      if (!groupHeaders[q.matrix_group_name]) {
        groupHeaders[q.matrix_group_name] = q.section_header;
      }
    }
  }

  return questions.map(q => {
    if (q.matrix_group_name && !q.section_header && groupHeaders[q.matrix_group_name]) {
      return { ...q, section_header: groupHeaders[q.matrix_group_name] };
    }
    return q;
  });
}

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

export const questionnaireDataServiceFactory = (deps: {
  storage: StorageService;
  logger: LoggerService;
  eventBus: EventBus;
  dataPipeline: DataPipelineService;
  appServer: AppServerService;
  remoteConfig: RemoteConfigService;
}) =>
  new DefaultQuestionnaireDataService(
    deps.storage,
    deps.logger,
    deps.eventBus,
    deps.dataPipeline,
    deps.appServer,
    deps.remoteConfig,
  );
