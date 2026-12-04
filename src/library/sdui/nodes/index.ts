import { NodeRegistry } from '../NodeRegistry';

import { ActionNode } from './ActionNode';
import { AlertBannerNode } from './AlertBannerNode';
import { CalendarNode } from './CalendarNode';
import { CardNode } from './CardNode';
import { StatCardNode } from './card/StatCardNode';
import { TaskCardNode } from './card/TaskCardNode';
import { ToDoStatusNode } from './card/ToDoStatusNode';
import { DataWheelCardNode } from './card/DataWheelCardNode';
import { OnDemandCardNode } from './card/OnDemandCardNode';
import { CalendarContributionCardNode } from './card/CalendarContributionCardNode';
import { DevicesCardNode } from './card/DevicesCardNode';
import { StudyInfoCardNode } from './card/StudyInfoCardNode';
import { DataRangeNode } from './DataRangeNode';
import { GoalProgressCardNode } from './card/GoalProgressCardNode';
import { TrendCardNode } from './card/TrendCardNode';
import { BarCardNode } from './card/BarCardNode';
import { StressLevelCardNode } from './card/StressLevelCardNode';
import { TextCardNode } from './card/TextCardNode';
import { OnDemandTaskListNode } from './section/OnDemandTaskListNode';
import { StreakCardNode } from './card/StreakCardNode';
import { BarChartCardNode } from './card/BarChartCardNode';
import { ArcDataCardNode } from './card/ArcDataCardNode';
import { LineGraphCardNode } from './card/LineGraphCardNode';
import { CardSectionNode } from './section/CardSectionNode';
import { TaskListSectionNode } from './section/TaskListSectionNode';
import { NotificationListNode } from './section/NotificationListNode';
import { ConnectDevicesMenuNode } from './ConnectDevicesMenuNode';
import { HeaderNode } from './header/HeaderNode';
import { InboxItemListCoordinatorNode } from './InboxItemListCoordinatorNode';
import { InboxItemListNode } from './InboxItemListNode';
import { NavbarNode } from './navbar/NavbarNode';
import { QuestionnaireScreenNode } from './QuestionnaireScreenNode';
import { RelativeActivityTodayNode } from './RelativeActivityTodayNode';
import { SectionNode } from './SectionNode';
import { SettingsRowNode } from './SettingsRowNode';
import { SurveyTaskListNode } from './SurveyTaskListNode';
import { TextNode } from './TextNode';
import { ViewNode } from './ViewNode';
import { GraphDataNode } from './GraphDataNode';
import { HealthKitNode } from './HealthKitNode';

/**
 * Idempotently register every built-in node type in the `NodeRegistry` singleton. The
 * library's public `SDUIShell` calls this on first mount; tests and hosts can also call
 * it explicitly before constructing the shell.
 */
let registered = false;
export function registerBuiltInNodes(): void {
  if (registered) return;
  const registry = NodeRegistry.getInstance();

  registry.register('ViewNode', ViewNode);
  registry.register('SectionNode', SectionNode);
  registry.register('CardNode', CardNode);
  registry.register('StatCardNode', StatCardNode);
  registry.register('CardSectionNode', CardSectionNode);
  registry.register('HeaderNode', HeaderNode);
  registry.register('NavbarNode', NavbarNode);
  registry.register('TextNode', TextNode);
  registry.register('ActionNode', ActionNode);
  registry.register('ConnectDevicesMenuNode', ConnectDevicesMenuNode);
  registry.register('SettingsRowNode', SettingsRowNode);
  registry.register('AlertBannerNode', AlertBannerNode);
  registry.register('InboxItemListCoordinatorNode', InboxItemListCoordinatorNode);
  registry.register('InboxItemListNode', InboxItemListNode);
  registry.register('RelativeActivityTodayNode', RelativeActivityTodayNode);
  registry.register('TaskCardNode', TaskCardNode);
  registry.register('ToDoStatusNode', ToDoStatusNode);
  registry.register('TaskListSectionNode', TaskListSectionNode);
  registry.register('CalendarNode', CalendarNode);
  registry.register('SurveyTaskListNode', SurveyTaskListNode);
  registry.register('QuestionnaireScreenNode', QuestionnaireScreenNode);
  registry.register('DataWheelCardNode', DataWheelCardNode);
  registry.register('OnDemandCardNode', OnDemandCardNode);
  registry.register('CalendarContributionCardNode', CalendarContributionCardNode);
  registry.register('DevicesCardNode', DevicesCardNode);
  registry.register('StudyInfoCardNode', StudyInfoCardNode);
  registry.register('DataRangeNode', DataRangeNode);
  registry.register('GoalProgressCardNode', GoalProgressCardNode);
  registry.register('TrendCardNode', TrendCardNode);
  registry.register('BarCardNode', BarCardNode);
  registry.register('StressLevelCardNode', StressLevelCardNode);
  registry.register('TextCardNode', TextCardNode);
  registry.register('OnDemandTaskListNode', OnDemandTaskListNode);
  registry.register('StreakCardNode', StreakCardNode);
  registry.register('BarChartCardNode', BarChartCardNode);
  registry.register('ArcDataCardNode', ArcDataCardNode);
  registry.register('LineGraphCardNode', LineGraphCardNode);
  registry.register('GraphDataNode', GraphDataNode);
  registry.register('NotificationListNode', NotificationListNode);
  registry.register('HealthKitNode', HealthKitNode);

  registered = true;
}

export {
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
  StreakCardNode,
  BarChartCardNode,
  ArcDataCardNode,
  LineGraphCardNode,
  CardSectionNode,
  TaskListSectionNode,
  NotificationListNode,
  ConnectDevicesMenuNode,
  HeaderNode,
  InboxItemListCoordinatorNode,
  InboxItemListNode,
  NavbarNode,
  QuestionnaireScreenNode,
  RelativeActivityTodayNode,
  SectionNode,
  SettingsRowNode,
  SurveyTaskListNode,
  TextNode,
  ViewNode,
  GraphDataNode,
  HealthKitNode,
};
