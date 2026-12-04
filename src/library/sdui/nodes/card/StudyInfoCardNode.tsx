import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { EVENTS, eventBus } from '../../../../core/EventBus';
import InfoIcon from '../../../../theme/icons/infofilled.svg';
import { getColorTokens, layout, textStyle, withAlpha, type ThemeMode } from '../../../../theme/theme';
import type { NodeProps } from '../../types';

/**
 * The study's name with an ⓘ, as the way into its information (Figma 4394:9771). With `viewPath` it
 * opens that secondary view in the app; with `url` (and no `viewPath`) it opens the page in the
 * browser, after the app's "Leaving the app?" confirm. With neither it renders nothing.
 */
export function StudyInfoCardNode({ node, context }: NodeProps) {
  const mode: ThemeMode = context.colorScheme ?? 'light';
  const tokens = getColorTokens(mode, context.theme.brandColors);
  const ink = tokens.navbar.text.primary;

  // `{{study.name}}` stays literal (or empty) until the project is known, so fall back meanwhile.
  const raw = typeof node.title === 'string' ? node.title.trim() : '';
  const title = raw && !raw.includes('{{') ? raw : 'About this study';
  const viewPath = typeof node.viewPath === 'string' && node.viewPath ? node.viewPath : undefined;
  const url = typeof node.url === 'string' && node.url ? node.url : undefined;
  if (!viewPath && !url) return null;

  const onPress = () => {
    if (viewPath) {
      context.dispatch({ type: 'OpenCustomView', viewUrl: viewPath, params: { title } });
    } else if (url) {
      eventBus.emit(EVENTS.OPEN_EXTERNAL_LINK, { url });
    }
  };

  return (
    <Pressable
      accessibilityRole={viewPath ? 'button' : 'link'}
      accessibilityLabel={`About ${title}`}
      accessibilityHint={viewPath ? undefined : 'Opens in your browser'}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: tokens.background.secondary },
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.title, { color: ink }]}>
        {title}
      </Text>
      {/* Figma's #E5E5EA on the navy: the card's ink, a touch softer. */}
      <InfoIcon width={24} height={24} color={withAlpha(ink, 0.9)} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    // 7 + a 28 line box + 7 = Figma's 42; a 24 line box would clip descenders on Android.
    paddingVertical: 7,
    borderRadius: layout.radiusPill,
  },
  pressed: {
    transform: [{ scale: 0.98 }],
  },
  title: {
    ...textStyle(24, 28, 'regular'),
    flex: 1,
  },
});
