import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { textStyle, withAlpha } from '../../../../theme/theme';
import type { DataRange } from '../../dataRange';
import { pointLabel, type Aggregate } from './chartAxis';

export interface Stat {
  label: string;
  value: string;
  note?: string;
}

const SLOT_NOUN: Record<DataRange, string> = { day: 'an hour', week: 'a day', month: 'a week' };

/**
 * A period's three figures: a reading's average, lowest and highest (`trend`); a total's total, average
 * and most; otherwise the average, most and least (longest and shortest for a duration). Each extreme
 * names its slot ("Tuesday", "23:00"). Fewer than two readings give none.
 */
export function seriesStats(
  series: (number | null)[],
  kind: string | undefined,
  range: DataRange,
  aggregate: Aggregate,
  duration: boolean,
  labels: unknown,
  format: (v: number) => string,
): Stat[] {
  const idx = series.flatMap((v, i) => (v == null ? [] : [i]));
  if (idx.length < 2) return [];
  const at = (i: number) => series[i] as number;
  const name = (i: number) => pointLabel(range, i, series.length, labels);
  const sum = idx.reduce((s, i) => s + at(i), 0);
  const mean = Math.round((sum / idx.length) * 10) / 10;
  const most = idx.reduce((m, i) => (at(i) > at(m) ? i : m));
  const least = idx.reduce((m, i) => (at(i) < at(m) ? i : m));
  const noun = series.length === 24 ? 'an hour' : range === 'month' && series.length > 6 ? 'a day' : SLOT_NOUN[range];
  if (kind === 'trend') {
    return [
      { label: 'Average', value: format(mean) },
      { label: 'Lowest', value: format(at(least)), note: name(least) },
      { label: 'Highest', value: format(at(most)), note: name(most) },
    ];
  }
  if (aggregate === 'total') {
    return [
      { label: 'Total', value: format(sum) },
      { label: 'Average', value: format(Math.round(mean)), note: noun },
      { label: 'Most', value: format(at(most)), note: name(most) },
    ];
  }
  return [
    { label: 'Average', value: format(Math.round(mean)), note: noun },
    { label: duration ? 'Longest' : 'Most', value: format(at(most)), note: name(most) },
    { label: duration ? 'Shortest' : 'Least', value: format(at(least)), note: name(least) },
  ];
}

/** The three figures inside a card, under its chart: three plain columns over a hairline. */
export function CardStats({ stats, text }: { stats: Stat[]; text: string }) {
  if (stats.length === 0) return null;
  return (
    <View style={[styles.row, { borderTopColor: withAlpha(text, 0.1) }]} accessible accessibilityLabel={stats.map((s) => `${s.label} ${s.value}${s.note ? `, ${s.note}` : ''}`).join('. ')}>
      {stats.map((s) => (
        <View key={s.label} style={styles.stat}>
          <Text style={[styles.label, { color: withAlpha(text, 0.6) }]}>{s.label}</Text>
          <Text style={[styles.value, { color: text }]} numberOfLines={1} adjustsFontSizeToFit>
            {s.value}
          </Text>
          {!!s.note && <Text style={[styles.note, { color: withAlpha(text, 0.6) }]}>{s.note}</Text>}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 12,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth * 2,
  },
  stat: {
    flex: 1,
    gap: 2,
  },
  label: textStyle(12, 16, 'regular'),
  value: { ...textStyle(16, 20, 'bold'), fontWeight: '700', fontVariant: ['tabular-nums'] },
  note: textStyle(12, 16, 'regular'),
});
