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
import { CardSectionNode } from './section/CardSectionNode';
import { TaskListSectionNode } from './section/TaskListSectionNode';
import { NotificationListNode } from './section/NotificationListNode';
import { HeaderNode } from './header/HeaderNode';
import { InboxItemListCoordinatorNode } from './InboxItemListCoordinatorNode';
import { InboxItemListNode } from './InboxItemListNode';
import { NavbarNode } from './navbar/NavbarNode';
import { QuestionnaireScreenNode } from './QuestionnaireScreenNode';
import { SectionNode } from './SectionNode';
import { SettingsRowNode } from './SettingsRowNode';
import { SurveyTaskListNode } from './SurveyTaskListNode';
import { TextNode } from './TextNode';
import { ViewNode } from './ViewNode';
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
  registry.register('SettingsRowNode', SettingsRowNode);
  registry.register('AlertBannerNode', AlertBannerNode);
  registry.register('InboxItemListCoordinatorNode', InboxItemListCoordinatorNode);
  registry.register('InboxItemListNode', InboxItemListNode);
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
  CardSectionNode,
  TaskListSectionNode,
  NotificationListNode,
  HeaderNode,
  InboxItemListCoordinatorNode,
  InboxItemListNode,
  NavbarNode,
  QuestionnaireScreenNode,
  SectionNode,
  SettingsRowNode,
  SurveyTaskListNode,
  TextNode,
  ViewNode,
  HealthKitNode,
};
