import type {
  Task,
  TaskState,
  OnDemandTask,
  ProtocolConfig,
  AssessmentConfig,
  MultiLanguageText,
  StorageService,
  LoggerService,
  EventBus,
  AppServerService,
  QuestionnaireDataService,
} from '../types';
import { EVENTS } from './EventBus';
import { ScheduleServiceBase } from './ScheduleService';

const FETCH_TIMEOUT_MS = 8_000;
const MAX_RETRY_ATTEMPTS = 3;
const RETRY_BASE_DELAY_MS = 1_000;
const PROTOCOL_VERSION_KEY = '@radarbase/protocol_version';
const PROTOCOL_CACHE_KEY = '@radarbase/protocol';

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

/**
 * Appserver-driven schedule service — fetches the protocol and schedule from
 * the RADAR appserver and caches locally. The protocol provides the assessment
 * catalog (questionnaire repo URLs, metadata); `QuestionnaireDataService` then
 * fetches the actual questionnaire definitions from GitHub. Falls back to the
 * cached data if the server is unreachable.
 *
 * Extends `ScheduleServiceBase` which provides all common state management
 * (refresh timer, state transitions, storage, UI helpers).
 */
export class AppserverScheduleService extends ScheduleServiceBase {
  private cachedProtocolVersion: string | null = null;
  private assessmentMap = new Map<string, AssessmentConfig>();

  constructor(
    storage: StorageService,
    logger: LoggerService,
    bus: EventBus,
    appServer: AppServerService,
    private readonly questionnaireData: QuestionnaireDataService,
  ) {
    super(storage, logger, bus, appServer);
  }

  override destroy(): void {
    super.destroy();
    this.cachedProtocolVersion = null;
    this.assessmentMap.clear();
    void this.storage.set(PROTOCOL_VERSION_KEY, null);
  }

  /** On-demand assessments come from the protocol; the server schedules no tasks for them. */
  override getOnDemandTasks(): OnDemandTask[] {
    return [...this.assessmentMap.values()]
      .filter((a) => a.type?.toLowerCase() === 'on_demand')
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map((a) => ({
        assessmentName: a.name,
        title: a.name,
        taskType: a.questionnaire?.type,
        iconUrl: a.icon,
        estimatedMinutes: a.estimatedCompletionTime,
        nQuestions: a.nQuestions,
        startText: resolveMLText(a.startText),
        endText: resolveMLText(a.endText),
      }));
  }

  async fetchSchedule(): Promise<void> {
    // 0. Make sure the app server knows this project/subject before asking it for their data.
    await this.ensureRegistered();

    // 1. Fetch protocol (assessment catalog) — drives questionnaire definitions
    await this.fetchProtocol();

    // 2. Fetch task schedule from appserver
    const fromServer = await this.fetchTaskSchedule();

    await this.pruneTrackingSets();
    await this.persist();
    await this.refreshStates();
    // `fromServer` is false when the fetch failed and the cached schedule was kept.
    this.bus.emit(EVENTS.SCHEDULE_UPDATED, { reason: 'schedule_fetched', fromServer });
  }

  // ---------------------------------------------------------------------------
  // Registration — the app server must know the subject before it will serve data
  // ---------------------------------------------------------------------------

  /**
   * Registers the project and subject with the app server (`AppServerService.init`), creating either
   * if it 404s. Without this the subject is unknown to the app server and every subsequent request
   * for their data comes back 404 (schedule) or empty (protocol), even with a perfectly valid token.
   *
   * Runs on each fetch rather than once: `init` doubles as the "app opened" ping, refreshing the
   * subject's `lastOpened`, timezone, language and FCM token. Best-effort — a registration failure
   * still lets the fetches below fall through to cached data.
   */
  private async ensureRegistered(): Promise<void> {
    try {
      await this.appServer.init();
    } catch (e) {
      this.logger.log('Failed to register subject with appserver, continuing: ' + e);
    }
  }

  // ---------------------------------------------------------------------------
  // Protocol fetch — loads assessment catalog + questionnaire definitions
  // ---------------------------------------------------------------------------

  private async fetchProtocol(): Promise<void> {
    try {
      const protocol: ProtocolConfig = await retryWithBackoff(() => {
        const fetchProtocol = this.appServer.getProtocol();
        const timeout = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Protocol fetch timed out')), FETCH_TIMEOUT_MS),
        );
        return Promise.race([fetchProtocol, timeout]);
      });

      // An empty 2xx means the project has no protocol provisioned — a real answer, not a failure.
      // Say so plainly and keep whatever's cached, rather than dereferencing null below.
      if (!protocol) {
        this.logger.log(
          'Appserver returned no protocol for this project — it likely has no questionnaires ' +
          'configured. Keeping cached assessments (if any).',
        );
        await this.restoreCachedProtocol();
        return;
      }

      // Skip questionnaire re-fetch if protocol version hasn't changed
      if (!this.cachedProtocolVersion) {
        this.cachedProtocolVersion = await this.storage.get<string>(PROTOCOL_VERSION_KEY);
      }
      const versionChanged = protocol.version !== this.cachedProtocolVersion;

      // Build assessment lookup map
      this.assessmentMap.clear();
      for (const assessment of protocol.protocols ?? []) {
        if (assessment.name) this.assessmentMap.set(assessment.name, assessment);
      }

      // Always run: it skips what it already holds, so this only downloads definitions that are
      // missing (a failed first fetch, or the cache cleared at sign-out). A new version refetches all.
      await this.questionnaireData.loadDefinitions(protocol, undefined, { refetch: versionChanged });

      if (versionChanged) {
        this.cachedProtocolVersion = protocol.version;
        await this.storage.set(PROTOCOL_VERSION_KEY, protocol.version);
        await this.storage.set(PROTOCOL_CACHE_KEY, protocol);
        this.logger.log(`Protocol updated to version ${protocol.version}, loaded ${this.assessmentMap.size} assessments`);
      } else {
        this.logger.log(`Protocol version ${protocol.version} unchanged, filled in any missing definitions`);
      }

    } catch (e) {
      this.logger.log('Failed to fetch protocol after retries, using cache: ' + e);
      await this.restoreCachedProtocol();
    }
  }


  /** Repopulates the assessment map from the last protocol we successfully stored. */
  private async restoreCachedProtocol(): Promise<void> {
    const cached = await this.storage.get<ProtocolConfig>(PROTOCOL_CACHE_KEY);
    if (!cached?.protocols) return;
    this.assessmentMap.clear();
    for (const assessment of cached.protocols) {
      if (assessment.name) this.assessmentMap.set(assessment.name, assessment);
    }
  }

  // ---------------------------------------------------------------------------
  // Schedule fetch — loads task instances and enriches with assessment metadata
  // ---------------------------------------------------------------------------

  /** Resolves true when the schedule came from the server, false when it fell back to the cache. */
  private async fetchTaskSchedule(): Promise<boolean> {
    try {
      const fetched = await retryWithBackoff(() => {
        const fetchFromServer = this.appServer.getSchedule()
          .then((tasks: any[]) => (tasks || []).map((t) => mapServerTask(t, this.assessmentMap)));
        const timeout = new Promise<Task[]>((_, reject) =>
          setTimeout(() => reject(new Error('Schedule fetch timed out')), FETCH_TIMEOUT_MS),
        );
        return Promise.race([fetchFromServer, timeout]);
      });
      this.tasks = mergeWithServer(this.tasks, fetched);
      console.log(
        `[AppserverScheduleService] fetchSchedule: ${fetched.length} task(s) fetched`,
      );
      return true;
    } catch (e) {
      this.logger.log('Failed to fetch schedule from appserver after retries, using cache: ' + e);
      return false;
    }
  }
}

// ---------------------------------------------------------------------------
// Server task mapping
// ---------------------------------------------------------------------------

/** Pick the English value from a `MultiLanguageText`, falling back to the first available key. */
function resolveMLText(mlt?: MultiLanguageText): string | undefined {
  if (!mlt) return undefined;
  return mlt.en ?? mlt[Object.keys(mlt)[0]] ?? undefined;
}

function mapServerTask(task: any, assessments: Map<string, AssessmentConfig>): Task {
  const timestamp = task.timestamp || 0;
  const completionWindow = task.completionWindow || 86_400_000;
  const name = task.name || '';
  const assessment = assessments.get(name);

  let state: TaskState = 'pending';
  if (task.completed || task.state === 'COMPLETED') {
    state = 'completed';
  }

  return {
    id: String(task.id ?? `${name}_${timestamp}`),
    name,
    title: name,
    // Instruction copy, most purpose-written first: `startText` is authored for this screen; the
    // questionnaire's own leading `info` block is the next best thing (it's the preamble participants
    // would have read anyway); the notification body is phrased as a push but is still a real
    // sentence; the server task's description is the last resort.
    // The instructions page is gated on `startText`, so that's what it shows. The questionnaire's own
    // leading `info` field is deliberately NOT used here — it belongs to the questionnaire and pulling
    // it forward put the info screen's copy on the instructions page.
    description:
      resolveMLText(assessment?.startText) ||
      resolveMLText(assessment?.protocol?.notification?.text) ||
      task.description ||
      '',
    timestamp,
    completionWindow,
    estimatedCompletionTime: assessment?.estimatedCompletionTime ?? task.estimatedCompletionTime,
    nQuestions: assessment?.nQuestions ?? task.nQuestions,
    state,
    completed: state === 'completed',
    reportedCompletion: state === 'completed',
    timeCompleted: task.timeCompleted,
    stateChangedAt: new Date().toISOString(),
    showInCalendar: assessment?.showInCalendar ?? task.showInCalendar ?? true,
    isDemo: assessment?.isDemo ?? task.isDemo ?? false,
    order: assessment?.order ?? task.order ?? 0,
    warning: task.warning,
    icon: assessment?.icon ?? task.icon,
    // The protocol's declared type — without this the cards fall back to guessing from the title, so
    // every speech/cognitive task reads as a questionnaire.
    taskType: assessment?.questionnaire?.type ?? task.type,
    reminderTimestamp: task.reminderTimestamp,
    requiresInClinicCompletion: task.requiresInClinicCompletion ?? false,
    notifications: task.notifications || [],
    startText: resolveMLText(assessment?.startText),
    endText: resolveMLText(assessment?.endText),
  };
}

/**
 * Merge server-fetched tasks with locally cached tasks.
 * Server is authoritative, but locally completed/skipped tasks are preserved
 * if the server hasn't caught up yet (async sync race).
 */
/** Workaround: server sometimes returns duplicate entries for the same task. Remove once fixed. */
function mergeWithServer(existing: Task[], fetched: Task[]): Task[] {
  const existingMap = new Map(existing.map(t => [t.id, t]));

  return fetched.map(serverTask => {
    const local = existingMap.get(serverTask.id);
    if (
      local &&
      (local.state === 'completed' || local.state === 'skipped') &&
      serverTask.state === 'pending'
    ) {
      return local;
    }
    return serverTask;
  });
}

// ---------------------------------------------------------------------------
// Factory — default schedule service is appserver-driven
// ---------------------------------------------------------------------------

export const scheduleServiceFactory = (deps: {
  storage: StorageService;
  logger: LoggerService;
  eventBus: EventBus;
  appServer: AppServerService;
  questionnaireData: QuestionnaireDataService;
}) => new AppserverScheduleService(
  deps.storage,
  deps.logger,
  deps.eventBus,
  deps.appServer,
  deps.questionnaireData,
);
