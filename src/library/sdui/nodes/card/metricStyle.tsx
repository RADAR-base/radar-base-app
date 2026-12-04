import React from 'react';
import type { ComponentType } from 'react';
import type { SvgProps } from 'react-native-svg';
import StepsIcon from '../../../../theme/icons/steps.svg';
import HeartRateIcon from '../../../../theme/icons/heartrate.svg';
import MoonIcon from '../../../../theme/icons/moon.svg';
import PhoneIcon from '../../../../theme/icons/devicephone.svg';
import FireIcon from '../../../../theme/icons/fire.svg';
import ClockIcon from '../../../../theme/icons/duration.svg';
import DropletIcon from '../../../../theme/icons/droplet.svg';
import ThermometerIcon from '../../../../theme/icons/thermometer.svg';
import CalmIcon from '../../../../theme/icons/blobflower.svg';
import { DEFAULT_ACCENT, ensureContrast, getColorTokens, mix, type ThemeMode } from '../../../../theme/theme';
import type { NodeProps } from '../../types';

/** The data cards with their own icon and colour (Figma 4929:2236). `icon` in a blueprint also takes "stress". */
export type MetricKind =
  | 'steps'
  | 'heart'
  | 'sleep'
  | 'phone'
  | 'calories'
  | 'active'
  | 'hrv'
  | 'oxygen'
  | 'temperature'
  | 'stress';
const KINDS: MetricKind[] = ['steps', 'heart', 'sleep', 'phone', 'calories', 'active', 'hrv', 'oxygen', 'temperature', 'stress'];
/** Kinds in the study's accent rather than a colour of their own. */
const ACCENT_KINDS: MetricKind[] = ['sleep'];

export interface MetricStyle {
  kind: MetricKind;
  /** Bars, lines and rings. */
  ink: string;
  /** Highlighted bars and a met goal's bar. */
  deep: string;
  /** A met goal's card. */
  wash: string;
  /** The title's icon: `ink` deepened until it shows on the card. */
  glyph: string;
}

/** Light / dark pairs; sleep follows the study's accent instead. */
const INKS: Record<Exclude<MetricKind, 'sleep'>, Record<ThemeMode, { ink: string; deep: string }>> = {
  steps: { light: { ink: '#1D9E75', deep: '#0F6E50' }, dark: { ink: '#5FD1A6', deep: '#8BE3C2' } },
  heart: { light: { ink: '#D9506A', deep: '#B83A54' }, dark: { ink: '#F08AA0', deep: '#F6B0BF' } },
  phone: { light: { ink: '#5B7FD6', deep: '#3E5FB8' }, dark: { ink: '#8EA8EA', deep: '#B7C8F2' } },
  // Deep enough for bars at 3:1 on white: the design's #F9A825 is about 1.9:1.
  calories: { light: { ink: '#DB7618', deep: '#B8620F' }, dark: { ink: '#F6B25A', deep: '#F9CB8A' } },
  // The activity teal, shared with Steps.
  active: { light: { ink: '#1D9E75', deep: '#0F6E50' }, dark: { ink: '#5FD1A6', deep: '#8BE3C2' } },
  hrv: { light: { ink: '#7F77DD', deep: '#5B52C9' }, dark: { ink: '#A9A2EE', deep: '#C7C2F5' } },
  oxygen: { light: { ink: '#2E86C1', deep: '#1F6A9E' }, dark: { ink: '#7CC0EC', deep: '#A8D6F3' } },
  // A warm coral, not red: a reading, never a fever warning.
  temperature: { light: { ink: '#D4704E', deep: '#B45535' }, dark: { ink: '#F0A58A', deep: '#F5C3B0' } },
  // The low end of its blue → red scale (stressColor.tsx), so the icon and pill read as calm.
  stress: { light: { ink: '#3D8BD4', deep: '#2A6DAD' }, dark: { ink: '#6FB2EE', deep: '#9CCBF3' } },
};

const GLYPHS: Record<MetricKind, { Icon: ComponentType<SvgProps>; ratio: number }> = {
  steps: { Icon: StepsIcon, ratio: 1 },
  heart: { Icon: HeartRateIcon, ratio: 21.4 / 18 },
  sleep: { Icon: MoonIcon, ratio: 1 },
  phone: { Icon: PhoneIcon, ratio: 17 / 28 },
  calories: { Icon: FireIcon, ratio: 14 / 20 },
  active: { Icon: ClockIcon, ratio: 1 },
  hrv: { Icon: HeartRateIcon, ratio: 21.4 / 18 },
  oxygen: { Icon: DropletIcon, ratio: 16 / 20 },
  stress: { Icon: CalmIcon, ratio: 1 },
  temperature: { Icon: ThermometerIcon, ratio: 12 / 22 },
};

/** A non-text mark needs 3:1 against its card (WCAG 1.4.11). */
const GLYPH_MIN_CONTRAST = 3;

/**
 * Which kind of data a card shows: `icon` in the blueprint ("steps", "heart", "sleep", "phone", or
 * "none" to leave it plain), else read from its `metric`, or a stress, sleep or phone-use title.
 */
export function metricKindOf(node: Record<string, unknown> | undefined): MetricKind | null {
  if (!node) return null;
  if (node.icon === 'none') return null;
  if (KINDS.includes(node.icon as MetricKind)) return node.icon as MetricKind;
  const metric = typeof node.metric === 'string' ? node.metric : '';
  if (/step/i.test(metric)) return 'steps';
  if (/calor|energy/i.test(metric)) return 'calories';
  if (/exercise|active_min/i.test(metric)) return 'active';
  if (/hrv|variab/i.test(metric)) return 'hrv';
  if (/oxygen|spo2/i.test(metric)) return 'oxygen';
  if (/temperat/i.test(metric)) return 'temperature';
  if (/heart/i.test(metric)) return 'heart';
  if (/sleep/i.test(metric)) return 'sleep';
  const named = `${String(node.id ?? '')} ${String(node.title ?? '')}`;
  if (/stress|calm/i.test(metric) || /stress/i.test(named)) return 'stress';
  if (/sleep/i.test(named)) return 'sleep';
  if (/phone|screen/i.test(named)) return 'phone';
  return null;
}

export function metricStyle(node: Record<string, unknown> | undefined, context: NodeProps['context']): MetricStyle | null {
  const kind = metricKindOf(node);
  if (!kind) return null;
  const mode: ThemeMode = context.colorScheme ?? 'light';
  const tokens = getColorTokens(mode, context.theme.brandColors);
  const card = tokens.card.stats.background;
  const accent = context.theme.brandColors?.accent ?? DEFAULT_ACCENT;
  const { ink, deep } =
    ACCENT_KINDS.includes(kind)
      ? { ink: accent, deep: ensureContrast(accent, card, GLYPH_MIN_CONTRAST) }
      : INKS[kind as keyof typeof INKS][mode];
  return {
    kind,
    ink,
    deep,
    wash: mix(ink, card, mode === 'dark' ? 0.7 : 0.78),
    glyph: ensureContrast(ink, card, GLYPH_MIN_CONTRAST),
  };
}

/** The coloured icon that leads a data card's title. */
export function MetricGlyph({ style, size = 14, color }: { style: MetricStyle | null; size?: number; color?: string }) {
  if (!style) return null;
  const { Icon, ratio } = GLYPHS[style.kind];
  return <Icon width={Math.round(size * ratio)} height={size} color={color ?? style.glyph} />;
}
