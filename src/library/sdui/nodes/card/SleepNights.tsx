import React, { useState } from 'react';
import { StyleSheet, Text, View, type GestureResponderHandlers } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';
import { GRAPHIC_MAX_FONT_SCALE } from '../../../../theme/fontScaling';
import { textStyle, withAlpha } from '../../../../theme/theme';

/** Times are counted from 18:00, so a night from 23:10 to 06:40 is one unbroken span. */
const EVENING = 18 * 60;
const DAY = 24 * 60;
const TICK = 3 * 60;
const LABEL_WIDTH = 30;
/** Exported so a drag can tell which row is under the finger. */
export const NIGHT_AXIS_HEIGHT = 18;
export const NIGHT_ROW = 22;
const AXIS_HEIGHT = NIGHT_AXIS_HEIGHT;
const ROW = NIGHT_ROW;
const PILL = 12;
const PART_GAP = 2;

export interface Night {
  label: string;
  /** Minutes after 18:00. */
  bed: number;
  wake: number;
}

/** "23:10" as minutes after 18:00. */
function fromEvening(clock: unknown): number | null {
  if (typeof clock !== 'string') return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(clock.trim());
  if (!m) return null;
  return (Number(m[1]) * 60 + Number(m[2]) - EVENING + DAY) % DAY;
}

/** Minutes after 18:00 as "23:10". */
export function nightClock(minutes: number): string {
  const t = (Math.round(minutes) + EVENING) % DAY;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

/** A blueprint's `nights`: `[{ "label": "M", "bed": "23:05", "wake": "06:40" }]`, oldest first. */
export function parseNights(raw: unknown): Night[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((n): Night[] => {
    const { label, bed, wake } = (n ?? {}) as { label?: unknown; bed?: unknown; wake?: unknown };
    const b = fromEvening(bed);
    const w = fromEvening(wake);
    return b != null && w != null && w > b ? [{ label: typeof label === 'string' ? label : '', bed: b, wake: w }] : [];
  });
}

/** The nights' average bedtime and wake time. */
export function usualNight(nights: Night[]): { bed: number; wake: number } | null {
  if (nights.length === 0) return null;
  const mean = (pick: (n: Night) => number) => nights.reduce((s, n) => s + pick(n), 0) / nights.length;
  return { bed: mean((n) => n.bed), wake: mean((n) => n.wake) };
}

/**
 * A row per night across an evening-to-morning line (Figma 5025:2671), with dashed lines at the usual
 * times. A night is one pill (sky, the latest navy), or with `parts` its stages side by side in order,
 * each as wide as its share of the night: how much, not when.
 */
export function NightRows({
  nights,
  text,
  week,
  latest,
  parts,
  partColors,
  title,
  activeIndex = null,
  idleOpacity = 0.35,
  panHandlers,
}: {
  nights: Night[];
  text: string;
  /** The earlier nights' colour. */
  week: string;
  /** The latest night's. */
  latest: string;
  /** Each night's stage minutes, in `partColors`' order. */
  parts?: number[][];
  partColors?: string[];
  title: string;
  /** The night under the finger: the others fade and its label is bold. */
  activeIndex?: number | null;
  idleOpacity?: number;
  /** A drag up and down the rows, from the card that owns the headline. */
  panHandlers?: GestureResponderHandlers;
}) {
  const [width, setWidth] = useState(0);
  const usual = usualNight(nights);
  // Whole three-hour steps around the nights: 21:00 to 09:00 for most.
  const lo = Math.floor(Math.min(TICK, ...nights.map((n) => n.bed)) / TICK) * TICK;
  const hi = Math.ceil(Math.max(15 * 60, ...nights.map((n) => n.wake)) / TICK) * TICK;
  const plot = Math.max(0, width - LABEL_WIDTH);
  const x = (m: number) => LABEL_WIDTH + ((m - lo) / (hi - lo)) * plot;
  const ticks = Array.from({ length: (hi - lo) / TICK + 1 }, (_, i) => lo + i * TICK);
  const rowsHeight = ROW * nights.length;
  const height = AXIS_HEIGHT + rowsHeight;
  const lastIndex = nights.length - 1;
  // The bold label: the night being dragged over, else the latest.
  const marked = activeIndex ?? lastIndex;
  const faded = (i: number) => (activeIndex != null && i !== activeIndex ? idleOpacity : 1);

  return (
    <View
      style={{ height }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      // The rows, not a pill under the finger, take the touch, so `locationY` is down the rows.
      pointerEvents={panHandlers ? 'box-only' : 'auto'}
      {...panHandlers}
      accessible
      accessibilityLabel={`${title}: ${nights.map((n) => `${n.label} ${nightClock(n.bed)} to ${nightClock(n.wake)}`).join(', ')}`}
    >
      {width > 0 && (
        <>
          <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
            {ticks.map((t) => (
              <Rect key={t} x={x(t) - 0.5} y={AXIS_HEIGHT} width={1} height={rowsHeight} fill={withAlpha(text, 0.07)} />
            ))}
            {usual &&
              [usual.bed, usual.wake].map((m) => (
                <Line
                  key={m}
                  x1={x(m)}
                  y1={AXIS_HEIGHT}
                  x2={x(m)}
                  y2={height}
                  stroke={withAlpha(text, 0.6)}
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />
              ))}
            {nights.map((n, i) => {
              const y = AXIS_HEIGHT + i * ROW + (ROW - PILL) / 2;
              const span = Math.max(PILL, x(n.wake) - x(n.bed));
              const stages = parts?.[i] ?? null;
              const total = stages ? stages.reduce((s, m) => s + Math.max(0, m), 0) : 0;
              if (!stages || total <= 0 || !partColors) {
                return (
                  <Rect key={i} x={x(n.bed)} y={y} width={span} height={PILL} rx={PILL / 2} fill={i === lastIndex ? latest : week} opacity={faded(i)} />
                );
              }
              // Stages side by side, gaps taken from the span so the row still ends at the wake time.
              const shown = stages.map((m, s) => ({ m: Math.max(0, m), s })).filter((p) => p.m > 0);
              const room = span - PART_GAP * (shown.length - 1);
              let left = x(n.bed);
              return shown.map(({ m, s }) => {
                const w = Math.max(PILL / 2, (m / total) * room);
                const rect = (
                  <Rect key={`${i}-${s}`} x={left} y={y} width={w} height={PILL} rx={PILL / 2} fill={partColors[s] ?? week} opacity={faded(i)} />
                );
                left += w + PART_GAP;
                return rect;
              });
            })}
          </Svg>
          {ticks.map((t, i) => (
            <Text
              key={t}
              maxFontSizeMultiplier={GRAPHIC_MAX_FONT_SCALE}
              style={[styles.tick, { color: withAlpha(text, 0.6) }, i === ticks.length - 1 ? { right: 0 } : { left: x(t) - 7 }]}
            >
              {nightClock(t).slice(0, 2)}
            </Text>
          ))}
          {nights.map((n, i) => (
            <Text
              key={i}
              maxFontSizeMultiplier={GRAPHIC_MAX_FONT_SCALE}
              style={[
                i === marked ? styles.dayNow : styles.day,
                { top: AXIS_HEIGHT + i * ROW + 3, color: i === marked ? text : withAlpha(text, 0.6) },
              ]}
            >
              {n.label}
            </Text>
          ))}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tick: {
    ...textStyle(10, 13, 'regular'),
    position: 'absolute',
    top: 0,
  },
  day: {
    ...textStyle(11, 15, 'regular'),
    position: 'absolute',
    left: 0,
  },
  dayNow: {
    ...textStyle(11, 15, 'bold'),
    fontWeight: '700',
    position: 'absolute',
    left: 0,
  },
});
