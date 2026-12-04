import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import ArrowRightIcon from '../../../../theme/icons/arrowright.svg';
import { textStyle, withAlpha } from '../../../../theme/theme';
import { periodOf, type DataRange } from '../../dataRange';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const NOUN: Record<DataRange, string> = { day: 'day', week: 'week', month: 'month' };

function periodName(range: DataRange, back: number, start: Date): string {
  if (range === 'day') return back === 0 ? 'Today' : back === -1 ? 'Yesterday' : WEEKDAYS_LONG[start.getDay()];
  if (range === 'week') return back === 0 ? 'This week' : back === -1 ? 'Last week' : `${-back} weeks ago`;
  if (back === 0) return 'This month';
  if (back === -1) return 'Last month';
  return MONTHS_LONG[start.getMonth()];
}

/**
 * "Wed 26 Nov", "16–22 Nov" or "27 Oct – 2 Nov". When the name above already says the day or the month
 * ("Tuesday", "October"), the line doesn't repeat it: "1 Dec", or the month's year.
 */
function periodDates(range: DataRange, back: number, start: Date, end: Date): string {
  const short = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  if (range === 'day') return back < -1 ? short(start) : `${WEEKDAYS[start.getDay()]} ${short(start)}`;
  if (range === 'month' && back < -1) return String(start.getFullYear());
  const last = new Date(end.getTime() - 1);
  return start.getMonth() === last.getMonth() ? `${start.getDate()}–${short(last)}` : `${short(start)} – ${short(last)}`;
}

/** The period on show, with arrows to step back through earlier ones and forward to now (Figma "Data/Period stepper"). */
export function PeriodStepper({
  range,
  back,
  onChange,
  text,
  button,
  icon,
}: {
  range: DataRange;
  back: number;
  onChange: (back: number) => void;
  text: string;
  button: string;
  icon: string;
}) {
  const { start, end } = periodOf(range, back);
  const atNow = back === 0;
  const noun = NOUN[range];
  return (
    <View style={styles.row}>
      <View style={styles.text} accessible accessibilityRole="header">
        <Text style={[styles.period, { color: text }]}>{periodName(range, back, start)}</Text>
        <Text style={[styles.dates, { color: withAlpha(text, 0.6) }]}>{periodDates(range, back, start, end)}</Text>
      </View>
      <View style={styles.buttons}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Previous ${noun}`}
          onPress={() => onChange(back - 1)}
          hitSlop={4}
          style={({ pressed }) => [styles.button, { backgroundColor: button }, pressed && styles.pressed]}
        >
          <ArrowRightIcon width={12} height={12} color={icon} style={styles.flip} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Next ${noun}`}
          accessibilityState={{ disabled: atNow }}
          disabled={atNow}
          onPress={() => onChange(back + 1)}
          hitSlop={4}
          style={({ pressed }) => [styles.button, { backgroundColor: button }, atNow && styles.disabled, pressed && styles.pressed]}
        >
          <ArrowRightIcon width={12} height={12} color={icon} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
    paddingLeft: 4,
  },
  text: {
    flex: 1,
  },
  period: { ...textStyle(16, 20, 'semiBold'), fontWeight: '600' },
  dates: textStyle(12, 16, 'regular'),
  buttons: {
    flexDirection: 'row',
    gap: 8,
  },
  button: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flip: {
    transform: [{ rotate: '180deg' }],
  },
  disabled: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.7,
  },
});
