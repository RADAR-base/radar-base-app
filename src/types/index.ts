// Core Services Interfaces
export interface EventBus {
  emit<T = any>(event: string, data?: T): void;
  on<T = any>(event: string, handler: (data: T) => void): void;
  off<T = any>(event: string, handler: (data: T) => void): void;
  once<T = any>(event: string, handler: (data: T) => void): void;
}

export interface DataService {
  get<T = any>(key: string): Promise<T | null>;
  set<T = any>(key: string, value: T): Promise<void>;
  remove(key: string): Promise<void>;
  clear(): Promise<void>;
  getSecure<T = any>(key: string): Promise<T | null>;
  setSecure<T = any>(key: string, value: T): Promise<void>;
}

// Data shapes consumed by built-in SDUI nodes. These describe the runtime data inside
// blueprints (e.g. an array of questions, a list of tasks) — they're not "widget"
// concepts and are kept as part of the public surface so consumers can type-check their
// blueprint authoring helpers.
export interface QuestionnaireConfig {
  questions: Question[];
}

// REDCap-compatible question format (matching RADAR-Questionnaire)

export interface SelectChoice {
  code: string;
  label: string;
}

export interface QuestionRange {
  min: number;
  max: number;
  step?: number;
  labelLeft?: string;
  labelRight?: string;
}

export const QUESTION_TYPES = {
  radio: 'radio',
  checkbox: 'checkbox',
  range: 'range',
  slider: 'slider',
  sliderVertical: 'slider-vertical',
  text: 'text',
  yesno: 'yesno',
  info: 'info',
  descriptive: 'descriptive',
  audio: 'audio',
  timed: 'timed',
  matrixRadio: 'matrix-radio',
  healthkit: 'healthkit',
} as const;

export interface Question {
  field_name?: string;
  field_label?: string;
  field_type?: string;
  form_name?: string;
  section_header?: string;
  select_choices_or_calculations?: SelectChoice[];
  branching_logic?: string;
  evaluated_logic?: string;
  required_field?: string;
  text_validation_type_or_show_slider_number?: string;
  text_validation_min?: string;
  text_validation_max?: string;
  matrix_group_name?: string;
  matrix_ranking?: string;
  field_annotation?: any;
  field_note?: string;
  range?: QuestionRange;
  isAutoNext?: boolean;
  identifier?: string;
  custom_alignment?: string;
  question_number?: string;
  allow_replay_speech?: boolean | string;
}

export interface Answer {
  id: string;
  value: any;
  type: string;
}

export interface QuestionTimestamp {
  startTime: number;
  endTime: number;
}

export interface QuestionnaireResult {
  assessmentName: string;
  answers: Record<string, any>;
  timestamps: Record<string, QuestionTimestamp>;
  startTime: number;
  endTime: number;
  /** The scheduled task's timestamp (ms since epoch). Used for the `timeNotification` Kafka field. */
  taskTimestamp?: number;
}

export interface TaskListConfig {
  tasks: TaskView[];
}

/** UI display projection of a Task — produced by `ScheduleService.toTaskView()`. */
export interface TaskView {
  id: string;
  /** The assessment name — links to the protocol's `AssessmentConfig.name` and
   *  `QuestionnaireDataService.getQuestions(assessmentName)`. */
  assessmentName: string;
  title: string;
  description: string;
  dueTime: string;
  estimated_minutes: number;
  nQuestions?: number;
  status: 'pending' | 'completed' | 'overdue';
  timestamp?: number;
  completionWindow?: number;
  completed?: boolean;
  reminderTimestamp?: number;
  /** True until the user first opens this task — drives the card's "New Task" pill. */
  isNew?: boolean;
  /** The assessment's declared type — see `Task.taskType`. */
  taskType?: string;
  /** When the task was actually completed (epoch ms), set by `ScheduleService.completeTask`. Drives
   *  the calendar card's "Done at" time, which is otherwise the *scheduled* time. */
  timeCompleted?: number;
  /** Optional study-supplied icon URL. Falls back to default glyph on load error. */
  iconUrl?: string;
  /** Pre-task instruction text from the protocol's `startText`. */
  startText?: string;
  /** Post-task completion text from the protocol's `endText`. */
  endText?: string;
}

export interface DataExportConfig {
  export_formats: string[];
  data_types: string[];
  privacy_level: string;
}

export interface ApiService {
  setBaseUrl(url: string): void;
  setHeaders(headers: Record<string, string>): void;
  setAuthTokenProvider(provider: () => Promise<string | null>): void;
  get<T = any>(path: string, options?: RequestInit): Promise<T>;
  post<T = any>(path: string, body: unknown, options?: RequestInit): Promise<T>;
  put<T = any>(path: string, body: unknown, options?: RequestInit): Promise<T>;
}

// Generic dashboard data shape — drives nodes like `DataWheelCardNode`. Each series renders
// one chart; its values can be supplied inline (`values`), pulled from a configurable API
// endpoint (`responseField` + `dataSource`), or synthesized as a placeholder for previews.

export interface DashboardSeriesConfig {
  id: string;
  label: string;
  chartType: 'bar' | 'sparkline';
  /** Override the chart color. Defaults to the consumer node's accent / theme primary. */
  color?: string;
  /** Optional unit string appended to the most recent value (e.g. "bpm", "kg"). */
  unit?: string;
  /** Inline values. Takes precedence over `responseField`. */
  values?: number[];
  /** Maps a row from the API response into this series. Requires `dataSource` on the parent config. */
  responseField?: {
    /** Value of the metric-identifying field on a response row (e.g. "heart_rate"). */
    metric: string;
    /** Field name on the row to read as the numeric value. Defaults to `dataSource.valueField`. */
    field?: string;
  };
}

export interface DashboardRangeConfig {
  id: string;
  /** Display label on the range pill (e.g. "7d", "Last month"). */
  label: string;
  /** How many of the most recent values to show. Series values are sliced to this length. */
  bucketCount: number;
}

export interface DashboardDataSourceConfig {
  /** Path (joined to `ApiService` base URL) or absolute URL. */
  endpoint: string;
  method?: 'GET' | 'POST';
  /** Optional request body when `method === 'POST'`. */
  body?: unknown;
  /** Field on each response row that identifies the metric. Defaults to `"metric"`. */
  metricField?: string;
  /** Field on each response row holding the numeric value. Defaults to `"value"`. */
  valueField?: string;
  /** Auto-refresh interval in milliseconds. Omit for fetch-once-on-mount. */
  refreshIntervalMs?: number;
}

export interface DashboardWidgetConfig {
  series: DashboardSeriesConfig[];
  dataSource?: DashboardDataSourceConfig;
  ranges?: DashboardRangeConfig[];
  defaultRangeId?: string;
  /** Render synthesized data when neither `values` nor a usable API response is available. */
  placeholder?: 'random' | 'none';
}

// OAuth configuration
export interface OAuthConfig {
  clientId: string;
  clientSecret?: string;
  endpoint: string;
  scopes: string;
  audience: string;
  redirectUri: string;
  authPath?: string;
  tokenPath?: string;
}

/** Client identity needed for token-endpoint requests (refresh / code exchange). */
export interface OAuthClientCredentials {
  clientId: string;
  /** Omit or leave blank for public clients. */
  clientSecret?: string;
}

export type AuthStatus = 'unknown' | 'unauthenticated' | 'authenticating' | 'authenticated';

// Scheduling and questionnaire abstractions
export type AssessmentType = 'SCHEDULED' | 'AD_HOC';
export type ServerTaskState = 'COMPLETED' | 'PENDING' | 'SKIPPED';

export interface Assessment {
  questions: Array<{ id: string; text?: string }>;
  requiresInClinicCompletion?: boolean;
  warn?: string | Record<string, string>;
}

export interface QuestionnaireService {
  getAssessmentForTask(type: AssessmentType, task: Task): Promise<Assessment | null>;
}

// App Server related service abstractions
export interface TokenPair { access_token: string; refresh_token?: string; expires_in?: number }
export interface TokenService {
  refresh(): Promise<TokenPair>;
  register(refreshParams: { refresh_token: string; access_token?: string; expires_in?: number }): Promise<void>;
  /**
   * Provide the OAuth client id/secret used on refresh. Call at app boot (from `OAuthConfig`)
   * and again after login so refresh works across restarts without coupling TokenService to
   * the full auth config.
   */
  configureOAuthClient(credentials: OAuthClientCredentials): Promise<void>;
  getRefreshParams(refreshToken: string): { refresh_token: string };
  setTokenEndpoint(endpoint: string): Promise<void>;
  getTokenEndpoint(): Promise<string>;
  getAccessToken(): Promise<string | null>;
  clearTokens(): Promise<void>;
}

export interface RemoteConfig {
  getOrDefault(key: string, defaultValue: string): string;
}
export interface RemoteConfigService {
  forceFetch(): Promise<RemoteConfig>;
}

export interface SubjectConfigService {
  getParticipantLogin(): Promise<string>;
  getProjectName(): Promise<string>;
  getEnrolmentDate(): Promise<string | Date>;
  getParticipantAttributes(): Promise<Record<string, unknown>>;
  /** Drop cached identity (call on logout). Optional for simple/no-op implementations. */
  clear?(): Promise<void>;
}

export interface LocalizationService {
  getLanguage(): { value: string };
}

export interface LoggerService {
  log(message: string, meta?: unknown): void;
  error(message: string, meta?: unknown): never | Promise<never>;
}

export interface ObservableLike<T> {
  subscribe(handler: (value: T) => void): { unsubscribe(): void };
}
export interface StorageService {
  get<T = any>(key: string): Promise<T | null>;
  set<T = any>(key: string, value: T): Promise<void>;
  remove(key: string): Promise<void>;
  observe<T = any>(key: string): ObservableLike<T>;
}

export interface AppServerService {
  init(): Promise<any>;
  getProject(projectId: string): Promise<any>;
  addProjectIfMissing(projectId: string): Promise<any>;
  addProjectToServer(projectId: string): Promise<any>;
  getSubject(projectId: string, subjectId: string): Promise<any>;
  addSubjectIfMissing(subjectId: string, projectId: string, enrolmentDate: string | Date, attributes: Record<string, unknown>, fcmToken?: string | null): Promise<any>;
  addSubjectToServer(subjectId: string, projectId: string, enrolmentDate: string | Date, fcmToken?: string | null, attributes?: Record<string, unknown>): Promise<any>;
  fetchFromGithub(githubUrl: string): Promise<any>;
  getProtocol(): Promise<any>;
  getSchedule(): Promise<any>;
  getScheduleForDates(startTime: Date, endTime: Date): Promise<any>;
  generateSchedule(): Promise<any>;
  pullAllPublishedNotifications(subject: { projectId: string; subjectId: string }): Promise<any>;
  deleteNotification(subject: { projectId: string; subjectId: string }, notification: { id: string | number }): Promise<any>;
  updateTaskState(taskId: string | number, state: string): Promise<any>;
  updateNotificationState(subject: { projectId: string; subjectId: string }, notificationId: string | number, state: string): Promise<any>;
  addNotification(notification: { notificationDto: any }, subjectId: string, projectId: string): Promise<any>;
  getFCMToken(): Promise<string | null>;
  updateAppServerURL(): Promise<string>;
  getAppServerURL(): string | null;
}

// New Service Interfaces for RADAR Migration

export interface AuthService {
  getAuthorizationUrl(): Promise<string>;
  handleAuthCallback(code: string, state: string): Promise<void>;
  authenticate(credentials: any): Promise<TokenPair>;
  completeAuthentication(refreshToken: string, baseUrl: string, tokenEndpoint: string, accessToken?: string): Promise<TokenPair>;
  reset(): Promise<void>;
  isAuthenticated(): Promise<boolean>;
  /** Override the OAuth endpoint at runtime (e.g. from Firebase Remote Config's `platform_url`). */
  setEndpoint(url: string): void;
}

export interface AnalyticsService {
  init(): Promise<void>;
  /** Pull participant identity + attributes from SubjectConfigService and set them as
   *  analytics user properties. Called once after subject registration during post-auth init. */
  initUserContext(subjectConfig: SubjectConfigService): Promise<void>;
  logEvent(eventName: string, parameters?: Record<string, any>): Promise<void>;
  setUserProperties(properties: Record<string, any>): Promise<void>;
  setUserId(userId: string): Promise<void>;
  logScreen(screenName: string, screenClass?: string): Promise<void>;
  logDataSent(dataType: string, recordCount: number, success: boolean): Promise<void>;
  logConfigChange(configKey: string, oldValue: any, newValue: any): Promise<void>;
  logError(errorType: string, errorMessage: string, errorContext?: Record<string, any>): Promise<void>;
  logAuthenticationEvent(eventType: 'login' | 'logout' | 'token_refresh', success: boolean): Promise<void>;
}

export interface NotificationService {
  init(): Promise<void>;
  publish(actionType: NotificationActionType, limit?: number): Promise<any>;
  publishAllNotifications(user: Subject, limit?: number): Promise<any>;
  publishTestNotification(user: Subject): Promise<any>;
  publishCustomNotification(user: Subject, timestamp: number, title: string, text: string): Promise<any>;
  cancelAllNotifications(user: Subject): Promise<any>;
  cancelSingleNotification(user: Subject, notificationId: string | number): Promise<any>;
  /** Returns the current FCM token, or null if unavailable. */
  getFCMToken(): Promise<string | null>;
  /** Requests OS notification permission. Returns true if granted. */
  requestPermission(): Promise<boolean>;
}

export enum NotificationActionType {
  SCHEDULE_ALL = 'SCHEDULE_ALL',
  TEST = 'TEST',
  CANCEL_ALL = 'CANCEL_ALL',
  CANCEL_SINGLE = 'CANCEL_SINGLE',
  SEND_ERROR = 'SEND_ERROR'
}

export interface Subject {
  subjectId: string;
  projectId: string;
}

export interface HealthKitService {
  /** Requests HealthKit (iOS) / Health Connect (Android) permissions. Returns true if granted. */
  requestPermission(): Promise<boolean>;
  /** Whether permissions have been granted. */
  isAuthorized(): Promise<boolean>;
}

export interface CacheService {
  init(): Promise<void>;
  store(key: string, data: any): Promise<void>;
  get(key: string): Promise<any | null>;
  getAll(): Promise<Record<string, any>>;
  keys(): string[];
  size(): number;
  remove(key: string): Promise<void>;
  removeMultiple(keys: string[]): Promise<void>;
  clear(): Promise<void>;
}

export interface KafkaService {
  init(): Promise<void>;
  send(topic: string, record: any): Promise<any>;
  getTopics(): Promise<string[]>;
  /** Fetch schema from the schema registry for a given topic (key or value). */
  getSchema(topic: string, schemaType?: 'key' | 'value'): Promise<{ id: number; version: number; schema: string }>;
  /** Clear in-memory state (base URL, topics, schema cache). Called on sign-out. */
  clear(): void;
}

export interface SchemaService {
  init(): void;
  getKafkaObjectKey(): Promise<any>;
  validateSchema(data: any, schema: any): boolean;
}

export interface ConfigService {
  init(): Promise<any>;
  getAll(): Promise<Record<string, any>>;
  get(key: string): Promise<any>;
  /** Platform base URL (set during authentication, consumed by Kafka, schema registry, etc.). */
  getBaseUrl(): Promise<string>;
  setBaseUrl(uri: string): Promise<string>;
  sendCachedData(): Promise<{ successKeys: string[]; failedKeys: string[] }>;
  sendConfigChangeEvent(type: string, previous?: any, current?: any, error?: any, data?: any): void;
  /** Reset initialization flag so the next `init()` re-runs. Called on sign-out. */
  reset(): void;
}

// ---------------------------------------------------------------------------
// Schedule & Protocol (RADAR-Questionnaire compatible)
// ---------------------------------------------------------------------------

export interface MultiLanguageText {
  [lang: string]: string;
}

export interface TimeInterval {
  unit?: string;
  amount?: number;
}

export interface RepeatQuestionnaire {
  unit: string;
  unitsFromZero: number[];
}

export interface Reminder {
  offset: TimeInterval;
  notification?: ProtocolNotification;
}

export interface Reminders extends TimeInterval {
  repeat?: number;
}

export interface ProtocolNotification {
  title?: MultiLanguageText;
  text?: MultiLanguageText;
  vibrate?: boolean;
  sound?: boolean;
}

/** Schedule definition within an assessment (`protocol` field in each assessment entry). */
export interface AssessmentProtocol {
  notification?: ProtocolNotification;
  repeatProtocol: TimeInterval;
  repeatQuestionnaire: RepeatQuestionnaire;
  reminders?: Reminder[] | Reminders;
  completionWindow?: TimeInterval;
  referenceTimestamp?: string;
}

export interface QuestionnaireMetadata {
  repository?: string;
  name: string;
  avsc?: string;
  type?: string;
  format?: string;
}

/** A single assessment entry in the top-level `protocols` array. */
export interface AssessmentConfig {
  name: string;
  /** `on_demand` for a task the participant starts themselves; `scheduled` or absent otherwise. */
  type?: string;
  /** Optional study-supplied task icon URL (raster). Studies set this to brand their tasks with
   *  their own icon; when omitted the app shows the default type badge. Flows to `TaskInstance.icon`
   *  → `Task.iconUrl` → the card's `TaskIcon`. */
  icon?: string;
  questionnaire?: QuestionnaireMetadata;
  estimatedCompletionTime?: number;
  /** Question count when known from protocol metadata (enriches TaskView). */
  nQuestions?: number;
  protocol: AssessmentProtocol;
  startText?: MultiLanguageText;
  endText?: MultiLanguageText;
  warn?: MultiLanguageText;
  showIntroduction?: boolean;
  isDemo?: boolean;
  showInCalendar?: boolean;
  order?: number;
  requiresInClinicCompletion?: boolean;
}

/** Top-level protocol.json format (RADAR-Questionnaire compatible). */
export interface ProtocolConfig {
  version: string;
  schemaVersion?: string;
  name: string;
  healthIssues?: string[];
  protocols: AssessmentConfig[];
}

export type TaskState = 'pending' | 'completed' | 'skipped' | 'overdue' | 'expired';

/**
 * What a settled day came to. There is no 'pending' member on purpose: a day that hasn't decided yet
 * simply has no entry, so an absent verdict and an undecided day are the same thing everywhere.
 */
export type DayVerdict = 'complete' | 'missed';

export interface StreakRisk {
  /** Whether there is anything to prompt the participant about at all. */
  atRisk: boolean;
  /** The streak still standing — what they'd lose. */
  streak: number;
  /** The day that was missed, for a message that wants to name it. */
  missedDay: string | null;
  /** Past days that still hold tasks the participant can finish. Unlike `missedDay`, still fixable. */
  unfinishedDays: number;
}

/**
 * How one day of a week strip reads.
 *
 * `pending` is a past day whose tasks are still completable — nothing missed, but work sitting there.
 * `open` is anything with nothing to act on: today, days ahead, and past days with nothing scheduled.
 */
export type StreakDayState = DayVerdict | 'pending' | 'open';

export interface StreakDay {
  /** Local day key — the same form `ScheduleService` stores verdicts under. */
  key: string;
  /** Local midnight for the day, as epoch ms. */
  timestamp: number;
  state: StreakDayState;
}

/** Core task model — aligned with RADAR-Questionnaire `Task`. */
export interface Task {
  id: string;
  name: string;
  title: string;
  description: string;
  timestamp: number;
  completionWindow: number;
  estimatedCompletionTime?: number;
  nQuestions?: number;
  state: TaskState;
  completed: boolean;
  reportedCompletion: boolean;
  timeCompleted?: number;
  stateChangedAt?: string;
  showInCalendar: boolean;
  isDemo: boolean;
  order: number;
  warning?: string;
  icon?: string;
  reminderTimestamp?: number;
  requiresInClinicCompletion?: boolean;
  /** The assessment's declared type (`AssessmentConfig.questionnaire.type`), e.g. `audio` for a
   *  speech task. Drives the card's icon/color via `normalizeTaskType`; when absent the card falls
   *  back to guessing from the title. */
  taskType?: string;
  notifications: any[];
  /** Pre-task instruction text from the protocol's `startText`. */
  startText?: string;
  /** Post-task completion text from the protocol's `endText`. */
  endText?: string;
}

/** A task the participant can start at any time (protocol `type: "on_demand"`). It never expires. */
export interface OnDemandTask {
  assessmentName: string;
  title: string;
  taskType?: string;
  iconUrl?: string;
  estimatedMinutes?: number;
  nQuestions?: number;
  startText?: string;
  endText?: string;
}

/** A bundled on-demand task for development; its answers are never uploaded. */
export interface DemoTask {
  name: string;
  title?: string;
  taskType?: string;
  estimatedMinutes?: number;
  startText?: string;
  endText?: string;
  questions: Question[];
}

export interface ScheduleService {
  init(): Promise<void>;
  /** Fetch the schedule from the appserver and cache locally. Falls back to cache on failure. */
  fetchSchedule(): Promise<void>;
  getTasksForDate(date: Date): Promise<Task[]>;
  getTasksForRange(startDate: Date, endDate: Date): Promise<Task[]>;
  getUpcomingTasks(limit?: number): Promise<Task[]>;
  getPendingCount(): Promise<number>;
  /** The protocol's on-demand assessments, in protocol order. */
  getOnDemandTasks(): OnDemandTask[];
  /** True when the task's timestamp has passed and its completion window is still open. */
  isTaskStartable(task: Task): boolean;
  /** True when the task's completion window has elapsed or the task is already completed. */
  isTaskExpired(task: Task): boolean;
  completeTask(taskId: string): Promise<Task>;
  skipTask(taskId: string): Promise<Task>;
  refreshStates(): Promise<void>;
  toTaskView(task: Task): TaskView;
  /** Mark a task as opened by the user, persistently — clears its "New Task" pill. */
  markTaskOpened(taskId: string): Promise<void>;
  /** Distinct calendar days the user has completed ≥1 task — drives the "Active days" metric. */
  getActiveDaysCount(): number;
  /** Completed vs every task still open, across all days — expired ones counted in neither. */
  getOpenTaskCounts(): { completed: number; total: number };
  /** Consecutive days on which every scheduled task was completed; one missed day is forgiven. */
  getCurrentStreak(): number;
  /** The longest such run on record. */
  getLongestStreak(): number;
  /** The trailing window of days the streak strip draws, oldest first. */
  getStreakWeek(reference?: Date): StreakDay[];
  /** Past days that still hold tasks the participant can finish — what the strip marks `pending`. */
  getUnfinishedDays(): StreakDay[];
  /** Whether one more missed day would end the streak — drives the "Don't lose your streak" prompt. */
  getStreakRisk(): StreakRisk;
  /** Takes today's one showing of that prompt; false once it has already been shown today. */
  claimStreakPrompt(): Promise<boolean>;
  destroy(): void;
}

export interface QuestionnaireDataService {
  /** Load questionnaire definitions for all assessments in a protocol. */
  /** Fetches any definition not yet held; `refetch` re-downloads the ones already held too. */
  loadDefinitions(
    protocol: ProtocolConfig,
    language?: string,
    options?: { refetch?: boolean },
  ): Promise<void>;
  /** Register locally bundled questionnaire definitions; `localOnly` ones are never uploaded. */
  registerBundled(assessmentName: string, questions: Question[], options?: { localOnly?: boolean }): void;
  /** Re-fetch every definition, ignoring what is cached — the header's refresh runs this. */
  refresh(): Promise<void>;
  /** Get questions for a specific assessment by name. */
  getQuestions(assessmentName: string): Promise<Question[]>;
  /** Submit completed questionnaire result. */
  submitResult(result: QuestionnaireResult): Promise<void>;
  /** Clear in-memory definitions and persisted cache. Called on sign-out. */
  clear(): Promise<void>;
}

// ---------------------------------------------------------------------------
// Audio recording
// ---------------------------------------------------------------------------

export interface AudioRecordingResult {
  /** Base64-encoded audio data. */
  base64Data: string;
  /** MIME type of the recording (e.g. 'audio/m4a'). */
  mimeType: string;
  /** Duration in milliseconds. */
  durationMs: number;
  /** Local file URI — usable for playback without decoding base64. */
  fileUri: string;
}

export interface AudioRecordService {
  /** Request microphone permission. Returns true if granted. */
  requestPermission(): Promise<boolean>;
  /**
   * Start recording. The optional `onLevel` callback fires at ~100ms intervals
   * with a normalised amplitude (0..1) for live waveform metering.
   */
  startRecording(onLevel?: (level: number) => void): Promise<void>;
  /** Stop recording and return the result including base64-encoded audio. */
  stopRecording(): Promise<AudioRecordingResult>;
  /** Start playback of a local file. `onComplete` fires when playback finishes. */
  playAudio(fileUri: string, onComplete?: () => void): Promise<void>;
  /** Stop any active playback. */
  stopPlayback(): Promise<void>;
  /** Release all native resources (recorder + player). */
  destroy(): Promise<void>;
}

export interface SyncResult {
  success: boolean;
  partial: boolean;
  lastSyncedAt: Date;
  failures: string[];
}

export interface SyncService {
  register(name: string, step: () => Promise<void>): void;
  unregister(name: string): void;
  sync(): Promise<SyncResult>;
  getLastSyncedAt(): Date | null;
  /** The last sync time once the saved value has been read back; `getLastSyncedAt` can be too early. */
  loadLastSyncedAt(): Promise<Date | null>;
  /** Record that the app has just refreshed from the server outside a manual sync. */
  markSynced(at?: Date): void;
}

export interface DataPipelineService {
  /** Convert and cache a single payload for later upload. */
  submit(type: string, payload: any): Promise<void>;
  /** Convert and cache multiple payloads of the same type. */
  submitMultiple(type: string, payloads: any[]): Promise<void>;
  /** Submit a payload and immediately flush all cached data. */
  submitAndFlush(
    type: string,
    payload: any,
  ): Promise<{ successKeys: string[]; failedKeys: string[] }>;
  /** Flush all cached data to Kafka. */
  flush(): Promise<{ successKeys: string[]; failedKeys: string[] }>;
  /** True while a flush is in progress. */
  isFlushing(): boolean;
  /** Reset progress to 0. */
  resetProgress(): void;
  /** Observable emitting flush progress (0–1). */
  progress$: ObservableLike<number>;
}
