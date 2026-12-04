import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getColorTokens, layout as layoutTokens, mix, readableTextColor, textStyle } from '../../../../theme/theme';
import type { NodeProps } from '../../types';
import { pillText } from './chartAxis';
import type { MetricStyle } from './metricStyle';

/**
 * A data card's one-line summary in a pill, like the stat card's "Keep it up!": a soft tint of the
 * metric's colour with its deep ink, or the neutral grey for a card without one.
 */
export function SummaryPill({
  text,
  metric,
  context,
  background,
}: {
  text: string;
  metric: MetricStyle | null;
  context: NodeProps['context'];
  /** Overrides the fill, e.g. on a met goal's coloured card. */
  background?: string;
}) {
  const mode = context.colorScheme ?? 'light';
  const tokens = getColorTokens(mode, context.theme.brandColors);
  const fill =
    background ??
    (metric ? mix(metric.ink, tokens.card.stats.background, mode === 'dark' ? 0.75 : 0.86) : tokens.card.stats.openBadge);
  const ink = readableTextColor(fill, { preferred: metric?.deep ?? tokens.text.primary });

  return (
    <View style={[styles.pill, { backgroundColor: fill }]}>
      <Text style={[styles.text, { color: ink }]}>{pillText(text)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    paddingHorizontal: layoutTokens.pillPaddingHorizontal,
    paddingVertical: layoutTokens.pillPaddingVertical,
    borderRadius: layoutTokens.radiusPill,
  },
  text: textStyle(12, 16, 'regular'),
});
