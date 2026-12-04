import React, { createContext, useContext, useId, useState } from 'react';
import { Platform, StyleSheet, UIManager, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { resolveBackground, withAlpha, type ThemeColorOverrides, type ThemeMode } from '../../theme/theme';

/*
 * Optional native pieces, each checked for in the app's build before use, so the panel still works (just
 * plainer) in an app not yet rebuilt with them:
 * - expo-blur: the blur. Without it (and on Android, where a real blur needs the content wrapped in a blur
 *   target) the panel is the page colour, mostly opaque.
 * - masked-view: fades the panel out smoothly at its edge. Without it the panel ends square.
 */
type BlurViewType = React.ComponentType<{ intensity?: number; tint?: string; style?: StyleProp<ViewStyle> }>;
type MaskedViewType = React.ComponentType<{ maskElement: React.ReactElement; style?: StyleProp<ViewStyle>; children?: React.ReactNode }>;
let BlurView: BlurViewType | null = null;
let MaskedView: MaskedViewType | null = null;
try {
  const nativeBlur = (globalThis as { expo?: { modules?: Record<string, unknown> } }).expo?.modules?.ExpoBlur;
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  if (nativeBlur && Platform.OS === 'ios') BlurView = require('expo-blur').BlurView ?? null;
} catch {
  // expo-blur not installed
}
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  if (UIManager.hasViewManagerConfig?.('RNCMaskedView')) MaskedView = require('@react-native-masked-view/masked-view').default ?? null;
} catch {
  // masked-view not installed
}

/**
 * The page colour laid over the blur. The blur has no tint of its own (a system material adds a grey
 * that doesn't match the page, which showed the panel's edge), so this is what makes it the page.
 */
const BLUR_WASH = 0.5;
/** Without a blur, the page colour alone, just see-through enough to hint at what's under it. */
const FALLBACK_WASH = 0.94;
const BLUR_INTENSITY = 30;
/**
 * The panel fades out over this much of its own edge, inside it: content blurs only as it passes under
 * the header (hung below it, the fade blurred a question at rest) and meets no line where the blur ends.
 */
const EDGE_FADE = 24;

/**
 * A frosted panel in the page's colour, behind a header (or footer) that content scrolls under. Blur and
 * wash fade out together towards `fadeEdge` (the bottom of a header, the top of a footer) through a
 * gradient mask, so the fade is smooth rather than stepped.
 */
export function HeaderBlur({
  mode,
  brandColors,
  fadeEdge = 'bottom',
  fadeLength = EDGE_FADE,
}: {
  mode: ThemeMode;
  brandColors?: ThemeColorOverrides;
  fadeEdge?: 'top' | 'bottom';
  /** How much of the panel's edge the fade takes. Keep it clear of anything that needs the full frosting. */
  fadeLength?: number;
}) {
  const up = fadeEdge === 'top';
  const page = resolveBackground({ brandColors }, mode);
  const wash = BlurView ? BLUR_WASH : FALLBACK_WASH;
  const maskId = `panelMask${useId().replace(/:/g, '')}`;
  const [height, setHeight] = useState(0);
  // Where the fade begins, measured from the panel's solid edge as a share of its height.
  const fadeStart = height > fadeLength ? 1 - fadeLength / height : 0.75;

  const frost = (
    <>
      {BlurView && <BlurView intensity={BLUR_INTENSITY} style={StyleSheet.absoluteFill} />}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(page, wash) }]} />
    </>
  );
  const mask = (
    <Svg width="100%" height="100%">
      <Defs>
        <LinearGradient id={maskId} x1="0" y1={up ? '1' : '0'} x2="0" y2={up ? '0' : '1'}>
          <Stop offset="0" stopColor="#000" stopOpacity={1} />
          <Stop offset={fadeStart} stopColor="#000" stopOpacity={1} />
          <Stop offset="1" stopColor="#000" stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${maskId})`} />
    </Svg>
  );

  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={(e) => setHeight(Math.round(e.nativeEvent.layout.height))}
    >
      {MaskedView ? (
        <MaskedView style={StyleSheet.absoluteFill} maskElement={mask}>
          {frost}
        </MaskedView>
      ) : (
        frost
      )}
    </View>
  );
}

/** How tall the floating header is, so scrolling content can start below it and scroll under it. */
const HeaderInsetContext = createContext(0);

export function useHeaderInset(): number {
  return useContext(HeaderInsetContext);
}

/**
 * A header floating over its content on a frosted panel. Content that scrolls reads `useHeaderInset()`
 * and pads its scroll content by it, so it starts below the header and passes under it; content that
 * doesn't scroll leaves `padContent` on and is simply pushed down, looking as it did before.
 */
export function BlurHeaderLayout({
  header,
  children,
  mode,
  brandColors,
  padContent = true,
  style,
}: {
  header: React.ReactNode;
  children: React.ReactNode;
  mode: ThemeMode;
  brandColors?: ThemeColorOverrides;
  /** Push the content below the header. Off for content that pads its own scroll by `useHeaderInset()`. */
  padContent?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const [height, setHeight] = useState(0);
  return (
    <View style={[styles.root, style]}>
      <HeaderInsetContext.Provider value={height}>
        <View style={[styles.root, padContent && { paddingTop: height }]}>{children}</View>
      </HeaderInsetContext.Provider>
      <View style={styles.header} onLayout={(e) => setHeight(Math.round(e.nativeEvent.layout.height))}>
        <HeaderBlur mode={mode} brandColors={brandColors} />
        {header}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { position: 'absolute', top: 0, left: 0, right: 0 },
});
