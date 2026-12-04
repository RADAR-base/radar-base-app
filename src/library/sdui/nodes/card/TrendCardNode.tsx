import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { GRAPHIC_MAX_FONT_SCALE } from '../../../../theme/fontScaling';
import { PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import ArrowRightIcon from '../../../../theme/icons/arrowright.svg';
import {
  cardShadow,
  getColorTokens,
  layout as layoutTokens,
  textStyle,
  withAlpha,
  type ThemeMode,
} from '../../../../theme/theme';
import { useDataRange, useRangedNode } from '../../dataRange';
import { useScrollLock } from '../../ScrollLockContext';
import { RisingText, useRiseStyle } from '../../RisingText';
import { useStepHaptics } from '../../useStepHaptics';
import type { NodeProps } from '../../types';
import { SmallDataCard, isSmall, smallText } from './SmallDataCard';
import { CardInfo, headerIcons } from './CardInfo';
import { SummaryPill } from './SummaryPill';
import { CardStats, seriesStats } from './cardStats';
import { StressGradient, isStressCard, stressColor } from './stressColor';
import { openDataDetail } from './DataDetail';
import { CardEmpty, emptyCopy } from './CardEmpty';
import { MetricGlyph, metricStyle } from './metricStyle';
import {
  PERIOD_LABELS,
  aggregateOf,
  formatNumber,
  headlineValue,
  niceTicks,
  pointLabel,
  smoothPath,
  spanOf,
  valueLabel,
  xLabels,
  type Span,
} from './chartAxis';

// Figma 4517:75's chart: a 24pt axis column, 6pt gap, an 80pt plot and a 12pt label row.
const AXIS_WIDTH = 24;
const AXIS_GAP = 6;
const PLOT_HEIGHT = 80;
/** The figure and chart the empty state stands in for, so the card keeps its height. */
const BODY_HEIGHT = 40 + layoutTokens.gap + PLOT_HEIGHT + 6 + 12;
/** Where the top and bottom gridlines sit inside the plot. */
const PLOT_TOP = 5;
const PLOT_BOTTOM = 79;
/** Room for an x label ("W4", "18", "00:00"), centred under its column. */
const LABEL_WIDTH = 36;
/** Room left above and below the data on the y-axis, in the measure's own unit. */
const DEFAULT_AXIS_PADDING = 10;
const DOT_RADIUS = 4.5;
/** The dot while it is being dragged, so the point under the finger stands out. */
const DOT_RADIUS_ACTIVE = 7;
const DOT_SPRING = { damping: 14, stiffness: 260, mass: 0.6 } as const;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedRect = Animated.createAnimatedComponent(Rect);
const PLOT_ENTER_MS = 320;
const PLOT_ENTER_SHIFT = 6;
/** A range chart's bar (Figma 4922:2235); its dot is the same width, so the two read as one mark. */
const RANGE_BAR_WIDTH = 8;
/** The bar's share of its column at most, so 24 hours still leave gaps between them. */
const RANGE_BAR_SHARE = 0.6;
const RANGE_BAR_OPACITY = 0.4;
/** The dragged-over bar and dot, grown as the line's dot is. */
const RANGE_ACTIVE_SCALE = 1.5;
/** The small card's hollow end-of-line dot. */
const SPARK_DOT_RADIUS = 4;
/** The halo round the latest point, at rest and at the top of a beat. */
const HALO_REST = DOT_RADIUS + 4;
const HALO_BEAT = DOT_RADIUS + 8;
const HALO_BEATS = 4;

/** The line's shape closed down to `bottom`, for the soft fill under a metric's line. */
function areaPath(points: { x: number; y: number }[], bottom: number): string {
  if (points.length < 2) return '';
  return `${smoothPath(points)} L ${points[points.length - 1].x} ${bottom} L ${points[0].x} ${bottom} Z`;
}

/** A metric's colour fading down to nothing, under its line. */
function AreaGradient({ id, color }: { id: string; color: string }) {
  return (
    <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <Stop offset="0" stopColor={color} stopOpacity={0.28} />
      <Stop offset="1" stopColor={color} stopOpacity={0} />
    </LinearGradient>
  );
}

/** The soft shading under a line: the metric's colour fading down, or for stress the scale's own colours, faint. */
function LineFill({ d, areaId, stressId, color }: { d: string; areaId: string; stressId: string | null; color: string }) {
  if (stressId) return <Path d={d} fill={`url(#${stressId})`} fillOpacity={0.16} />;
  return (
    <>
      <Defs>
        <AreaGradient id={areaId} color={color} />
      </Defs>
      <Path d={d} fill={`url(#${areaId})`} />
    </>
  );
}

/**
 * A reading and its recent trend (Figma 4570:1017): the headline value, a line across the period, and
 * the participant's usual range as a dashed line at its middle. The line is always shaded underneath.
 *
 * Not tied to heart rate: `title`, `unit`, the figures and the copy are the blueprint's. `values` (the
 * line), `value` (the headline; defaults to the last point under Day, else the period's average, or
 * total with `aggregate: "total"`), `labels` and `usualRange` ([low, high])
 * can be written per Day / Week / Month to follow the data filter. `info` adds an ⓘ that explains the
 * measure; `summary` replaces the usual-range sentence. `size: "small"` is the 1×1 version (Figma
 * 4664:1110): the reading and a bare line.
 *
 * `chart: "range"` draws each slot as a pale bar from its low to its high with a dot for its average
 * (Figma 4922:2189, blood oxygen); its `values` are then `[low, average, high]`.
 */
export function TrendCardNode(props: NodeProps) {
  return isSmall(props.node) ? <SmallTrendCard {...props} /> : <TrendCard {...props} />;
}

function SmallTrendCard({ node: blueprintNode, context }: NodeProps) {
  const range = useDataRange();
  const node = useRangedNode(blueprintNode);
  const tokens = getColorTokens(context.colorScheme ?? 'light', context.theme.brandColors);
  const text = tokens.text.primary;
  const metric = metricStyle(blueprintNode, context);
  const line = metric?.ink ?? context.theme.brandColors?.brand ?? tokens.button.background;
  const sparkUid = useId().replace(/:/g, '');
  const areaId = `sparkArea${sparkUid}`;
  const stressId = `sparkStress${sparkUid}`;
  const mode: ThemeMode = context.colorScheme ?? 'light';
  const stress = isStressCard(blueprintNode);

  const title = typeof node.title === 'string' ? node.title : 'Trend';
  const unit = typeof node.unit === 'string' ? node.unit : '';
  const aggregate = aggregateOf(node.aggregate, 'average');
  const periodLabel = valueLabel(node.periodLabel, aggregate, range);
  const spread = node.chart === 'range';
  const spans = spansOf(node.values, spread);
  const values = spans.flatMap((s) => (s ? [s.mid] : []));
  const headline = typeof node.value === 'number' ? node.value : headlineValue(values, range, aggregate);
  const empty = isEmpty(node, values) ? emptyCopy(node, title, range, { small: true }) : null;

  const [size, setSize] = useState({ width: 0, height: 0 });
  const enterStyle = useRiseStyle(range);

  // Spans the plot top to bottom, inset so the end dot isn't clipped.
  const inset = SPARK_DOT_RADIUS + 1;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const sparkY = (v: number) => (hi === lo ? size.height / 2 : inset + ((hi - v) / (hi - lo)) * (size.height - inset * 2));
  const points = values.map((v, i) => ({
    x: inset + (i / Math.max(1, values.length - 1)) * (size.width - inset * 2),
    y: sparkY(v),
  }));
  const last = points[points.length - 1];
  // A flat line has no height for the gradient to run up, so it takes its reading's colour.
  const lineStroke = !stress ? line : hi === lo ? stressColor(hi, mode) : `url(#${stressId})`;

  return (
    <SmallDataCard
      context={context}
      title={title}
      card={blueprintNode}
      viewPath={typeof node.viewPath === 'string' && node.viewPath ? node.viewPath : undefined}
      showOpenButton={node.showOpenButton}
      info={typeof node.info === 'string' && node.info ? node.info : undefined}
      accessibilityLabel={`${title}, ${PERIOD_LABELS[range]}${periodLabel ? `, ${periodLabel}` : ''}: ${empty ? `${empty.headline}. ${empty.message}` : `${headline != null ? formatNumber(headline) : 'no reading'}${unit ? ` ${unit}` : ''}`}`}
      value={
        empty ? (
          <Text style={[smallText.small, { color: text }]}>{PERIOD_LABELS[range]}</Text>
        ) : headline != null && (
          <View style={smallText.valueRow}>
            <RisingText style={[smallText.value, { color: text }]} numberOfLines={1}>
              {formatNumber(headline)}
            </RisingText>
            {!!unit && <Text style={[smallText.small, { color: text }]}>{unit}</Text>}
          </View>
        )
      }
    >
      {empty ? (
        <CardEmpty headline={empty.headline} color={text} small />
      ) : (
        <Animated.View
          style={[styles.spark, enterStyle]}
          onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
        >
          {spread && values.length > 0 && size.width > 0 && (
            <Svg width={size.width} height={size.height} style={StyleSheet.absoluteFill}>
              {stress && (
                <Defs>
                  <StressGradient id={stressId} mode={mode} yFor={sparkScale(spans, size.height)} />
                </Defs>
              )}
              <RangeMarks
                spans={spans}
                width={size.width}
                yFor={sparkScale(spans, size.height)}
                ink={line}
                latest={metric?.deep ?? line}
                marked={lastIndex(spans)}
                stress={stress ? { barFill: `url(#${stressId})`, mode } : undefined}
              />
            </Svg>
          )}
          {!spread && values.length > 1 && size.width > 0 && (
            // Out of flow, so the drawing sized from this view's layout can't push that layout taller.
            <Svg width={size.width} height={size.height} style={StyleSheet.absoluteFill}>
              {stress && (
                <Defs>
                  <StressGradient id={stressId} mode={mode} yFor={sparkY} />
                </Defs>
              )}
              <LineFill
                d={areaPath(points, size.height)}
                areaId={areaId}
                stressId={stress && hi !== lo ? stressId : null}
                color={stress ? stressColor(hi, mode) : line}
              />
              <Path
                d={smoothPath(points)}
                stroke={lineStroke}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <Circle
                cx={last.x}
                cy={last.y}
                r={SPARK_DOT_RADIUS}
                fill={tokens.card.stats.background}
                stroke={stress ? stressColor(values[values.length - 1], mode) : line}
                strokeWidth={2}
              />
            </Svg>
          )}
        </Animated.View>
      )}
    </SmallDataCard>
  );
}

function TrendCard({ node: blueprintNode, context }: NodeProps) {
  const range = useDataRange();
  const node = useRangedNode(blueprintNode);

  const mode: ThemeMode = context.colorScheme ?? 'light';
  const brandColors = context.theme.brandColors;
  const tokens = getColorTokens(mode, brandColors);
  const text = tokens.text.primary;
  const muted = withAlpha(text, 0.55);
  // A metric (heart rate) draws in its own colour, with a soft fill under the line.
  const metric = metricStyle(blueprintNode, context);
  const line = metric?.ink ?? brandColors?.brand ?? tokens.button.background;
  const uid = useId().replace(/:/g, '');
  const areaId = `trendArea${uid}`;
  const stressId = `trendStress${uid}`;
  const stress = isStressCard(blueprintNode);
  const surface = tokens.card.stats.background;

  const title = typeof node.title === 'string' ? node.title : 'Trend';
  const unit = typeof node.unit === 'string' ? node.unit : '';
  const aggregate = aggregateOf(node.aggregate, 'average');
  const info = typeof node.info === 'string' && node.info ? node.info : undefined;
  const viewPath = typeof node.viewPath === 'string' && node.viewPath ? node.viewPath : undefined;
  const showOpenButton = node.showOpenButton;

  const { showInfo, showOpen } = headerIcons(info, viewPath, showOpenButton);

  // A column per hour, day or week; `null` (or any non-number) leaves its column empty.
  const spread = node.chart === 'range';
  const spans = spansOf(node.values, spread);
  const slots = spans.map((s) => s?.mid ?? null);
  const filled = slots.flatMap((v, i) => (v != null ? [i] : []));
  const values = filled.map((i) => slots[i] as number);
  const lastFilled = filled[filled.length - 1];
  const headline = typeof node.value === 'number' ? node.value : headlineValue(values, range, aggregate);
  const usual = usualRangeOf(node.usualRange);
  const labels = xLabels(range, slots.length, node.labels);
  const empty = isEmpty(node, values) ? emptyCopy(node, title, range) : null;

  const [plotWidth, setPlotWidth] = useState(0);

  // Dragging across the plot picks a point: the headline, its label and the sentence follow it, and
  // letting go returns them to the headline figure.
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const scrubbing = activeIndex != null && slots[activeIndex] != null;
  const value = scrubbing ? (slots[activeIndex] as number) : headline;
  const pointName = scrubbing ? pointLabel(range, activeIndex, slots.length, node.labels) : null;
  const markedSpan = spans[scrubbing ? (activeIndex as number) : lastFilled] ?? null;
  const summary =
    typeof node.summary === 'string'
      ? node.summary
      : spread && markedSpan
        ? spanSentence(markedSpan, unit)
        : usual && value != null
          ? usualSentence(value, usual, unit)
          : '';

  // Grows while dragging and settles back on release.
  const dotRadius = useSharedValue(DOT_RADIUS);
  useEffect(() => {
    dotRadius.value = withSpring(scrubbing ? DOT_RADIUS_ACTIVE : DOT_RADIUS, DOT_SPRING);
  }, [scrubbing, dotRadius]);
  const dotProps = useAnimatedProps(() => ({ r: dotRadius.value }));

  // A new period's line can't morph from the last (7 points to 4), so it fades and rises in instead.
  const reduceMotion = useReducedMotion();

  // Heart rate's latest point beats a few times at the reading's own pace when it arrives, then rests.
  const halo = useSharedValue(HALO_REST);
  const beatPace = metric?.kind === 'heart' && headline != null && headline > 0 ? headline : null;
  useEffect(() => {
    if (beatPace == null || reduceMotion) return;
    const beat = Math.min(1500, Math.max(400, 60000 / beatPace));
    halo.value = withSequence(
      withRepeat(
        withSequence(
          withTiming(HALO_BEAT, { duration: beat * 0.3, easing: Easing.out(Easing.cubic) }),
          withTiming(HALO_REST, { duration: beat * 0.7, easing: Easing.inOut(Easing.cubic) }),
        ),
        HALO_BEATS,
        false,
      ),
      withTiming(HALO_REST, { duration: 0 }),
    );
  }, [beatPace, reduceMotion, halo]);
  const haloProps = useAnimatedProps(() => ({ r: halo.value }));
  const enter = useSharedValue(1);
  const lastRange = useRef(range);
  useEffect(() => {
    if (lastRange.current === range) return;
    lastRange.current = range;
    if (reduceMotion) return;
    enter.value = withSequence(
      withTiming(0, { duration: 0 }),
      withTiming(1, { duration: PLOT_ENTER_MS, easing: Easing.out(Easing.cubic) }),
    );
  }, [range, reduceMotion, enter]);
  const plotEnter = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateY: (1 - enter.value) * PLOT_ENTER_SHIFT }],
  }));

  const { setLocked } = useScrollLock();
  const tick = useStepHaptics();
  // The responder is made once, so it reads the live layout and callbacks through a ref.
  const live = useRef({ width: 0, count: 0, filled: [] as number[], index: null as number | null, setLocked, tick });
  live.current = { ...live.current, width: plotWidth, count: slots.length, filled, setLocked, tick };
  const scrubResponder = useMemo(() => {
    const pick = (x: number) => {
      const { width, count, filled: withReading, index } = live.current;
      if (width <= 0 || withReading.length < 2) return;
      // Each point owns the column it sits in the middle of; an empty column gives the nearest reading.
      const column = Math.min(count - 1, Math.max(0, Math.floor((x / width) * count)));
      const next = withReading.reduce((best, i) => (Math.abs(i - column) < Math.abs(best - column) ? i : best));
      if (next === index) return;
      live.current.index = next;
      live.current.tick();
      setActiveIndex(next);
    };
    const release = () => {
      live.current.setLocked(false);
      live.current.index = null;
      setActiveIndex(null);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      // Holds the gesture so the page doesn't take it over as a scroll.
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        live.current.setLocked(true);
        pick(e.nativeEvent.locationX);
      },
      onPanResponderMove: (e) => pick(e.nativeEvent.locationX),
      onPanResponderRelease: release,
      onPanResponderTerminate: release,
    });
  }, []);

  // The axis spans the line and the usual line, so neither is cut off.
  // `axisPadding` (10 by default) above the highest point and below the lowest, never below 0: these
  // are measurements, so a negative axis would show values that can't happen.
  const axisPadding =
    typeof node.axisPadding === 'number' && node.axisPadding >= 0 ? node.axisPadding : DEFAULT_AXIS_PADDING;
  const lows = spans.flatMap((s) => (s ? [s.low] : []));
  const highs = spans.flatMap((s) => (s ? [s.high] : []));
  // The usual range as one dashed line at its middle, like a bar card's `reference`.
  const usualMid = usual ? (usual[0] + usual[1]) / 2 : null;
  const ticks = niceTicks(
    Math.max(0, Math.min(...lows, ...(usualMid != null ? [usualMid] : [])) - axisPadding),
    Math.max(...highs, ...(usualMid != null ? [usualMid] : [])) + axisPadding,
  );
  const yFor = (v: number) => {
    const lo = ticks[0];
    const hi = ticks[ticks.length - 1];
    return PLOT_BOTTOM - ((v - lo) / (hi - lo || 1)) * (PLOT_BOTTOM - PLOT_TOP);
  };
  // Each point sits over the centre of its label, so the line and the days line up.
  const xFor = (i: number) => ((i + 0.5) * plotWidth) / Math.max(1, slots.length);
  const points = filled.map((i) => ({ x: xFor(i), y: yFor(slots[i] as number) }));
  // The dot marks the latest reading, or the point being dragged over.
  const marked = points[scrubbing ? filled.indexOf(activeIndex) : points.length - 1];

  return (
    <View style={[styles.card, { backgroundColor: surface }, cardShadow]}>
      {/* The detail page shows the card under its own title, so it can leave its header off. */}
      {blueprintNode.header !== false && (
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <MetricGlyph style={metric} />
            <Text style={[styles.small, styles.title, { color: text }]}>
              {title}
            </Text>
            {showInfo && info && <CardInfo title={title} info={info} color={muted} context={context} card={blueprintNode} />}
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
        <CardEmpty headline={empty.headline} message={empty.message} color={text} minHeight={BODY_HEIGHT} />
      ) : (
        <View style={styles.summary}>
          {value != null && (
            <View style={styles.valueRow}>
              {/* A new period's reading rises into place; a dragged-over point shows at once, keeping up
                  with the finger. */}
              <RisingText style={[styles.value, { color: text }]} still={scrubbing}>
                {formatNumber(value)}
              </RisingText>
              {!!unit && <Text style={[styles.small, { color: text }]}>{unit}</Text>}
              {/* A dragged-over point's label sits beside the figure, so nothing above it moves. */}
              {pointName && (
                <Text style={[styles.small, { color: muted }]}>· {pointName}</Text>
              )}
            </View>
          )}
        </View>
      )}
      {!!summary && !empty && (
        <SummaryPill text={summary} metric={metric} context={context} />
      )}

      {values.length > (spread ? 0 : 1) && (
        <View
          style={styles.chart}
          accessible
          accessibilityLabel={`${title} chart: ${
            spread
              ? spans.flatMap((s) => (s ? [`${formatNumber(s.mid)} (${formatNumber(s.low)} to ${formatNumber(s.high)})`] : [])).join(', ')
              : values.map(formatNumber).join(', ')
          }${unit ? ` ${unit}` : ''}`}
        >
          {/* Ticks, top to bottom, each centred on its gridline. */}
          <View style={styles.axis}>
            {[...ticks].reverse().map((tick) => (
              <Text key={tick} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={GRAPHIC_MAX_FONT_SCALE} style={[styles.tick, { color: muted, top: yFor(tick) - 6 }]}>
                {formatNumber(tick)}
              </Text>
            ))}
          </View>

          <Animated.View style={[styles.plotColumn, plotEnter]}>
            <View
              style={styles.plot}
              // The plot, not the line or a dot under the finger, takes the touch, so `locationX` is across the plot.
              pointerEvents="box-only"
              onLayout={(e) => setPlotWidth(e.nativeEvent.layout.width)}
              {...scrubResponder.panHandlers}
            >
              {ticks.map((tick, i) => (
                <View
                  key={tick}
                  style={[
                    styles.grid,
                    // The bottom line is the baseline, a touch stronger than the rest.
                    { top: yFor(tick), backgroundColor: withAlpha(text, i === 0 ? 0.16 : 0.07) },
                  ]}
                />
              ))}
              {plotWidth > 0 && (
                <Svg width={plotWidth} height={PLOT_HEIGHT} style={StyleSheet.absoluteFill}>
                  {stress && (
                    <Defs>
                      <StressGradient id={stressId} mode={mode} yFor={yFor} />
                    </Defs>
                  )}
                  {usualMid != null && (
                    <Line
                      x1={0}
                      y1={yFor(usualMid)}
                      x2={plotWidth}
                      y2={yFor(usualMid)}
                      stroke={withAlpha(text, 0.6)}
                      strokeWidth={1}
                      strokeDasharray="3 3"
                    />
                  )}
                  {!spread && (
                    <LineFill d={areaPath(points, PLOT_BOTTOM)} areaId={areaId} stressId={stress ? stressId : null} color={line} />
                  )}
                  {!spread && (
                    <Path
                      d={smoothPath(points)}
                      stroke={stress ? `url(#${stressId})` : line}
                      strokeWidth={metric || stress ? 2.5 : 2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      fill="none"
                    />
                  )}
                  {scrubbing && marked && (
                    <Line
                      x1={marked.x}
                      y1={0}
                      x2={marked.x}
                      y2={PLOT_HEIGHT}
                      stroke={withAlpha(text, 0.25)}
                      strokeWidth={1}
                    />
                  )}
                  {spread && (
                    <RangeMarks
                      spans={spans}
                      width={plotWidth}
                      yFor={yFor}
                      ink={line}
                      latest={metric?.deep ?? line}
                      marked={scrubbing ? (activeIndex as number) : lastFilled}
                      active={scrubbing ? activeIndex : null}
                      stress={stress ? { barFill: `url(#${stressId})`, mode } : undefined}
                    />
                  )}
                  {!spread && metric && marked && !scrubbing && (
                    <AnimatedCircle cx={marked.x} cy={marked.y} animatedProps={haloProps} fill={withAlpha(line, 0.2)} />
                  )}
                  {!spread && marked && (
                    <AnimatedCircle
                      cx={marked.x}
                      cy={marked.y}
                      animatedProps={dotProps}
                      fill={stress ? stressColor(slots[scrubbing ? (activeIndex as number) : lastFilled] ?? 0, mode) : line}
                      stroke={surface}
                      strokeWidth={2}
                    />
                  )}
                </Svg>
              )}
            </View>
            {/* Each label centred under its column, so 24 hours don't squeeze their text. */}
            <View style={styles.labels}>
              {plotWidth > 0 &&
                labels.map((label, i) =>
                  label ? (
                    <Text
                      key={i}
                      numberOfLines={1}
                      maxFontSizeMultiplier={GRAPHIC_MAX_FONT_SCALE}
                      style={[
                        styles.label,
                        { left: xFor(i) - LABEL_WIDTH / 2 },
                        // The marked point's label stands out: the latest, or the one being dragged over.
                        i === (scrubbing ? activeIndex : lastFilled)
                          ? [styles.labelNow, { color: text }]
                          : { color: muted },
                      ]}
                    >
                      {label}
                    </Text>
                  ) : null,
                )}
            </View>
          </Animated.View>
        </View>
      )}

      {/* `stats: true`: the period's average, lowest and highest under the chart. */}
      {blueprintNode.stats === true && !empty && (
        <CardStats
          stats={seriesStats(slots, 'trend', range, aggregate, false, node.labels, (v) => `${formatNumber(v)}${unit === '%' ? '%' : unit ? ` ${unit}` : ''}`)}
          text={text}
        />
      )}
    </View>
  );
}

/** Each slot's reading; a range chart's keeps its low and high. */
function spansOf(raw: unknown, spread: boolean): (Span | null)[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((v) => (spread ? spanOf(v) : typeof v === 'number' ? { low: v, mid: v, high: v } : null));
}

function lastIndex(spans: (Span | null)[]): number {
  return spans.reduce((last, s, i) => (s ? i : last), -1);
}

/** The small card's scale: the lowest low to the highest high, inset so the end marks aren't clipped. */
function sparkScale(spans: (Span | null)[], height: number): (v: number) => number {
  const lo = Math.min(...spans.flatMap((s) => (s ? [s.low] : [])));
  const hi = Math.max(...spans.flatMap((s) => (s ? [s.high] : [])));
  const inset = RANGE_BAR_WIDTH / 2;
  return (v) => (hi === lo ? height / 2 : inset + ((hi - v) / (hi - lo)) * (height - inset * 2));
}

/** A pale bar from each slot's low to its high and a dot, the bar's width, at its average. */
function RangeMarks({
  spans,
  width,
  yFor,
  ink,
  latest,
  marked,
  active = null,
  stress,
}: {
  spans: (Span | null)[];
  width: number;
  yFor: (v: number) => number;
  ink: string;
  latest: string;
  marked: number;
  /** The slot under the finger, which grows. */
  active?: number | null;
  /** Stress: bars take the scale's gradient and each dot its reading's colour. */
  stress?: { barFill: string; mode: ThemeMode };
}) {
  const column = width / Math.max(1, spans.length);
  const bar = Math.min(RANGE_BAR_WIDTH, column * RANGE_BAR_SHARE);
  return (
    <>
      {spans.map((s, i) => {
        if (!s) return null;
        return (
          <RangeMark
            key={i}
            x={(i + 0.5) * column}
            high={yFor(s.high)}
            mid={yFor(s.mid)}
            low={yFor(s.low)}
            bar={bar}
            ink={stress?.barFill ?? ink}
            dot={stress ? stressColor(s.mid, stress.mode) : i === marked ? latest : ink}
            active={i === active}
          />
        );
      })}
    </>
  );
}

/** One slot's bar and dot, springing larger while it's held. */
function RangeMark({
  x,
  high,
  mid,
  low,
  bar,
  ink,
  dot,
  active,
}: {
  x: number;
  high: number;
  mid: number;
  low: number;
  bar: number;
  ink: string;
  dot: string;
  active: boolean;
}) {
  const size = useSharedValue(bar);
  useEffect(() => {
    size.value = withSpring(active ? bar * RANGE_ACTIVE_SCALE : bar, DOT_SPRING);
  }, [active, bar, size]);
  // Always covers its dot, so a steady night is still a round mark round it.
  const barProps = useAnimatedProps(() => {
    const w = size.value;
    const top = Math.min(high, mid - w / 2);
    const bottom = Math.max(low, mid + w / 2);
    return { x: x - w / 2, y: top, width: w, height: bottom - top, rx: w / 2 };
  });
  const dotProps = useAnimatedProps(() => ({ r: size.value / 2 }));
  return (
    <>
      <AnimatedRect animatedProps={barProps} fill={ink} opacity={RANGE_BAR_OPACITY} />
      <AnimatedCircle cx={x} cy={mid} animatedProps={dotProps} fill={dot} />
    </>
  );
}

/** "Between 93% and 98%": the marked slot's low and high. */
function spanSentence({ low, high }: Span, unit: string): string {
  const withUnit = (v: number) => `${formatNumber(v)}${unit === '%' ? '%' : unit ? ` ${unit}` : ''}`;
  return low === high ? withUnit(low) : `Between ${withUnit(low)} and ${withUnit(high)}`;
}

/** Nothing to draw: the blueprint gave no readings for the period, or says so with `noData`. */
function isEmpty(node: Record<string, unknown>, values: number[]): boolean {
  return node.noData === true || values.length === 0;
}

function usualRangeOf(raw: unknown): [number, number] | null {
  if (!Array.isArray(raw) || raw.length !== 2) return null;
  const [a, b] = raw;
  if (typeof a !== 'number' || typeof b !== 'number') return null;
  return a <= b ? [a, b] : [b, a];
}

/** Describes where the reading sits against the participant's own range, without judging it. */
/** The reading against the usual average (the dashed line); anywhere inside the usual range counts as near it. */
function usualSentence(value: number, [low, high]: [number, number], unit: string): string {
  const average = `${formatNumber(Math.round(((low + high) / 2) * 10) / 10)}${unit ? ` ${unit}` : ''}`;
  if (value < low) return `Below your usual average of ${average}`;
  if (value > high) return `Above your usual average of ${average}`;
  return `Near your usual average of ${average}`;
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
    gap: 4,
  },
  value: { ...textStyle(36, 40, 'bold'), fontWeight: '700' },
  small: textStyle(12, 16, 'regular'),
  chart: {
    flexDirection: 'row',
    gap: AXIS_GAP,
  },
  axis: {
    width: AXIS_WIDTH,
    height: PLOT_HEIGHT,
  },
  tick: {
    ...textStyle(11, 14, 'regular'),
    position: 'absolute',
    right: 0,
    textAlign: 'right',
  },
  plotColumn: {
    flex: 1,
    gap: 6,
  },
  plot: {
    height: PLOT_HEIGHT,
  },
  grid: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth * 2,
  },
  labels: {
    height: 12,
  },
  label: {
    ...textStyle(11, 14, 'regular'),
    position: 'absolute',
    width: LABEL_WIDTH,
    textAlign: 'center',
  },
  labelNow: { ...textStyle(11, 14, 'bold'), fontWeight: '700' },
  spark: {
    flex: 1,
    minHeight: 32,
  },
});
