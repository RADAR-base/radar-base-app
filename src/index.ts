// Install app-wide Text defaults on import of the library (before any Text renders): the OS
// font-scale cap (so accessibility sizes enlarge text without breaking the fixed-geometry card
// layouts) and Android's includeFontPadding:false (line-height parity with iOS). See
// theme/fontScaling.ts. Idempotent — a second call is a no-op.
import { installTextDefaults } from './theme/fontScaling';
installTextDefaults();

// Core services
export {
  CoreServicesProvider,
  useCoreServices,
  useDataService,
  useEventBus,
  useApiService,
  useAppServerService,
  useTokenService,
  useAnalyticsService,
  useCacheService,
  useKafkaService,
  useConfigService,
  useAuthService,
  useNotificationService,
  useScheduleService,
  useServicesReady,
  useSigningOut,
  useSubjectConfigService,
  useQuestionnaireDataService,
  useAudioRecordService,
  useHealthKitService,
} from './core/CoreServicesContext';
export { useAuth } from './core/useAuth';
export type { UseAuthResult } from './core/useAuth';
export type { CoreServiceOverrides } from './core/CoreServicesContext';
export { dataService } from './core/DataService';
export { createAsyncStorageService } from './core/AsyncStorageService';
export { apiService } from './core/ApiService';
export { eventBus } from './core/EventBus';
export { appServerServiceFactory } from './core/AppServerService';
export {
  analyticsServiceFactory,
  DefaultAnalyticsService,
  FirebaseAnalyticsService,
} from './core/AnalyticsService';
export {
  remoteConfigServiceFactory,
  DefaultRemoteConfigService,
  FirebaseRemoteConfigService,
} from './core/RemoteConfigService';
export {
  notificationServiceFactory,
  DefaultNotificationService,
  FirebaseNotificationService,
} from './core/NotificationService';
export { scheduleServiceFactory } from './core/AppserverScheduleService';
export { questionnaireDataServiceFactory } from './core/QuestionnaireDataService';
export { audioRecordServiceFactory, DefaultAudioRecordService, ExpoAudioRecordService } from './core/AudioRecordService';
export type { AudioRecordConfig } from './core/AudioRecordService';
export { healthKitServiceFactory, DefaultHealthKitService, KingstinctHealthKitService } from './core/HealthKitService';
export type { HealthKitConfig } from './core/HealthKitService';
export {
  subjectConfigServiceFactory,
  ManagementPortalSubjectConfigService,
} from './core/SubjectConfigService';

// SDUI engine — the primary public surface
export {
  SDUIShell,
  AppShell,
  NodeRegistry,
  NodeRenderer,
  NodeErrorBoundary,
  ManifestLoader,
  BlueprintLoader,
  parseManifest,
  parseBlueprint,
  createBundledBlueprintSource,
  createRemoteBlueprintSource,
  createActionDispatcher,
  interpolate,
  interpolateDeep,
  BarChart,
  Sparkline,
  useDashboardData,
  registerBuiltInNodes,
  ActionNode,
  AlertBannerNode,
  CalendarNode,
  CardNode,
  StatCardNode,
  TaskCardNode,
  ToDoStatusNode,
  DataWheelCardNode,
  OnDemandCardNode,
  CalendarContributionCardNode,
  DevicesCardNode,
  StudyInfoCardNode,
  DataRangeNode,
  GoalProgressCardNode,
  TrendCardNode,
  BarCardNode,
  StressLevelCardNode,
  TextCardNode,
  OnDemandTaskListNode,
  CardSectionNode,
  TaskListSectionNode,
  ConnectDevicesMenuNode,
  HeaderNode,
  InboxItemListCoordinatorNode,
  InboxItemListNode,
  NavbarNode,
  QuestionnaireScreenNode,
  RelativeActivityTodayNode,
  SectionNode,
  SurveyTaskListNode,
  TextNode,
  ViewNode,
  GraphDataNode,
  HealthKitNode,
  RadioInput,
  CheckboxInput,
  MatrixRadioRows,
  RangeInput,
  SliderInput,
  VerticalSliderInput,
  ScaleInput,
  TextQuestionInput,
  TextInputField,
  HintCard,
  PageHeader,
  StepSlider,
  PillButton,
  ProgressRing,
  useStepFlow,
  useSlideOverlay,
  useTopInset,
  useBottomInset,
  useStepHaptics,
  NotificationsScreen,
  ConnectHealthScreen,
  TaskInstructionsScreen,
  TaskCompletionScreen,
  LoadingDots,
  LoadingScreen,
  InfoScreen,
  QuestionRenderer,
  evaluateBranchingLogic,
  LoginScreen,
  PostEnrolmentFlow,
  GradientMeshBackground,
  WelcomeCard,
  StudyNameModal,
  RegistrationFlow,
  CameraScanScreen,
} from './library/sdui';
export type {
  SDUIShellProps,
  AppShellProps,
  NodeComponent,
  NodeProps,
  SDUIContext,
  TemplateContext,
  ActionPayload,
  ManifestSource,
  BlueprintSource,
  ChartProps,
  ResolvedSeries,
  DashboardDataState,
  StatCardType,
  StatCardSize,
  TaskCardType,
  DataWheelSize,
  TextInputFieldProps,
  HintCardProps,
  PageHeaderProps,
  StepSliderProps,
  PillButtonProps,
  ProgressRingProps,
  StepFlow,
  StepDirection,
  NotificationsScreenProps,
  ConnectHealthScreenProps,
  TaskInstructionsScreenProps,
  TaskCompletionScreenProps,
  LoadingDotsProps,
  LoadingScreenProps,
  LoginScreenProps,
  PostEnrolmentFlowProps,
  GradientMeshBackgroundProps,
  WelcomeCardProps,
  StudyNameModalProps,
  RegistrationFlowProps,
  CameraScanScreenProps,
} from './library/sdui';
export { useDataRange, useRangedNode, setDataRange, getDataRange, type DataRange } from './library/sdui';

// SDUI contracts
export { ManifestSchema, BlueprintSchema, NodeSchema, EnrolmentStepSchema, EnrolmentSchema } from './library/contracts';
export type {
  AppManifest,
  ThemeManifest,
  HeaderManifest,
  TabManifest,
  WidgetRegistryEntry,
  EnrolmentStep,
  EnrolmentManifest,
  ScreenBlueprint,
  Node,
} from './library/contracts';

// Shared data shapes consumed by built-in nodes (blueprint authoring helpers).
export type {
  EventBus,
  DataService,
  QuestionnaireConfig,
  Question,
  SelectChoice,
  QuestionRange,
  Answer,
  QuestionTimestamp,
  QuestionnaireResult,
  TaskListConfig,
  Task,
  DashboardWidgetConfig,
  DashboardSeriesConfig,
  DashboardRangeConfig,
  DashboardDataSourceConfig,
  DataExportConfig,
} from './types';
export { QUESTION_TYPES } from './types';
export type {
  AppServerService,
  TokenService,
  TokenPair,
  RemoteConfigService,
  SubjectConfigService,
  LocalizationService,
  LoggerService,
  StorageService,
  ObservableLike,
  AuthService,
  AuthStatus,
  OAuthConfig,
  OAuthClientCredentials,
  AnalyticsService,
  CacheService,
  KafkaService,
  ConfigService,
  NotificationService,
  ScheduleService,
  QuestionnaireDataService,
  AudioRecordService,
  AudioRecordingResult,
  HealthKitService,
  ProtocolConfig,
  AssessmentConfig,
  AssessmentProtocol,
  TimeInterval,
  RepeatQuestionnaire,
  MultiLanguageText,
  QuestionnaireMetadata,
  TaskState,
  TaskView,
} from './types';

// Design tokens — colors + layout primitives transcribed from the Figma design system.
export {
  darkTheme,
  lightTheme,
  getColorTokens,
  resolveBackground,
  readableTextColor,
  mix,
  withAlpha,
  layout,
  fontFamily,
  tracking,
  headerLayout,
  navbarLayout,
} from './theme/theme';
export type { ColorTokens, ThemeMode, ThemeColorOverrides } from './theme/theme';
export { MAX_FONT_SCALE, installTextDefaults, installFontScaleCap } from './theme/fontScaling';

// Design-system icons — React components (resolved via react-native-svg-transformer in the host app).
export { default as QrCodeIcon } from './theme/icons/qrcode.svg';
export { default as ScanQRCode } from './theme/icons/scanqrcode.svg';
export { default as LoginIcon } from './theme/icons/login.svg';
export { default as RegistrationCompleteIllustration } from './theme/icons/registrationcomplete.svg';
export { default as EnableNotificationsIllustration } from './theme/icons/enablenotifications.svg';
export { default as AppleHealthIcon } from './theme/icons/applehealth.svg';
export { default as HealthConnectIcon } from './theme/icons/healthconnect.svg';

// Architecture-aligned namespace entry points
export * as LibrarySDUI from './library/sdui';
export * as LibraryServices from './core';
export type * as LibraryContracts from './library/contracts';
