/**
 * Public surface of the SDUI engine. Hosts typically only need `SDUIShell` plus the
 * helpers to wire bundled blueprints; advanced consumers can register custom node types
 * directly with `NodeRegistry`.
 */

export { SDUIShell } from './SDUIShell';
export type { SDUIShellProps } from './SDUIShell';
export { AppShell, isAppChromeReady } from './AppShell';
export type { AppShellProps } from './AppShell';

export { NodeRegistry } from './NodeRegistry';
export type {
  NodeComponent,
  NodeProps,
  SDUIContext,
  TemplateContext,
  ActionPayload,
} from './types';

export { ManifestLoader, parseManifest } from './ManifestLoader';
export type { ManifestSource } from './ManifestLoader';

export {
  BlueprintLoader,
  parseBlueprint,
  createBundledBlueprintSource,
  createRemoteBlueprintSource,
} from './BlueprintLoader';
export type { BlueprintSource } from './BlueprintLoader';

export { interpolate, interpolateDeep } from './templating';
export { createActionDispatcher } from './ActionDispatcher';
export { NodeErrorBoundary } from './NodeErrorBoundary';
export { NodeRenderer } from './NodeRenderer';

// Reusable chart primitives + data-resolution hook. Surfaced so consumer-defined nodes
// can render minimal numeric visualizations without pulling in a charting library.
export { BarChart, Sparkline } from './Charts';
export { useDataRange, useRangedNode, setDataRange, getDataRange, type DataRange } from './dataRange';
export type { ChartProps } from './Charts';
export { TextInputField } from './TextInputField';
export type { TextInputFieldProps } from './TextInputField';
export { HintCard } from './HintCard';
export type { HintCardProps } from './HintCard';

// Registration / stepped-flow UI primitives (used across app enrolment, questionnaires, …).
export { PageHeader } from './PageHeader';
export type { PageHeaderProps } from './PageHeader';
export { StepSlider } from './StepSlider';
export type { StepSliderProps } from './StepSlider';
export { PillButton } from './PillButton';
export type { PillButtonProps } from './PillButton';
export { ProgressRing } from './ProgressRing';
export type { ProgressRingProps } from './ProgressRing';
export { useStepFlow } from './useStepFlow';
export type { StepFlow, StepDirection } from './useStepFlow';
export { useSlideOverlay } from './useSlideOverlay';
export { useTopInset } from './useTopInset';
export { useBottomInset } from './useBottomInset';
export { useStepHaptics } from './useStepHaptics';
export { NotificationsScreen } from './NotificationsScreen';
export type { NotificationsScreenProps } from './NotificationsScreen';
export { ConnectHealthScreen } from './ConnectHealthScreen';
export type { ConnectHealthScreenProps } from './ConnectHealthScreen';
export { TaskInstructionsScreen } from './TaskInstructionsScreen';
export type { TaskInstructionsScreenProps } from './TaskInstructionsScreen';
export { TaskCompletionScreen } from './nodes/questionnaire/TaskCompletionScreen';
export type { TaskCompletionScreenProps } from './nodes/questionnaire/TaskCompletionScreen';
export { LoadingDots, LoadingScreen } from './LoadingScreen';
export type { LoadingDotsProps, LoadingScreenProps } from './LoadingScreen';
export { useDashboardData } from './useDashboardData';
export type { ResolvedSeries, DashboardDataState } from './useDashboardData';
export type { StatCardType, StatCardSize } from './nodes/card/StatCardNode';
export type { TaskCardType } from './nodes/card/TaskCardNode';
export type { DataWheelSize } from './nodes/card/DataWheelCardNode';
export type { BarChartSize } from './nodes/card/BarChartCardNode';
export type { LineGraphXAxis } from './nodes/card/LineGraphCardNode';

export {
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
  BarChartCardNode,
  ArcDataCardNode,
  LineGraphCardNode,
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
} from './nodes';

// Questionnaire sub-components (for custom questionnaire UIs)
export type { SpeechRecording } from './nodes/questionnaire';
export {
  RadioInput,
  CheckboxInput,
  MatrixRadioRows,
  RangeInput,
  SliderInput,
  VerticalSliderInput,
  ScaleInput,
  TextQuestionInput,
  InfoScreen,
  SpeechInput,
  QuestionRenderer,
  evaluateBranchingLogic,
  toQuestionPages,
  isMatrixQuestion,
  panelBehaviour,
  matrixPageTitle,
} from './nodes/questionnaire';

// Login / registration / enrolment screens
export { LoginScreen } from './LoginScreen';
export type { LoginScreenProps } from './LoginScreen';
export { PostEnrolmentFlow } from './PostEnrolmentFlow';
export type { PostEnrolmentFlowProps } from './PostEnrolmentFlow';
export { GradientMeshBackground } from './GradientMeshBackground';
export type { GradientMeshBackgroundProps } from './GradientMeshBackground';
export { WelcomeCard } from './WelcomeCard';
export type { WelcomeCardProps } from './WelcomeCard';
export { StudyNameModal } from './StudyNameModal';
export { StreakModal } from './StreakModal';
export { useStreakRisk } from './useStreakRisk';
export type { StudyNameModalProps } from './StudyNameModal';
export { RegistrationFlow } from './RegistrationFlow';
export type { RegistrationFlowProps } from './RegistrationFlow';
export { CameraScanScreen } from './CameraScanScreen';
export type { CameraScanScreenProps } from './CameraScanScreen';
