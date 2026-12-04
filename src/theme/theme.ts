import { PixelRatio, Platform } from 'react-native';

import type { ThemeManifest } from '../library/contracts/ManifestSchema';
import { contrastRatio, mix, readableTextColor, relativeLuminance, withAlpha } from './contrast';
import { MAX_FONT_SCALE } from './fontScaling';

export {
  readableTextColor,
  contrastRatio,
  meetsContrast,
  relativeLuminance,
  withAlpha,
  mix,
  WCAG_AA_NORMAL,
  WCAG_AA_LARGE,
} from './contrast';

/**
 * Color tokens transcribed from the Figma design system's exported token sets
 * (`Dark.tokens.json` / `Light.tokens.json`, RADAR-Base Active App UI). Hex values are
 * copied directly from each token's `$value.hex`; where a token aliases another
 * (`$value: "{a.b.c}"` in the source file) the resolved color is inlined here instead of
 * re-creating Figma's alias graph.
 */
export interface ColorTokens {
  background: {
    primary: string;
    secondary: string;
    tertiary: string;
  };
  card: {
    background: string;
    engagement: {
      background2: string;
      text: string;
      checkinBadge: string;
      checkinIcon: string;
      streakBadge: string;
      streakIcon: string;
      longstreakIcon: string;
      longstreakBadge: string;
      activedaysIcon: string;
      activedaysBadge: string;
      dataIcon: string;
      dataBadge: string;
      unit: string;
    };
    stats: {
      background: string;
      openBadge: string;
      openIcon: string;
      description: string;
    };
    task: {
      background: string;
      border: string;
      text: string;
      pillBackground: string;
      badges: string;
      taskType: {
        reminderText: string;
        medication: { badge: string; icon: string };
        questionnaire: { badge: string; icon: string };
        physical: { badge: string; icon: string; badgeText: string };
        speech: { badge: string; icon: string };
      };
    };
    hint: {
      background: string;
      text: string;
    };
    /** `OnDemandCardNode` (Figma 4297:3002). The dark values are derived; Figma shows light only. */
    onDemand: {
      background: string;
      title: string;
      description: string;
      badge: string;
      arrow: string;
    };
    /** `CalendarContributionCardNode` (Figma 4309:4595). The dark values are derived. */
    contribution: {
      label: string;
      info: string;
      /** The unfilled ring, and any task or device slice not yet contributed. */
      track: string;
      /** The device (inner) ring. */
      device: string;
    };
  };
  header: {
    text: string;
    buttonBackground: string;
    buttonIcon: string;
    redBubble: string;
    buttonPressed: string;
    headerBackground: string;
  };
  navbar: {
    dropshadow: string;
    surface: { background: string; backgroundInvert: string };
    border: string;
    text: { primary: string; invert: string };
  };
  text: {
    primary: string;
    brand: string;
  };
  button: {
    text: string;
    background: string;
    icon: string;
    redBubble: string;
    pressed: string;
    noBackgroundText: string;
    disabled: string;
    success: string;
    error: string;
    loading: string;
  };
  /**
   * Text input field states — Figma "Text Input Field" (node 3120:3491). Light values are from
   * the design; dark values are derived from the dark theme's equivalents (card.hint, gray, etc.).
   */
  input: {
    fill: string;
    text: string;
    border: string;
    focusBorder: string;
    focusRing: string;
    errorBorder: string;
    disabledFill: string;
    disabledBorder: string;
    disabledText: string;
  };
  /**
   * `ToDoStatusNode`'s three end-of-day banner states (node 2923:3189). Figma shows no
   * light/dark variant for these — same hex in both `lightTheme` and `darkTheme` below.
   */
  toDoStatus: {
    allCompleted: string;
    someMissed: string;
    allMissed: string;
  };
  /**
   * `DataWheelCardNode`'s ring fill states. No light/dark variant — same hex in both
   * `lightTheme` and `darkTheme` below. `bad`/`good` reuse `button.error`/`toDoStatus.allCompleted`
   * (already identical across themes), but `neutral` needs its own fixed token: the closest
   * existing amber (`card.engagement.streakIcon`) is an icon-on-badge contrast color that
   * intentionally swaps with `streakBadge` between themes, so it isn't actually fixed.
   */
  /**
   * `StreakCardNode`'s week strip and flame badge (node 4232:4211). Fixed hues with no light/dark
   * variant, for the same reason `dataWheel` has its own: this card draws a solid amber disc with a
   * pale flame on it in *both* themes, whereas `card.engagement.streakBadge`/`streakIcon`
   * deliberately swap those two roles between themes for `StatCardNode`'s badge. Borrowing that
   * pair here would invert the disc in one mode.
   */
  streak: {
    /** The disc filled behind a completed day, and the large flame badge beside the strip. */
    disc: string;
    /** The flame drawn on that disc — reads against `disc` in both themes. */
    flame: string;
    /** Dashed ring for a day the streak was lost on. Matches the cross baked into `streakmissed.svg`. */
    missed: string;
  };
  dataWheel: {
    bad: string;
    neutral: string;
    good: string;
  };
  /**
   * `BarChartCardNode`'s weekly-bar colors (node 2250:2687). The bar and its 25% track are the
   * accent; the average marker and current-day label are fixed hues.
   */
  barChart: {
    bar: string;
    barTrack: string;
    average: string;
    averageLabel: string;
    currentDay: string;
  };
  /**
   * `LineGraphCardNode`'s plot colors (node 3049:792). The line and the gradient beneath it are
   * the accent; the drag crosshair/dot are navy. The scrub tooltip reuses `card.hint`.
   */
  graph: {
    line: string;
    area: string;
    dot: string;
    crosshair: string;
  };
}

/**
 * Primitive color palette: every unique color used by the themes below, defined once so a
 * value lives in a single place. Names encode hue + a lightness step (higher = darker). The
 * semantic tokens in `darkTheme`/`lightTheme` reference these instead of repeating literals.
 */
const palette = {
  white:      '#FFFFFF',
  gray50:     '#F6F5F8',
  whitea15:   'rgba(255, 255, 255, 0.15)',
  gray100:    '#E5E5EA',
  gray600:    '#6C6C6C',
  gray700a20: 'rgba(74, 74, 74, 0.2)',
  // Dark-mode surfaces, a step lighter than Figma's #111111 page / #1E1E1E cards / #2E2E30 chips.
  gray775:    '#38383A',
  gray550:    '#8E8E93',
  gray800:    '#2E2E30',
  gray875:    '#262628',
  gray900:    '#1E1E1E',
  gray900_2:  '#1C1C1E',
  gray900a50: 'rgba(30, 30, 31, 0.5)',
  gray925:    '#19191B',
  gray950:    '#111111',
  black:      '#000000',
  red100:     '#F9C0BB',
  red400:     '#E84855',
  red550:     '#C0312D',
  orange450:  '#F9A825',
  orange50:   '#FEF3E2',
  amber50:    '#FFF8DD',
  amber500:   '#FFD700',
  lime450:    '#9CB167',
  green400:   '#6CCF8E',
  green50:    '#E8F2EC',
  green500:   '#34C759',
  green600:   '#4A7C59',
  green750:   '#2D5C3F',
  green850:   '#1A2E1A',
  teal150:    '#C8F0E2',
  teal50:     '#EEF8F4',
  teal650:    '#1D9E75',
  teal900:    '#04342C',
  cyan300:    '#7EC8E8',
  cyan300a25: 'rgba(126, 200, 232, 0.25)',
  slate200:   '#C5D1DC',
  slate350:   '#8FA6B8',
  slate50:    '#E8EDF2',
  slate800:   '#252E3A',
  navy700:    '#3F6F96',
  navy700a30: 'rgba(63, 111, 150, 0.3)',
  navy700a80: 'rgba(63, 111, 150, 0.8)',
  navy750:    '#1D3557',
  navy750_2:  '#0E5474',
  navy750a30: 'rgba(29, 53, 87, 0.3)',
  navy750a80: 'rgba(29, 53, 87, 0.8)',
  navy800:    '#1B2E4B',
  navy825:    '#152C45',
  navy850:    '#0E1E33',
  navy850_2:  '#1A2530',
  navy900_2:  '#051E2E',
  blue450:    '#378ADD',
  blue550:    '#2196C4',
  blue600:    '#4A708A',
  blue650:    '#3C357C',
  blue650_2:  '#1778A0',
  sky100:     '#E1DBF5',
  sky100_2:   '#E4EAF2',
  sky150:     '#B5DFF2',
  sky150_2:   '#B5D4F4',
  sky250:     '#A8C4E0',
  sky300:     '#7EB8F0',
  sky450:     '#52ADD1',
  sky50:      '#E3F4FA',
  sky50_2:    '#E6F1FB',
  pink200:    '#ECB1D5',
  pink50:     '#F8E5F0',
  pink650:    '#89346D',
  pink750:    '#571E44',
  purple400:  '#7F77DD',
} as const;

export const darkTheme: ColorTokens = {
  background: {
    primary: palette.gray925,
    secondary: palette.navy825,
    tertiary: palette.pink200,
  },
  card: {
    background: palette.gray875,
    engagement: {
      background2: palette.gray875,
      text: palette.white,
      checkinBadge: palette.teal650,
      checkinIcon: palette.teal150,
      streakBadge: palette.orange450,
      streakIcon: palette.orange50,
      longstreakIcon: palette.amber50,
      longstreakBadge: palette.amber500,
      activedaysIcon: palette.sky100,
      activedaysBadge: palette.blue650,
      dataIcon: palette.red100,
      dataBadge: palette.red400,
      unit: palette.gray550,
    },
    stats: {
      background: palette.gray875,
      openBadge: palette.gray775,
      openIcon: palette.white,
      description: palette.slate200,
    },
    task: {
      background: palette.gray875,
      border: palette.blue550,
      text: palette.sky50,
      pillBackground: palette.white,
      badges: palette.blue550,
      taskType: {
        reminderText: palette.gray900_2,
        medication: { badge: palette.navy850_2, icon: palette.sky300 },
        questionnaire: { badge: palette.slate800, icon: palette.sky250 },
        physical: { badge: palette.green850, icon: palette.green400, badgeText: palette.teal900 },
        speech: { badge: palette.navy850, icon: palette.slate350 },
      },
    },
    hint: {
      background: palette.navy900_2,
      text: palette.sky150,
    },
    onDemand: {
      background: palette.navy750_2,
      title: palette.white,
      description: palette.sky150,
      badge: palette.navy900_2,
      arrow: palette.sky150,
    },
    contribution: {
      label: palette.slate200,
      info: palette.sky150,
      track: palette.whitea15,
      device: palette.sky300,
    },
  },
  header: {
    text: palette.white,
    buttonBackground: palette.navy700,
    buttonIcon: palette.white,
    redBubble: palette.red550,
    buttonPressed: palette.navy750,
    headerBackground: palette.navy825,
  },
  navbar: {
    dropshadow: palette.gray900a50,
    // Selected tab: a pill in the page background color (the dark bg) so it reads as a "cutout" that
    // matches the dark theme — not a stark white pill. The glyph stays white so the active tab is
    // still legible against the near-black bar.
    surface: { background: palette.navy825, backgroundInvert: palette.gray950 },
    border: palette.navy825,
    text: { primary: palette.white, invert: palette.white },
  },
  text: {
    primary: palette.white,
    brand: palette.pink750,
  },
  button: {
    text: palette.white,
    background: palette.navy700,
    icon: palette.white,
    redBubble: palette.red550,
    pressed: palette.navy750,
    noBackgroundText: palette.white,
    disabled: palette.navy700a30,
    success: palette.green500,
    error: palette.red550,
    loading: palette.navy700a80,
  },
  input: {
    fill: palette.navy900_2, //      dark tinted field (matches dark card.hint.background)
    text: palette.sky150, //         readable light text (matches dark card.hint.text)
    border: palette.navy700, //      resting brand-navy border
    focusBorder: palette.blue550, // brighter focus accent
    focusRing: palette.cyan300, //   light focus halo
    errorBorder: palette.red400, //  error red (same in both themes)
    disabledFill: palette.gray900, //   muted dark field
    disabledBorder: palette.gray800,
    disabledText: palette.slate350,
  },
  toDoStatus: {
    allCompleted: palette.lime450,
    someMissed: palette.blue600,
    allMissed: palette.sky450,
  },
  streak: {
    disc: palette.orange450,
    flame: palette.orange50,
    missed: palette.red400,
  },
  dataWheel: {
    bad: palette.red550,
    neutral: palette.orange450,
    good: palette.lime450,
  },
  barChart: {
    bar: palette.cyan300,
    barTrack: palette.cyan300a25,
    average: palette.blue650_2,
    averageLabel: palette.white,
    currentDay: palette.lime450,
  },
  graph: {
    line: palette.cyan300,
    area: palette.cyan300,
    dot: palette.navy750,
    crosshair: palette.navy750,
  },
};

export const lightTheme: ColorTokens = {
  background: {
    primary: palette.teal50,
    secondary: palette.navy750,
    tertiary: palette.pink50,
  },
  card: {
    background: palette.white,
    engagement: {
      background2: palette.white,
      text: palette.gray950,
      checkinBadge: palette.teal150,
      checkinIcon: palette.teal650,
      streakBadge: palette.orange50,
      streakIcon: palette.orange450,
      longstreakIcon: palette.amber500,
      longstreakBadge: palette.amber50,
      activedaysIcon: palette.blue650,
      activedaysBadge: palette.sky100,
      dataIcon: palette.red400,
      dataBadge: palette.red100,
      // Fixed in both modes — iOS's own secondary grey, legible on either card.
      unit: palette.gray550,
    },
    stats: {
      background: palette.white,
      openBadge: palette.gray100,
      openIcon: palette.gray950,
      description: palette.gray800,
    },
    task: {
      background: palette.white,
      border: palette.sky150_2,
      text: palette.white,
      pillBackground: palette.sky50_2,
      badges: palette.sky450,
      taskType: {
        reminderText: palette.white,
        medication: { badge: palette.sky50_2, icon: palette.blue450 },
        questionnaire: { badge: palette.sky100_2, icon: palette.navy800 },
        physical: { badge: palette.green50, icon: palette.green600, badgeText: palette.green750 },
        speech: { badge: palette.slate50, icon: palette.blue600 },
      },
    },
    hint: {
      background: palette.sky50,
      text: palette.navy750_2,
    },
    onDemand: {
      background: palette.sky150_2,
      // Navy, not white: white on this light blue was 1.5:1 and unreadable in testing (26 Nov).
      title: palette.navy750,
      description: palette.navy750_2,
      badge: palette.white,
      arrow: palette.gray950,
    },
    contribution: {
      label: palette.gray600,
      info: palette.navy750_2,
      track: palette.gray700a20,
      device: palette.navy750,
    },
  },
  header: {
    text: palette.slate200,
    buttonBackground: palette.white,
    buttonIcon: palette.navy750,
    redBubble: palette.red550,
    buttonPressed: palette.slate350,
    headerBackground: palette.navy750,
  },
  navbar: {
    dropshadow: palette.navy750a30,
    surface: { background: palette.navy750, backgroundInvert: palette.white },
    border: palette.navy750,
    text: { primary: palette.white, invert: palette.navy750 },
  },
  text: {
    primary: palette.black,
    brand: palette.pink650,
  },
  button: {
    text: palette.gray800,
    background: palette.navy750,
    icon: palette.white,
    redBubble: palette.red550,
    pressed: palette.navy850,
    noBackgroundText: palette.navy750,
    disabled: palette.navy750a30,
    success: palette.green500,
    error: palette.red550,
    loading: palette.navy750a80,
  },
  input: {
    fill: palette.sky50,
    text: palette.navy750_2,
    border: palette.navy750,
    focusBorder: palette.blue550,
    focusRing: palette.cyan300,
    errorBorder: palette.red400,
    disabledFill: palette.slate50,
    disabledBorder: palette.slate350,
    disabledText: palette.slate350,
  },
  toDoStatus: {
    allCompleted: palette.lime450,
    someMissed: palette.blue600,
    allMissed: palette.sky450,
  },
  streak: {
    disc: palette.orange450,
    flame: palette.orange50,
    missed: palette.red400,
  },
  dataWheel: {
    bad: palette.red550,
    neutral: palette.orange450,
    good: palette.lime450,
  },
  barChart: {
    bar: palette.cyan300,
    barTrack: palette.cyan300a25,
    average: palette.blue650_2,
    averageLabel: palette.white,
    currentDay: palette.lime450,
  },
  graph: {
    line: palette.cyan300,
    area: palette.cyan300,
    dot: palette.navy750,
    crosshair: palette.navy750,
  },
};

export type ThemeMode = 'light' | 'dark';

/**
 * Brand colors an app can set (e.g. from the manifest) to override the theme. Each one replaces
 * a single palette entry, so it cascades to every token that references that entry. Any omitted
 * color falls back to the design-system default.
 */
export interface ThemeColorOverrides {
  /** 60/30/10 brand trio. `brand` (30%) is the dominant color — navy panels, header, buttons;
   *  it repaints the `navy750` (light) / `navy825` (dark) slot. `accent` (10%) is the pop —
   *  highlights, active states, charts — repainting the `cyan300` slot. `background` (60%) is the
   *  page background, applied directly by the shell (not a palette swap). */
  brand?: string;
  accent?: string;
  background?: string;
  /** The card surface. White (dark grey in dark mode) when unset; in dark mode a set colour is darkened
   *  as `background` is. Kept apart from `accent` so a bold accent doesn't tint every card. */
  card?: string;
  /** @deprecated legacy alias for `brand`. */
  primary?: string;
  /** @deprecated the lighter navy slot (`blue600`/`navy750`); not part of the brand trio. */
  secondary?: string;
  /** @deprecated legacy alias for `accent`. */
  tertiary?: string;
}

/**
 * The palette entries a brand override repaints, per mode. `brand` (primary) covers *both* navies —
 * the deep chrome navy (header, navbar; `navy825` in dark) and the `navy750` navy (buttons, accents) — so a single
 * brand color drives the whole 30% navy presence, not just the buttons.
 *
 * Dark mode also repaints `navy700`, which is that mode's `button.background`. Without it a brand
 * override moved the header (`navy825`) but left every primary button on a fixed mid navy, so the two
 * visibly disagreed — the questionnaire's brand read lighter than the header above it.
 */
type BrandSlot = 'primary' | 'secondary' | 'tertiary';
const BRAND_SLOTS: Record<ThemeMode, Record<BrandSlot, (keyof typeof palette)[]>> = {
  light: { primary: ['navy750'], secondary: ['blue600'], tertiary: ['cyan300'] },
  dark: { primary: ['navy825', 'navy700'], secondary: ['navy750'], tertiary: ['cyan300'] },
};

/**
 * Translucent palette entries derived from a brand slot — disabled/loading button fills, the navbar
 * shadow, the progress-bar track.
 *
 * They can't go in `BRAND_SLOTS`: that swaps a palette value for the override *verbatim*, which would
 * turn `rgba(44, 79, 107, 0.3)` into an opaque brand fill and make disabled buttons look enabled.
 * Listing the alpha here instead re-applies it to the new color.
 */
const BRAND_ALPHA_SLOTS: Record<
  ThemeMode,
  { entry: keyof typeof palette; slot: BrandSlot; alpha: number }[]
> = {
  light: [
    { entry: 'navy750a30', slot: 'primary', alpha: 0.3 },
    { entry: 'navy750a80', slot: 'primary', alpha: 0.8 },
    { entry: 'cyan300a25', slot: 'tertiary', alpha: 0.25 },
  ],
  dark: [
    { entry: 'navy700a30', slot: 'primary', alpha: 0.3 },
    { entry: 'navy700a80', slot: 'primary', alpha: 0.8 },
    { entry: 'cyan300a25', slot: 'tertiary', alpha: 0.25 },
  ],
};

/** Deep-clone `value`, replacing any leaf string found in `swaps` with its mapped color. */
function deepReplace<T>(value: T, swaps: Record<string, string>): T {
  if (typeof value === 'string') return (swaps[value] ?? value) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = deepReplace(v, swaps);
    return out as T;
  }
  return value;
}

/**
 * Auto-correct the foreground tokens that sit on config-repaintable backgrounds so they stay readable
 * (WCAG AA) when `brand`/`accent` repaint those backgrounds. Each foreground keeps its designer color
 * when it already passes, and flips to a readable light/dark otherwise. Returns the same object when
 * nothing changed, so token identity (and memoization) is preserved for the untouched common case.
 */
function withReadableText(t: ColorTokens): ColorTokens {
  const headerText = readableTextColor(t.header.headerBackground, { preferred: t.header.text });
  const headerIcon = readableTextColor(t.header.buttonBackground, { preferred: t.header.buttonIcon });
  const navPrimary = readableTextColor(t.navbar.surface.background, { preferred: t.navbar.text.primary });
  const navInvert = readableTextColor(t.navbar.surface.backgroundInvert, { preferred: t.navbar.text.invert });

  if (
    headerText === t.header.text &&
    headerIcon === t.header.buttonIcon &&
    navPrimary === t.navbar.text.primary &&
    navInvert === t.navbar.text.invert
  ) {
    return t;
  }

  return {
    ...t,
    header: { ...t.header, text: headerText, buttonIcon: headerIcon },
    navbar: { ...t.navbar, text: { primary: navPrimary, invert: navInvert } },
  };
}

/** Minimum contrast for chart marks against their card (WCAG 1.4.11, non-text). */
const CHART_MIN_CONTRAST = 3;

/** How far a card must stand off the page; white cards on the default page were 1.08:1 and blended in (testing, 26 Nov). */
const PAGE_CARD_MIN_CONTRAST = 1.15;

/** The light page, deepened toward `toward` (the brand) just until a card stands off it. */
function separateFromCard(page: string, card: string, toward: string): string {
  let out = page;
  for (let t = 0.02; contrastRatio(out, card) < PAGE_CARD_MIN_CONTRAST && t <= 0.3; t += 0.02) {
    out = mix(page, toward, t);
  }
  return out;
}

function withPageSeparation(t: ColorTokens, mode: ThemeMode): ColorTokens {
  if (mode === 'dark') return t;
  const primary = separateFromCard(t.background.primary, t.card.stats.background, t.navbar.surface.background);
  return primary === t.background.primary ? t : { ...t, background: { ...t.background, primary } };
}

/** Darken `color` toward black until it reaches `ratio` against `background`. */
export function ensureContrast(color: string, background: string, ratio: number): string {
  let out = color;
  for (let t = 0.05; contrastRatio(out, background) < ratio && t <= 1; t += 0.05) {
    out = mix(color, '#000000', t);
  }
  return out;
}

/** A light accent (the default sky) is too faint for bars and lines on a light card, so deepen just those. */
function withChartContrast(t: ColorTokens): ColorTokens {
  const surface = t.card.stats.background;
  const bar = ensureContrast(t.barChart.bar, surface, CHART_MIN_CONTRAST);
  const line = ensureContrast(t.graph.line, surface, CHART_MIN_CONTRAST);
  if (bar === t.barChart.bar && line === t.graph.line) return t;
  return { ...t, barChart: { ...t.barChart, bar }, graph: { ...t.graph, line } };
}

/** How far a study's `card` colour is mixed toward black for dark-mode cards: a step lighter than the
 *  dark page (`DARK_BG_DARKEN`), so cards still lift off it. */
const DARK_CARD_DARKEN = 0.82;

/** Relative luminance (0–1) above which a `brand` color is too light to paint dark-mode chrome as-is.
 *  A brand brighter than this is darkened (not dropped) so dark mode stays brand-derived. */
const DARK_BRAND_MAX_LUMINANCE = 0.35;
/** How far a too-light brand is mixed toward black for dark-mode chrome — keeps the hue, drops the
 *  lightness (e.g. peach → warm espresso near-black). 1 = pure black; tune for more/less warmth. */
const DARK_BRAND_DARKEN = 0.5;
/** How far the brand `background` is mixed toward black for the dark-mode page — a near-black that
 *  keeps the brand's hue instead of a neutral default. */
const DARK_BG_DARKEN = 0.9;

/**
 * A study's `card` colour on the three card fills (`card.background`, `card.task.background`,
 * `card.stats.background`). Darkened for dark mode, and nudged toward white or black until the theme's
 * text colour reads on it at AA, since card content is drawn in that text colour.
 */
function withCardColor(t: ColorTokens, mode: ThemeMode, card: string): ColorTokens {
  const target = mode === 'dark' ? '#000000' : '#FFFFFF';
  let surface = mode === 'dark' ? mix(card, '#000000', DARK_CARD_DARKEN) : card;
  for (let step = 0.1; contrastRatio(t.text.primary, surface) < 4.5 && step <= 1; step += 0.1) {
    surface = mix(surface, target, step);
  }
  return {
    ...t,
    card: {
      ...t.card,
      background: surface,
      task: { ...t.card.task, background: surface },
      stats: { ...t.card.stats, background: surface },
    },
  };
}

export function getColorTokens(mode: ThemeMode, overrides?: ThemeColorOverrides): ColorTokens {
  const base = mode === 'dark' ? darkTheme : lightTheme;
  if (!overrides) return withPageSeparation(withChartContrast(withReadableText(base)), mode);

  // `brand`/`accent` are the intent-named aliases for the `primary`/`tertiary` palette slots;
  // `background` isn't a palette swap (the shell applies it as the page background).
  const resolved: Record<BrandSlot, string | undefined> = {
    primary: overrides.brand ?? overrides.primary,
    secondary: overrides.secondary,
    tertiary: overrides.accent ?? overrides.tertiary,
  };
  // Dark mode: a brand too light to serve as dark chrome (e.g. a pastel/peach) would repaint the
  // near-black header/navbar surfaces light — a light-mode panel bleeding into dark mode. Instead of
  // dropping it (which would revert to the neutral navy default), darken it to a near-black that keeps
  // the brand hue, so dark mode stays derived from the brand (peach → warm espresso, not cold navy).
  if (mode === 'dark' && resolved.primary && relativeLuminance(resolved.primary) > DARK_BRAND_MAX_LUMINANCE) {
    resolved.primary = mix(resolved.primary, '#000000', DARK_BRAND_DARKEN);
  }
  // Map each overridden color's *default* palette value -> the new color, then swap every token that
  // used it. Palette values are unique, so this only repaints the intended color.
  const slots = BRAND_SLOTS[mode];
  const swaps: Record<string, string> = {};
  for (const slot of ['primary', 'secondary', 'tertiary'] as const) {
    const next = resolved[slot];
    if (next) for (const entry of slots[slot]) swaps[palette[entry]] = next;
  }
  // Translucent variants of the same slots, re-applied at their own alpha — see `BRAND_ALPHA_SLOTS`.
  for (const { entry, slot, alpha } of BRAND_ALPHA_SLOTS[mode]) {
    const next = resolved[slot];
    if (next) swaps[palette[entry]] = withAlpha(next, alpha);
  }
  const themed = Object.keys(swaps).length ? deepReplace(base, swaps) : base;
  const readable = withReadableText(themed);
  // Cards are their own colour now, not a wash of the accent: white / dark grey unless `card` is set.
  return withPageSeparation(
    withChartContrast(overrides.card ? withCardColor(readable, mode, overrides.card) : readable),
    mode,
  );
}

/**
 * The page background (the 60% brand color). In light mode it's the `brandColors.background` override
 * directly; in dark mode that same brand background is darkened to a near-black that keeps its hue, so
 * dark mode is derived from the brand (a warm dark for a peach brand) rather than a neutral default.
 * Falls back to the design-system default for the mode.
 */
export function resolveBackground(
  theme?: { brandColors?: { background?: string } },
  mode: ThemeMode = 'light',
): string {
  const brandBg = theme?.brandColors?.background;
  const base = getColorTokens(mode).background.primary;
  if (mode === 'dark') {
    return brandBg ? mix(brandBg, '#000000', DARK_BG_DARKEN) : base;
  }
  if (!brandBg) return base;
  // A study's own page gets the same edge against its cards as the default does.
  const tokens = getColorTokens('light', theme?.brandColors);
  return separateFromCard(brandBg, tokens.card.stats.background, tokens.navbar.surface.background);
}

/**
 * The single canonical drop shadow — a 2pt drop with a 6pt blur, near-black.
 * Spread into any surface's style (`{ ...cardShadow }`) so every card matches.
 *
 * Split per platform because the two renderers differ:
 *  - iOS reads the `shadow*` props exactly.
 *  - Android (New Architecture) renders CSS `boxShadow`, whose blur is harder, so it takes slightly
 *    more opacity to land at a comparable softness.
 *
 * `elevation: 0` on both so no Material shadow stacks on top; only one shadow source per platform.
 */
export const cardShadow =
  Platform.OS === 'android'
    ? ({
        boxShadow: '0px 2px 6px rgba(30, 28, 36, 0.12)',
        elevation: 0,
      } as const)
    : ({
        shadowColor: '#1E1C24',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 6,
        elevation: 0,
      } as const);

/** How far `cardShadow` reaches past its element. Clipping parents reserve this much room. */
export const cardShadowBleed = 8;

/** The welcome gradient's default accent. `background.tertiary` is too close to the mint page colour to read. */
export const welcomeMeshTertiary = palette.pink200;

/** The one red that is never brand-tinted. Refusals, recording, a broken streak. */
export const alertRed = palette.red400;

/**
 * Task-status styling shared by the task cards (`TaskCardNode`, `CalendarTaskCard`) and the calendar
 * day-timeline markers (`CalendarTaskView`). Fixed brand colors (not brand-overridable, like
 * `toDoStatus`) that flip light/dark: light mode is a pale `card` with dark-shade `label`/`name`, dark
 * mode a dark `card` with light-shade text. The badge `circle` and `pillText` are constant across
 * modes (they sit on a light chip / white pill respectively). The rail dots reuse each state's
 * `circle`. Transcribed from Figma calendar cards 3753:5144 / 5158 / 5172.
 */
export const taskStatusColors = {
  /** "New Task!" pill background (green/200). */
  newBadge: '#9CB167',
  done: {
    circle: '#E3FAE4', // light-green chip
    icon: '#9CB167', // green/200 — the badge glyph (swaps with `circle` in dark mode)
    pillText: '#639922', // green/400 on the white pill
    light: { card: '#C0DD97', label: '#639922', name: '#27500A' }, // green 100 / 400 / 800
    dark: { card: '#26351E', label: '#9CB167', name: '#C0DD97' }, //  deep green / 200 / 100
  },
  missed: {
    circle: '#E3F4FA', // sky/50 chip
    icon: '#1778A0', // sky/600 — the badge glyph (swaps with `circle` in dark mode)
    pillText: '#2196C4', // sky/500 on the white pill
    light: { card: '#7EC8E8', label: '#1778A0', name: '#0E5474' }, // sky 200 / 600 / 800
    dark: { card: '#123141', label: '#7EC8E8', name: '#B5DFF2' }, //  deep sky / 200 / 100
  },
  notReady: {
    circle: '#F6F5F8', // neutral/400 chip
    icon: '#A8A9B2', // neutral/600 — the badge glyph (swaps with `circle` in dark mode)
    pillText: '#79787F', // neutral/800 on the white pill
    light: { card: '#CACBD4', label: '#79787F', name: '#28313B' }, // neutral 500 / 800 / slate
    dark: { card: '#2B2D31', label: '#CACBD4', name: '#E5E5EA' }, //  dark grey / 500 / light
  },
} as const;

/**
 * Per-type colors for the notification cards (`NotificationListNode`), from Figma `NotificationType`
 * (node 3548:10398).
 *
 * Fixed brand colors rather than mode-dependent tokens, and not brand-overridable — the same choice
 * `taskStatusColors` above makes, and for the same reason: these say what *kind* of notification this
 * is, so a study repainting its accent must not repaint a warning into an info. Each type states one
 * color; the badge behind the glyph is that color at a low opacity, derived at the render site so a
 * single value drives both and the tint adapts to a light or dark card for free.
 */
export const notificationColors = {
  default: '#1D3557', //  navy
  warning: '#C0312D', //  red
  expired: '#854F0B', //  amber
  info: '#0F6E56', //     green
} as const;

/**
 * Geometry + fixed colors for the calendar day-timeline rail (`CalendarTaskView`). `grey` is the
 * not-ready line/ring (reads in both themes); the "reached" color is the theme navy in light mode and
 * `calendarChrome` below in dark mode, so the rail matches the day selector above it.
 */
export const calendarRail = {
  nodeSize: 30,
  lineWidth: 6,
  grey: '#A8A9B2', // neutral/600
} as const;

/**
 * The navy shared by the calendar's day selector and its timeline rail.
 *
 * This is simply `header.headerBackground` — the same token the page header and navbar use — so the
 * calendar's chrome is the app's chrome rather than a colour of its own. It follows a manifest brand
 * (carrying the dark-mode guard that darkens a too-light brand) and, with no brand, resolves to
 * `navy750` in light and `navy825` in dark.
 *
 * It deliberately isn't lightened for dark mode. Lifting it made the selector read as a different,
 * bluer navy than the header above it; the navbar sits at this same value on the same page and reads
 * fine, so matching matters more here than standing out.
 */
export function calendarChrome(headerBackground: string): string {
  return headerBackground;
}

/** The accent when the manifest sets none: sky (cyan/300), the inputs' selected-state blue. */
export const DEFAULT_ACCENT = palette.cyan300;

/**
 * Sleep stage colours (Figma "Sleep (Day) – chart options", D2), one per stage in every sleep chart.
 * Deep follows the study's brand; in dark mode it lightens so it shows on the dark card.
 */
export function sleepStageColors(
  mode: ThemeMode,
  brand?: string,
): Record<'deep' | 'light' | 'rem' | 'awake', string> {
  return {
    deep: mode === 'dark' ? palette.navy700 : (brand ?? palette.navy750),
    light: palette.cyan300,
    rem: palette.purple400,
    awake: palette.slate350,
  };
}

/** Accent the calendar falls back to when the manifest sets none. */
export const CALENDAR_DEFAULT_ACCENT = DEFAULT_ACCENT;

/**
 * The timeline rail's "reached" colour — the accent blended half-and-half over the calendar chrome.
 *
 * This is the same mix as the selected day in the date picker, deliberately: the rail then reads as
 * part of that control rather than a separate line, and it lands a step lighter than the chrome, which
 * a 6px line and small rings need in order to be visible at all on a dark page.
 */
export function calendarRailColor(headerBackground: string, accent: string): string {
  return mix(calendarChrome(headerBackground), accent, 0.5);
}


/**
 * Design-system-wide layout primitives — Figma's standard 9px spacing unit, -0.5
 * tracking, and the small set of font sizes / corner radii reused verbatim across
 * headers, navbar, cards, and section chrome (`CardSectionNode`, `StatCardNode`,
 * `HeaderNode`/`HeaderBarNode`/`HeaderTextNode`, `NavbarNode`/`NavbarItemNode`,
 * `SDUIShell`). None of these vary by light/dark mode. Single source of truth so the
 * same magic numbers aren't repeated (and don't drift) across every component that
 * happens to need a 9px gap or a pill-shaped badge.
 */
/**
 * A corner radius grown with the reader's text size (capped as text is), for a surface that grows with
 * its text. Read at module load, like the card heights: a text-size change lands on the next launch.
 */
export function scaledRadius(radius: number): number {
  return Math.round(radius * Math.min(PixelRatio.getFontScale(), MAX_FONT_SCALE));
}

/** A small card's fixed chrome: padding top and bottom, plus the gap between title and value. */
const CARD_SMALL_CHROME = 16 * 2 + 9;
/** The text it has to fit — a 12/16 title and a 36 value — both of which scale with the text size. */
const CARD_SMALL_TEXT = 16 + 36;

export const layout = {
  /**
   * Figma's tracking value (SF Pro on iOS). Android uses Inter, which renders a touch wider, so it
   * gets a lighter negative (-0.25) than iOS's -0.5 — enough to tighten toward the iOS look without
   * the squished feel a full -0.5 gives Inter. Tune the Android value here if it needs more/less.
   */
  letterSpacing: Platform.select({ android: -0.25, default: -0.5 }) as number,
  /** The 9px gap Figma uses between rows/items — headers, navbar, card grids, sections. */
  gap: 9,
  /**
   * The two card heights the grid is built on, as a relationship rather than two numbers.
   *
   * A large card is exactly two small ones plus the gap between them, so a column holding two smalls
   * ends level with a column holding one large.
   *
   * Both track the reader's text size. A small card's content fills its height exactly — 16 padding
   * twice, a 16 title, the 9 below it and a 36 value — so it grows the moment text scales, while a
   * large card has ~19pt of slack and would sit on a fixed floor until the scale reached about 1.2.
   * That asymmetry is what pulled the two columns apart; scaling the floors together holds the rule
   * at any text size.
   *
   * Applied as `minHeight`, never `height`, so a card that still needs more room grows rather than
   * clipping. Read once at module load, like the rest of this file: a text-size change mid-session
   * lands on the next launch.
   */
  get cardHeightSmall(): number {
    const textScale = Math.min(PixelRatio.getFontScale(), MAX_FONT_SCALE);
    return CARD_SMALL_CHROME + CARD_SMALL_TEXT * textScale;
  },
  get cardHeightLarge(): number {
    return this.cardHeightSmall * 2 + this.gap;
  },
  /** Caption-sized text (badges, pills, "Keep it up!"/"See All", last-synced label). */
  captionFontSize: 12,
  /** Section/heading-sized text ("My Activity", "My Tasks", back-navigation titles). */
  headingFontSize: 16,
  /**
   * Descender-safe line height for `headingFontSize` text. With Android's `includeFontPadding` off
   * (the global default), a `lineHeight` equal to `fontSize` clips descenders — the 'y' in
   * "My Activity"/"My Tasks" — so headings use this slightly taller line box on both platforms.
   */
  headingLineHeight: 20,
  /**
   * Corner radius for pill-shaped chips, badges, and buttons: fully round at any height, so a button
   * made taller by larger text stays a pill (a radius is capped at half the shorter side).
   */
  radiusPill: 999,
  /** The page's own horizontal inset — what a full-bleed row has to widen back out over. */
  pageGutter: 15,
  /**
   * Corner radius for card surfaces — every card in the app shares it. Grows with the text size, as
   * the cards do, so a card made larger by bigger text keeps its proportions (see `scaledRadius`).
   */
  get radiusCard(): number {
    return scaledRadius(24);
  },
  /** Corner radius for non-card elements at a card's scale: a navbar tab, a chart bar, a tooltip. */
  get radiusControl(): number {
    return scaledRadius(12);
  },
  /** Corner radius for a full screen / page (the app frame + sliding overlays), so pages read as
   *  rounded cards — including as they slide over one another. Tune to match the device screen. */
  radiusScreen: 40,
  /** Standard padding inside a card surface. */
  cardPadding: 16,
  /** Standard padding inside a pill-shaped chip/badge. */
  pillPaddingHorizontal: 9,
  pillPaddingVertical: 4,
  /**
   * Vertical space between top-level sections on a screen (`ViewNode`'s content list).
   * Distinct from the standard 9px `gap`, which is for spacing *within* a section — its
   * title-to-content, and the gap between the items inside it (cards, list rows, etc).
   */
  sectionGap: 16,
};

/**
 * Typeface — Inter (an open, SF-Pro-like font) loaded by the host app via `@expo-google-fonts/inter`,
 * so Android matches the iOS/Figma design instead of falling back to Roboto. React Native can't
 * derive weights from one custom family, so each weight is its own family; components pick the family
 * for their `fontWeight` (keep `fontWeight` set too — it's the fallback when a platform uses its
 * system font).
 *
 * Currently Inter on BOTH platforms. To use Inter on Android only (keep native SF Pro on iOS),
 * set `INTER_ANDROID_ONLY = true` — the iOS values then become `undefined` (system font).
 */
const INTER_ANDROID_ONLY = true;
const inter = (name: string): string | undefined =>
  INTER_ANDROID_ONLY && Platform.OS === 'ios' ? undefined : name;

export const fontFamily = {
  light: inter('Inter_300Light'),
  regular: inter('Inter_400Regular'),
  medium: inter('Inter_500Medium'),
  semiBold: inter('Inter_600SemiBold'),
  bold: inter('Inter_700Bold'),
} as const;

/**
 * Per-weight letter tracking, paired with `fontFamily` (a text style uses `tracking[weight]` matching
 * its `fontFamily[weight]`). iOS (system SF Pro) keeps a flat value across weights. On Android the
 * heavier Inter weights read tighter, so they get a small extra nudge to match the lighter ones so
 * tracking looks even across weights. Tune the Android nudges below if a weight still looks off.
 */
const BASE_TRACKING = Platform.select({ android: -0.25, default: -0.5 }) as number;
const androidNudge = (d: number) => (Platform.OS === 'android' ? d : 0);
export const tracking = {
  light: BASE_TRACKING,
  regular: BASE_TRACKING,
  medium: BASE_TRACKING + androidNudge(0.05),
  semiBold: BASE_TRACKING + androidNudge(0.1),
  bold: BASE_TRACKING + androidNudge(0.2),
} as const;

/** An Inter text style with its matching tracking and no Android font padding. */
export const textStyle = (
  fontSize: number,
  lineHeight: number,
  weight: keyof typeof fontFamily,
) => ({
  fontSize,
  lineHeight,
  fontFamily: fontFamily[weight],
  letterSpacing: tracking[weight],
  includeFontPadding: false,
});

/**
 * Shared layout constants for the header nodes (`HeaderNode` / `HeaderBarNode` /
 * `HeaderTextNode`), transcribed from Figma. Re-exports the relevant `layout` primitives
 * under header-specific names so those three components don't need to know which
 * fields are shared vs. header-only.
 */
export const headerLayout = {
  /** Figma's tracking value on every header text element. */
  letterSpacing: layout.letterSpacing,
  /** The 9px gap Figma uses between header rows/items. */
  gap: layout.gap,
  /** Caption-sized text (last-synced label, Edit button label). */
  captionFontSize: layout.captionFontSize,
};

/**
 * Shared layout constants for the bottom navbar (`NavbarNode` / `NavbarItemNode`) and
 * for `SDUIShell`, which needs the navbar's total footprint to reserve enough
 * `paddingBottom` on the scrollable body so content never ends up rendered behind the
 * floating pill. Transcribed from Figma (node 1795:434); doesn't vary by light/dark mode.
 */
export const navbarLayout = {
  /** Height of each tab item (`NavbarItemNode`) — also the navbar pill's content height. */
  itemHeight: 48,
  /** Padding on all sides of the pill container (`NavbarNode`). */
  containerPadding: layout.gap,
  /** No fixed outer spacing; the shell uses the device's bottom safe-area inset. */
  outerPaddingTop: 0,
  outerPaddingBottom: 0,
};
