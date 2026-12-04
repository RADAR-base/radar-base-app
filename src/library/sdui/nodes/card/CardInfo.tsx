import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import InfoIcon from '../../../../theme/icons/infofilled.svg';
import { getColorTokens, readableTextColor, resolveBackground, textStyle, withAlpha } from '../../../../theme/theme';
import { CloseIcon, ModalShell, modalMuted } from '../../ModalShell';
import { ModalInfoRows, type InfoRowSpec } from '../../ModalInfoRow';
import type { NodeProps } from '../../types';
import { MetricGlyph, metricStyle } from './metricStyle';

/**
 * Which icon a data card's header shows: the arrow when it has a `viewPath` to open (unless
 * `showOpenButton` is `false`); otherwise the ⓘ.
 */
export function headerIcons(info: string | undefined, viewPath: string | undefined, showOpenButton: unknown) {
  const showOpen = !!viewPath && showOpenButton !== false;
  return { showInfo: !!info && !showOpen, showOpen };
}

/** A titled paragraph under the lead, from the card's `infoSections`. */
interface InfoSection {
  title: string;
  text: string;
}

function sectionsOf(raw: unknown): InfoSection[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((s) => {
    const { title, text } = (s ?? {}) as { title?: unknown; text?: unknown };
    return typeof title === 'string' && typeof text === 'string' && text ? [{ title, text }] : [];
  });
}

/**
 * The ⓘ beside a data card's title, opening its explanation (Figma 5012:2700): the card's icon large on
 * a soft panel of its colour, the title, `info` as the lead, then the card's `infoSections` ("What can
 * change it", "Where it comes from") and its `infoNote`. `rows` explain its parts (sleep stages).
 */
export function CardInfo({
  title,
  info,
  color,
  context,
  rows,
  card,
}: {
  title: string;
  info: string;
  color: string;
  context: NodeProps['context'];
  rows?: InfoRowSpec[];
  /** The card's blueprint, for its icon, `infoSections` and `infoNote`. */
  card?: Record<string, unknown>;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const mode = context.colorScheme ?? 'light';
  const brandColors = context.theme.brandColors;
  const tokens = getColorTokens(mode, brandColors);
  const text = tokens.text.primary;
  const surface = resolveBackground({ brandColors }, mode);
  const titleColor = readableTextColor(surface, { preferred: tokens.button.background });
  const metric = metricStyle(card, context);
  const sections = sectionsOf(card?.infoSections);
  const note = typeof card?.infoNote === 'string' && card.infoNote ? card.infoNote : '';

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`About ${title}`} onPress={() => setOpen(true)} hitSlop={10}>
        <InfoIcon width={18} height={18} color={color} />
      </Pressable>
      <ModalShell visible={open} onClose={close} brandColors={brandColors} surfaceStyle={styles.sheet}>
        <View style={styles.closeRow}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} hitSlop={8}>
            {({ pressed }) => (
              <CloseIcon
                circleColor={pressed ? tokens.button.background : tokens.card.stats.openBadge}
                iconColor={pressed ? tokens.navbar.text.primary : tokens.card.stats.openIcon}
              />
            )}
          </Pressable>
        </View>
        {metric && (
          <View style={[styles.picture, { backgroundColor: withAlpha(metric.ink, 0.12) }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <MetricGlyph style={metric} size={48} color={metric.ink} />
          </View>
        )}
        <Text style={[styles.title, { color: titleColor }]} accessibilityRole="header">
          {title}
        </Text>
        <Text style={[styles.lead, { color: text }]}>{info}</Text>
        {!!rows?.length && <ModalInfoRows rows={rows} text={text} muted={modalMuted(mode, brandColors)} />}
        {sections.map((section) => (
          <View key={section.title} style={styles.section}>
            <Text style={[styles.sectionTitle, { color: withAlpha(text, 0.6) }]}>{section.title}</Text>
            <Text style={[styles.sectionText, { color: text }]}>{section.text}</Text>
          </View>
        ))}
        {!!note && <Text style={[styles.note, { color: withAlpha(text, 0.7) }]}>{note}</Text>}
      </ModalShell>
    </>
  );
}

const styles = StyleSheet.create({
  /** Figma 5012:2700: 24pt round the sides and top, 32 below, left-aligned. */
  sheet: {
    paddingTop: 24,
    paddingHorizontal: 24,
    paddingBottom: 32,
    alignItems: 'stretch',
  },
  closeRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  picture: {
    height: 112,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { ...textStyle(24, 30, 'bold'), fontWeight: '700' },
  lead: textStyle(16, 21, 'regular'),
  section: {
    gap: 4,
  },
  sectionTitle: { ...textStyle(12, 16, 'semiBold'), fontWeight: '600' },
  sectionText: textStyle(14, 19, 'regular'),
  note: textStyle(12, 16, 'regular'),
});
