import React from 'react';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { mix, type ThemeMode } from '../../../../theme/theme';

/** Stress on its 0–100 scale: low in blue, through orange, to high in red. Each at least 3:1 on its card. */
const STOPS: Record<ThemeMode, [number, string][]> = {
  light: [[0, '#3D8BD4'], [50, '#D97A2B'], [100, '#D23F3F']],
  dark: [[0, '#6FB2EE'], [50, '#F2A35E'], [100, '#F27777']],
};
const MAX = 100;

/**
 * Whether a card shows stress: its `metric` or `title` says so. `stressColors: false` keeps the card's
 * usual colours.
 */
export function isStressCard(node: Record<string, unknown> | undefined): boolean {
  if (!node || node.stressColors === false) return false;
  if (node.stressColors === true) return true;
  return [node.metric, node.title].some((v) => typeof v === 'string' && /stress/i.test(v));
}

/** The colour of a stress reading. */
export function stressColor(value: number, mode: ThemeMode): string {
  const stops = STOPS[mode];
  const v = Math.max(0, Math.min(MAX, value));
  for (let i = 1; i < stops.length; i++) {
    const [hi, hiColor] = stops[i];
    const [lo, loColor] = stops[i - 1];
    if (v <= hi) return mix(loColor, hiColor, (v - lo) / (hi - lo));
  }
  return stops[stops.length - 1][1];
}

/** The whole scale as one rounded bar, low on the left (the stress level card's, Figma 4983:2607). */
export function StressScaleBar({ width, height, mode, id }: { width: number; height: number; mode: ThemeMode; id: string }) {
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          {STOPS[mode].map(([v, color]) => (
            <Stop key={v} offset={v / MAX} stopColor={color} />
          ))}
        </LinearGradient>
      </Defs>
      <Rect width={width} height={height} rx={height / 2} fill={`url(#${id})`} />
    </Svg>
  );
}

/** The scale as an SVG gradient up the plot, so a line or bar is blue where it's low and red where it's high. */
export function StressGradient({ id, mode, yFor }: { id: string; mode: ThemeMode; yFor: (v: number) => number }) {
  return (
    <LinearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1={yFor(0)} x2="0" y2={yFor(MAX)}>
      {STOPS[mode].map(([v, color]) => (
        <Stop key={v} offset={v / MAX} stopColor={color} />
      ))}
    </LinearGradient>
  );
}
