import React, { useId, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GRAPHIC_MAX_FONT_SCALE } from '../../../../theme/fontScaling';
import ArrowRightIcon from '../../../../theme/icons/arrowright.svg';
import {
  cardShadow,
  getColorTokens,
  layout as layoutTokens,
  textStyle,
  withAlpha,
  type ThemeMode,
} from '../../../../theme/theme';
import { useDataRange, useRangedNode, type DataRange } from '../../dataRange';
import { RisingText } from '../../RisingText';
import type { NodeProps } from '../../types';
import { CardInfo, headerIcons } from './CardInfo';
import { CardEmpty, emptyCopy } from './CardEmpty';
import { formatDuration, xLabels } from './chartAxis';
import { openDataDetail } from './DataDetail';
import { MetricGlyph, metricStyle } from './metricStyle';
import { SmallDataCard, isSmall, smallText } from './SmallDataCard';
import { StressScaleBar, stressColor } from './stressColor';

/** The scale's four bands, low to high, each a quarter of 0–100. */
const LEVELS = ['Calm', 'Steady', 'Engaged', 'High'];
const levelOf = (v: number) => Math.min(3, Math.max(0, Math.floor(v / 25)));

const PERIOD_LINE: Record<DataRange, string> = { day: 'Right now', week: 'This week, on average', month: 'This month, on average' };
const PERIOD_SHORT: Record<DataRange, string> = { day: 'Right now', week: 'This week', month: 'This month' };

/**
 * Stress on its scale (Figma 4983:2607, small 4983:2938): the level's name as the headline, a bar from
 * calm to high with a dot where the reading sits, the period's slots coloured by level, and the calmest
 * stretch. On the app's blue → red stress scale.
 *
 * From the blueprint, per Day / Week / Month: `value` (0–100: now under Day, else the average), `values`
 * (each hour, day or week; `null` leaves it empty), `time` ("14:30", Day), `calm` (minutes of calm) and
 * `calmest` ("14:00–16:30", Day). `size: "small"` is the 1×1 version: the level, the bar and calm time.
 */
export function StressLevelCardNode(props: NodeProps) {
  return isSmall(props.node) ? <SmallStressLevelCard {...props} /> : <StressLevelCard {...props} />;
}

function useStressLevel(blueprintNode: NodeProps['node'], context: NodeProps['context']) {
  const range = useDataRange();
  const node = useRangedNode(blueprintNode);
  const mode: ThemeMode = context.colorScheme ?? 'light';
  const tokens = getColorTokens(mode, context.theme.brandColors);
  const title = typeof node.title === 'string' ? node.title : 'Stress';
  const value = typeof node.value === 'number' ? Math.max(0, Math.min(100, node.value)) : null;
  const values = Array.isArray(node.values)
    ? (node.values as unknown[]).map((v) => (typeof v === 'number' ? v : null))
    : [];
  const time = typeof node.time === 'string' && node.time ? node.time : '';
  const calm = typeof node.calm === 'number' ? node.calm : null;
  const calmest = typeof node.calmest === 'string' && node.calmest ? node.calmest : '';
  const empty = node.noData === true || value == null ? emptyCopy(node, title, range) : null;
  return { range, node, mode, tokens, title, value, values, time, calm, calmest, empty };
}

/** The calm → high bar with the reading's dot, and the four level names under it. */
function Scale({
  value,
  width,
  mode,
  text,
  ring,
  dot,
  small,
}: {
  value: number;
  width: number;
  mode: ThemeMode;
  text: string;
  ring: string;
  dot: string;
  small?: boolean;
}) {
  const id = `stressScale${useId().replace(/:/g, '')}`;
  // The small card's bar is 16, as thick as the steps goal and sleep bars beside it.
  const bar = small ? 16 : 12;
  const ringSize = small ? 22 : 20;
  const dotSize = small ? 12 : 12;
  const top = (ringSize - bar) / 2;
  const x = Math.max(0, Math.min(width - ringSize, (value / 100) * width - ringSize / 2));
  const level = levelOf(value);
  return (
    <View>
      <View style={{ height: ringSize }}>
        <View style={{ position: 'absolute', top }}>
          <StressScaleBar width={width} height={bar} mode={mode} id={id} />
        </View>
        <View
          style={[
            styles.ring,
            { left: x, width: ringSize, height: ringSize, borderRadius: ringSize / 2, backgroundColor: ring },
          ]}
        >
          <View style={{ width: dotSize, height: dotSize, borderRadius: dotSize / 2, backgroundColor: dot }} />
        </View>
      </View>
      {!small && (
        <View style={styles.levelNames}>
          {LEVELS.map((name, i) => (
            <Text
              key={name}
              maxFontSizeMultiplier={GRAPHIC_MAX_FONT_SCALE}
              style={[
                i === level ? styles.levelNow : styles.levelName,
                { color: i === level ? text : withAlpha(text, 0.7) },
              ]}
            >
              {name}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

/** The period's hours, days or weeks as blocks in their level's colour; empty ones faint. */
function Slots({ values, range, labels, width, mode, text }: {
  values: (number | null)[];
  range: DataRange;
  labels: unknown;
  width: number;
  mode: ThemeMode;
  text: string;
}) {
  const gap = 2;
  const block = (width - gap * (values.length - 1)) / values.length;
  // Day as a clock (00, 06, 12, 18, 24 under the hours' edges); otherwise each slot's own label.
  const dayTicks = range === 'day' && values.length === 24;
  const names = dayTicks ? [] : xLabels(range, values.length, labels);
  return (
    <View>
      <View style={styles.slots}>
        {values.map((v, i) => (
          <View
            key={i}
            style={[styles.slot, { width: block, backgroundColor: v == null ? withAlpha(text, 0.06) : stressColor(v, mode) }]}
          />
        ))}
      </View>
      <View style={styles.slotLabels}>
        {dayTicks
          ? [0, 6, 12, 18, 24].map((h) => (
              <Text
                key={h}
                maxFontSizeMultiplier={GRAPHIC_MAX_FONT_SCALE}
                style={[
                  styles.slotLabel,
                  { color: withAlpha(text, 0.7) },
                  h === 24 ? { right: 0 } : { left: (h / 24) * (width + gap) },
                ]}
              >
                {String(h).padStart(2, '0')}
              </Text>
            ))
          : names.map((name, i) =>
              name ? (
                <Text
                  key={i}
                  maxFontSizeMultiplier={GRAPHIC_MAX_FONT_SCALE}
                  style={[styles.slotLabel, styles.slotLabelCentred, { color: withAlpha(text, 0.7), left: i * (block + gap), width: block }]}
                >
                  {name}
                </Text>
              ) : null,
            )}
      </View>
    </View>
  );
}

function StressLevelCard({ node: blueprintNode, context }: NodeProps) {
  const s = useStressLevel(blueprintNode, context);
  const { range, node, mode, tokens, title, value, values, time, calmest, empty } = s;
  const text = tokens.text.primary;
  const muted = withAlpha(text, 0.55);
  const metric = metricStyle(blueprintNode, context);
  const info = typeof node.info === 'string' && node.info ? node.info : undefined;
  const viewPath = typeof node.viewPath === 'string' && node.viewPath ? node.viewPath : undefined;
  const { showInfo, showOpen } = headerIcons(info, viewPath, node.showOpenButton);
  const [width, setWidth] = useState(0);
  const periodLine = range === 'day' && time ? `${PERIOD_LINE.day} · ${time}` : PERIOD_LINE[range];

  return (
    <View
      style={[styles.card, { backgroundColor: tokens.card.stats.background }, cardShadow]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width - layoutTokens.cardPadding * 2)}
    >
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <MetricGlyph style={metric} />
          <Text style={[styles.small, styles.title, { color: text }]}>{title}</Text>
          {showInfo && info && <CardInfo title={title} info={info} color={muted} context={context} card={blueprintNode} />}
        </View>
        {showOpen && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Open ${title}`}
            onPress={() => openDataDetail(context, title, viewPath, blueprintNode)}
            hitSlop={8}
            style={({ pressed }) => [styles.open, { backgroundColor: tokens.card.stats.openBadge }, pressed && styles.pressed]}
          >
            <ArrowRightIcon width={13} height={12} color={tokens.card.stats.openIcon} />
          </Pressable>
        )}
      </View>

      {empty || value == null ? (
        <CardEmpty headline={empty?.headline ?? ''} message={empty?.message} color={text} />
      ) : (
        <>
          <View
            style={styles.summary}
            accessible
            accessibilityLabel={`${title}, ${periodLine}: ${LEVELS[levelOf(value)]}, ${Math.round(value)} out of 100`}
          >
            <Text style={[styles.small, { color: text }]}>{periodLine}</Text>
            <RisingText style={[styles.word, { color: text }]}>{LEVELS[levelOf(value)]}</RisingText>
          </View>
          {width > 0 && (
            <Scale value={value} width={width} mode={mode} text={text} ring={tokens.card.stats.background} dot={tokens.button.background} />
          )}
          {width > 0 && values.length > 0 && (
            <Slots values={values} range={range} labels={node.labels} width={width} mode={mode} text={text} />
          )}
          {range === 'day' && !!calmest && (
            <View style={[styles.moment, { backgroundColor: tokens.card.hint.background }]}>
              <Text style={[styles.momentTitle, { color: tokens.card.hint.text }]}>Your calmest stretch: {calmest}</Text>
              <Text style={[styles.small, { color: tokens.card.hint.text }]}>Whatever you were doing then seemed to help.</Text>
            </View>
          )}
        </>
      )}
    </View>
  );
}

function SmallStressLevelCard({ node: blueprintNode, context }: NodeProps) {
  const { range, node, mode, tokens, title, value, calm, empty } = useStressLevel(blueprintNode, context);
  const text = tokens.text.primary;
  const [width, setWidth] = useState(0);
  return (
    <SmallDataCard
      context={context}
      title={title}
      card={blueprintNode}
      viewPath={typeof node.viewPath === 'string' && node.viewPath ? node.viewPath : undefined}
      showOpenButton={node.showOpenButton}
      info={typeof node.info === 'string' && node.info ? node.info : undefined}
      accessibilityLabel={`${title}, ${PERIOD_SHORT[range]}: ${empty || value == null ? empty?.headline ?? '' : `${LEVELS[levelOf(value)]}, ${Math.round(value)} out of 100`}`}
      value={
        empty || value == null ? (
          <Text style={[smallText.small, { color: text }]}>{PERIOD_SHORT[range]}</Text>
        ) : (
          <View>
            <Text style={[smallText.small, { color: text }]}>{PERIOD_SHORT[range]}</Text>
            <RisingText style={[smallText.value, { color: text }]} numberOfLines={1}>
              {LEVELS[levelOf(value)]}
            </RisingText>
          </View>
        )
      }
    >
      {empty || value == null ? (
        <CardEmpty headline={empty?.headline ?? ''} color={text} small />
      ) : (
        <View style={styles.smallVisual} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          {width > 0 && (
            <Scale value={value} width={width} mode={mode} text={text} ring={tokens.card.stats.background} dot={tokens.button.background} small />
          )}
          {calm != null && <Text style={[smallText.small, { color: text }]}>Calm {formatDuration(calm)}</Text>}
        </View>
      )}
    </SmallDataCard>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    gap: 12,
    padding: layoutTokens.cardPadding,
    borderRadius: layoutTokens.radiusCard,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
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
  small: textStyle(12, 16, 'regular'),
  word: { ...textStyle(36, 40, 'bold'), fontWeight: '700' },
  ring: {
    position: 'absolute',
    top: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelNames: {
    flexDirection: 'row',
    marginTop: 6,
  },
  levelName: { ...textStyle(11, 15, 'regular'), flex: 1, textAlign: 'center' },
  levelNow: { ...textStyle(11, 15, 'semiBold'), fontWeight: '600', flex: 1, textAlign: 'center' },
  slots: {
    flexDirection: 'row',
    gap: 2,
  },
  slot: {
    height: 20,
    borderRadius: 3,
  },
  slotLabels: {
    height: 13,
    marginTop: 4,
  },
  slotLabel: {
    ...textStyle(10, 13, 'regular'),
    position: 'absolute',
    top: 0,
  },
  slotLabelCentred: {
    textAlign: 'center',
  },
  moment: {
    padding: 12,
    borderRadius: 12,
    gap: 2,
  },
  momentTitle: { ...textStyle(14, 19, 'semiBold'), fontWeight: '600' },
  smallVisual: {
    gap: 9,
  },
});
