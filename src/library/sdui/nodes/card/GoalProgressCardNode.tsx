import React, { useEffect, useId, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import ArrowRightIcon from '../../../../theme/icons/arrowright.svg';
import SparkleIcon from '../../../../theme/icons/blobportal.svg';
import {
  DEFAULT_ACCENT,
  cardShadow,
  getColorTokens,
  layout as layoutTokens,
  mix,
  readableTextColor,
  textStyle,
  withAlpha,
  type ThemeMode,
} from '../../../../theme/theme';
import { MetricGlyph, metricStyle } from './metricStyle';
import { useDataRange, useRangedNode, type DataRange } from '../../dataRange';
import type { NodeProps } from '../../types';
import { RisingText } from '../../RisingText';
import { useLocalMetric } from '../../useLocalMetric';
import { SmallDataCard, smallText, isSmall } from './SmallDataCard';
import { CardInfo, headerIcons } from './CardInfo';
import { SummaryPill } from './SummaryPill';
import { openDataDetail } from './DataDetail';
import { CardEmpty, emptyCopy } from './CardEmpty';
import { PERIOD_LABELS, compactNumber, pillText, valueLabel } from './chartAxis';

const FILL_MS = 450;
/** The figure, bar and line the empty state stands in for, so the card keeps its height. */
const BODY_HEIGHT = 40 + layoutTokens.gap + 16 + layoutTokens.gap + 16;

/** How the copy names the goal, for each Day / Week / Month filter setting. */
const PERIODS: Record<DataRange, { goal: string; met: string }> = {
  day: { goal: 'today’s goal', met: 'today' },
  week: { goal: 'this week’s goal', met: 'this week' },
  month: { goal: 'this month’s goal', met: 'this month' },
};

/**
 * A value against its goal (Figma 4517:145): "6,240 / 10,000 steps", a bar, the percent, and how far
 * is left. Once the goal is met the card turns to the accent.
 *
 * Not tied to steps: `title`, `unit` and the copy are the blueprint's, and the figures come from
 * `value` / `target`, written per Day / Week / Month to follow the data filter, or from a local
 * `metric` (e.g. `task_completed`). `remainingText` and `goalMetText` replace the copy;
 * `{remaining}` and `{unit}` are filled in. `size: "small"` is the 1×1 version (Figma 4664:1092).
 */
export function GoalProgressCardNode(props: NodeProps) {
  return isSmall(props.node) ? <SmallGoalCard {...props} /> : <GoalProgressCard {...props} />;
}

function GoalProgressCard({ node: blueprintNode, context }: NodeProps) {
  const goal = useGoal(blueprintNode, context, false);
  const { title, unit, viewPath, showOpenButton, info, value, target, progress, message } = goal;
  const { surface, valueInk, ink, a11yPeriod, tokens, empty, metric, goalMet } = goal;
  const { showInfo, showOpen } = headerIcons(info, viewPath, showOpenButton);

  const summary = `${value.toLocaleString()} of ${target.toLocaleString()}${unit ? ` ${unit}` : ''}`;

  return (
    <View
      accessible
      accessibilityLabel={`${title}, ${a11yPeriod}. ${empty ? `${empty.headline}. ${empty.message}` : `${summary}. ${message}`}`}
      style={[styles.card, { backgroundColor: surface }, cardShadow]}
    >
      {/* A met goal gets the app's sparkle (the Portal shape), on the metric's own wash. */}
      {goalMet && metric && !empty && (
        <View pointerEvents="none" style={styles.sparkles}>
          <SparkleIcon width={40} height={40} color="#FFFFFF" style={styles.sparkleBig} />
          <SparkleIcon width={16} height={16} color="#FFFFFF" style={styles.sparkleSmall} />
        </View>
      )}
      {/* The detail page shows the card under its own title, so it can leave its header off. */}
      {blueprintNode.header !== false && (
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <MetricGlyph style={metric} />
            <Text style={[styles.title, { color: ink }]}>
              {title}
            </Text>
            {showInfo && info && <CardInfo title={title} info={info} color={withAlpha(ink, 0.55)} context={context} card={blueprintNode} />}
          </View>
          {showOpen && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open ${title}`}
              onPress={() => openDataDetail(context, title, viewPath, blueprintNode)}
              hitSlop={8}
              style={({ pressed }) => [
                styles.open,
                { backgroundColor: tokens.card.stats.openBadge },
                pressed && styles.pressed,
              ]}
            >
              <ArrowRightIcon width={13} height={12} color={tokens.card.stats.openIcon} />
            </Pressable>
          )}
        </View>
      )}

      {empty ? (
        <CardEmpty headline={empty.headline} message={empty.message} color={ink} minHeight={BODY_HEIGHT} />
      ) : (
        <>
          <View style={styles.summary}>
            <View style={styles.valueRow}>
              {/* New figures (the filter changing period) rise into place; the bar eases. */}
              <RisingText style={[styles.value, { color: valueInk }]}>{value.toLocaleString()}</RisingText>
              <Text style={[styles.small, { color: ink }]}>
                / {target.toLocaleString()}
                {unit ? ` ${unit}` : ''}
              </Text>
            </View>
          </View>

          <View style={styles.progress}>
            <GoalBar goal={goal} height={metric ? 16 : 8} />
            <RisingText style={[styles.percent, { color: ink }]}>{`${Math.round(progress * 100)}%`}</RisingText>
          </View>

          <SummaryPill
            text={message}
            metric={metric}
            context={context}
            // On a met goal's wash, a lighter step of it, as in Figma.
            background={goalMet ? withAlpha('#FFFFFF', 0.4) : undefined}
          />
        </>
      )}
    </View>
  );
}

/** The figure, "out of" the goal, the bar and what's left: no pill, so it fits one column. */
function SmallGoalCard({ node: blueprintNode, context }: NodeProps) {
  const goal = useGoal(blueprintNode, context, true);
  const { title, unit, a11yPeriod, value, target, progress, message, valueInk, ink, empty } = goal;
  const targetText = `out of ${compactNumber(target)}`;

  return (
    <SmallDataCard
      context={context}
      title={title}
      card={blueprintNode}
      viewPath={goal.viewPath}
      showOpenButton={goal.showOpenButton}
      info={goal.info}
      surface={goal.surface}
      ink={ink}
      accessibilityLabel={`${title}, ${a11yPeriod}. ${empty ? `${empty.headline}. ${empty.message}` : `${value.toLocaleString()} of ${target.toLocaleString()}${unit ? ` ${unit}` : ''}. ${message}`}`}
      value={
        empty ? (
          <Text style={[smallText.small, { color: ink }]}>{goal.periodName}</Text>
        ) : (
          <View>
            <RisingText style={[smallText.value, { color: valueInk }]} numberOfLines={1}>
              {value.toLocaleString()}
            </RisingText>
            <Text style={[smallText.small, { color: ink }]}>
              {targetText}
            </Text>
          </View>
        )
      }
    >
      {empty ? (
        <CardEmpty headline={empty.headline} color={ink} small />
      ) : (
        // As Figma 4929:2398, with what's left and the percentage beneath the bar; 16pt so the footprint shows.
        <View style={styles.smallVisual}>
          <View style={styles.progress}>
            <GoalBar goal={goal} height={goal.metric ? 16 : 8} />
          </View>
          <View style={styles.smallFoot}>
            <Text style={[smallText.small, styles.smallMessage, { color: ink }]}>{pillText(message)}</Text>
            <RisingText style={[styles.smallPercent, { color: ink }]}>{`${Math.round(progress * 100)}%`}</RisingText>
          </View>
        </View>
      )}
    </SmallDataCard>
  );
}

/**
 * The bar. A metric's bar (Figma 4929:2240) is its colour, lightening toward the tip, and the steps one
 * carries a footprint at its end; a plain goal keeps the flat brand bar.
 */
function GoalBar({ goal, height }: { goal: ReturnType<typeof useGoal>; height: number }) {
  const { metric, barColor, trackColor, barStyle, tokens } = goal;
  const gradientId = `goalFill${useId().replace(/:/g, '')}`;
  const round = { height, borderRadius: height / 2 };
  // The gradient spans the whole track and the growing bar uncovers it: sized to the bar, it was measured
  // mid-animation and covered only a sliver.
  const [trackWidth, setTrackWidth] = useState(0);
  return (
    <View
      style={[styles.track, round, { backgroundColor: trackColor }]}
      onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
    >
      <Animated.View style={[styles.bar, round, { backgroundColor: barColor }, barStyle]}>
        {metric && trackWidth > 0 && (
          <Svg width={trackWidth} height={height} style={styles.barGradient}>
            <Defs>
              <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={barColor} />
                <Stop offset="1" stopColor={mix(barColor, '#FFFFFF', 0.3)} />
              </LinearGradient>
            </Defs>
            <Rect width={trackWidth} height={height} fill={`url(#${gradientId})`} />
          </Svg>
        )}
        {metric?.kind === 'steps' && (
          <View style={styles.barTip}>
            <MetricGlyph style={metric} size={height - 4} color={tokens.card.stats.background} />
          </View>
        )}
      </Animated.View>
    </View>
  );
}

/** The goal's figures and colours, shared by both sizes. `small` picks the shorter copy. */
function useGoal(blueprintNode: NodeProps['node'], context: NodeProps['context'], small: boolean) {
  const range = useDataRange();
  const node = useRangedNode(blueprintNode);
  const period = PERIODS[range];

  const mode: ThemeMode = context.colorScheme ?? 'light';
  const brandColors = context.theme.brandColors;
  const tokens = getColorTokens(mode, brandColors);
  const brand = brandColors?.brand ?? tokens.button.background;
  const accent = brandColors?.accent ?? DEFAULT_ACCENT;

  const title = typeof node.title === 'string' ? node.title : 'Goal';
  const unit = typeof node.unit === 'string' ? node.unit : '';
  const periodLabel = valueLabel(node.periodLabel, 'total', range);
  const viewPath = typeof node.viewPath === 'string' && node.viewPath ? node.viewPath : undefined;
  const info = typeof node.info === 'string' && node.info ? node.info : undefined;
  const showOpenButton = node.showOpenButton;

  const local = useLocalMetric(typeof node.metric === 'string' ? node.metric : '');
  const value = local?.value ?? (typeof node.value === 'number' ? node.value : 0);
  const target =
    typeof node.target === 'number' && node.target > 0 ? node.target : local?.target && local.target > 0 ? local.target : 1;

  const progress = value / target;
  const goalMet = progress >= 1;
  const remaining = Math.max(0, Math.ceil(target - value));

  const fill = (text: string) =>
    text.replace(/\{remaining\}/g, remaining.toLocaleString()).replace(/\{unit\}/g, unit);
  const message = goalMet
    ? fill(
        typeof node.goalMetText === 'string'
          ? node.goalMetText
          : small
            ? 'Goal reached'
            : `Goal reached ${period.met}`,
      )
    : fill(
        typeof node.remainingText === 'string'
          ? node.remainingText
          : `{remaining}${unit ? ' {unit}' : ''} ${small ? 'to go' : `to reach ${period.goal}`}`,
      );

  // A metric's goal (steps) is its own colour, and once met the card takes that colour's wash; a plain
  // goal keeps the brand bar and turns to the accent, as in Figma's "Goal met" state.
  const metric = metricStyle(blueprintNode, context);
  const met = metric ? metric.wash : accent;
  const surface = goalMet ? met : tokens.card.stats.background;
  const text = tokens.text.primary;
  const valueInk = goalMet ? readableTextColor(met, { preferred: text }) : text;
  const ink = goalMet ? readableTextColor(met, { preferred: brand }) : text;
  const trackColor = withAlpha(valueInk, goalMet ? (metric ? 0.12 : 0.55) : 0.08);
  const barColor = metric ? (goalMet ? metric.deep : metric.ink) : brand;
  const a11yPeriod = `${PERIOD_LABELS[range]}${periodLabel ? `, ${periodLabel}` : ''}`;
  const empty = node.noData === true ? emptyCopy(node, title, range, { small }) : null;

  // Eases to the new length when the figures change, e.g. switching Day / Week / Month.
  const shown = useSharedValue(0);
  useEffect(() => {
    shown.value = withTiming(Math.min(1, Math.max(0, progress)), {
      duration: FILL_MS,
      easing: Easing.out(Easing.cubic),
    });
  }, [progress, shown]);
  const barStyle = useAnimatedStyle(() => ({ width: `${shown.value * 100}%` }));

  return {
    title,
    unit,
    viewPath,
    showOpenButton,
    info,
    value,
    target,
    progress,
    message,
    surface,
    valueInk,
    ink,
    trackColor,
    barColor,
    a11yPeriod,
    barStyle,
    tokens,
    empty,
    metric,
    goalMet,
    periodName: PERIOD_LABELS[range],
  };
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    gap: layoutTokens.gap,
    padding: layoutTokens.cardPadding,
    borderRadius: layoutTokens.radiusCard,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 28,
  },
  titleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    ...textStyle(12, 16, 'regular'),
    flexShrink: 1,
  },
  open: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    transform: [{ scale: 0.94 }],
  },
  summary: {
    gap: 4,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 4,
  },
  value: { ...textStyle(36, 40, 'bold'), fontWeight: '700' },
  small: textStyle(12, 16, 'regular'),
  progress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  track: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  bar: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  barGradient: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  barTip: {
    position: 'absolute',
    right: 2,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  sparkles: {
    position: 'absolute',
    top: 44,
    right: 28,
    width: 64,
    height: 64,
  },
  sparkleBig: {
    position: 'absolute',
    top: 0,
    left: 0,
    opacity: 0.9,
  },
  sparkleSmall: {
    position: 'absolute',
    top: 38,
    left: 44,
    opacity: 0.8,
  },
  percent: { ...textStyle(12, 16, 'bold'), fontWeight: '700' },
  smallVisual: {
    gap: 10,
  },
  smallFoot: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  smallMessage: {
    flexShrink: 1,
  },
  smallPercent: { ...textStyle(12, 16, 'semiBold'), fontWeight: '600' },
});
