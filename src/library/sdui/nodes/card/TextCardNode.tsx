import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  cardShadow,
  getColorTokens,
  layout as layoutTokens,
  textStyle,
  withAlpha,
  type ThemeMode,
} from '../../../../theme/theme';
import type { NodeProps } from '../../types';
import { richLabel } from '../questionnaire/richLabel';

/**
 * A titled card of prose, for pages like a study's information. `body` is one paragraph or a list
 * of them, and keeps the bold, italic and links (`<a href>`) a study writes into it; links confirm
 * before leaving the app.
 */
export function TextCardNode({ node, context }: NodeProps) {
  const mode: ThemeMode = context.colorScheme ?? 'light';
  const brandColors = context.theme.brandColors;
  const tokens = getColorTokens(mode, brandColors);
  const brand = brandColors?.brand ?? tokens.button.background;
  const text = tokens.text.primary;

  const title = typeof node.title === 'string' ? node.title : undefined;
  const paragraphs = (Array.isArray(node.body) ? node.body : [node.body]).filter(
    (p): p is string => typeof p === 'string' && p.trim() !== '',
  );
  if (!title && paragraphs.length === 0) return null;

  return (
    <View style={[styles.card, { backgroundColor: tokens.card.background }, cardShadow]}>
      {title && (
        <Text accessibilityRole="header" style={[styles.title, { color: brand }]}>
          {title}
        </Text>
      )}
      {paragraphs.map((paragraph, i) => (
        <Text key={i} style={[styles.body, { color: withAlpha(text, 0.8) }]}>
          {richLabel(paragraph, { linkColor: brand })}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    gap: 8,
    padding: layoutTokens.cardPadding,
    borderRadius: layoutTokens.radiusCard,
  },
  title: { ...textStyle(16, 20, 'semiBold'), fontWeight: '600' },
  body: textStyle(14, 20, 'regular'),
});
