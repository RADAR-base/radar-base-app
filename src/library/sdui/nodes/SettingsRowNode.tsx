import React, { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { alertRed, tracking, fontFamily, getColorTokens, withAlpha } from '../../../theme/theme';
import type { NodeProps } from '../types';

/**
 * Settings row — themed, spec-driven. Renders:
 *   [icon?]  [label, flex 1]  [value?]  [trailing control by variant]
 *
 * Blueprint props:
 *   - `label` (string, required) — primary text, left-aligned
 *   - `value` (string, optional) — right-aligned secondary text (supports `{{template}}`)
 *   - `variant` — `"value"` | `"toggle"` | `"link"` | `"action"`
 *   - `icon` (string, optional) — leading glyph. No icon = no empty slot.
 *   - `destructive` (boolean, optional) — red label, for actions like signing out
 *   - `defaultOn` (boolean, optional) — initial toggle state for `variant: "toggle"`
 *   - `eventName` (string, optional) — event fired on toggle change or row press
 *   - `url` (string, optional) — URL for `variant: "link"` (opens external)
 *   - `action` (string, optional) — action type for `variant: "action"`
 *   - `showDivider` (boolean, optional) — hairline below the row, explicit per row
 */
export function SettingsRowNode({ node, context }: NodeProps) {
  const label = typeof node.label === 'string' ? node.label : '';
  const value = typeof node.value === 'string' ? node.value : undefined;
  const variant = typeof node.variant === 'string' ? node.variant : 'value';
  const icon = typeof node.icon === 'string' ? node.icon : undefined;
  const destructive = node.destructive === true;
  const defaultOn = node.defaultOn === true;
  const showDivider = node.showDivider === true;
  const action = typeof node.action === 'string' ? node.action : 'TriggerEvent';

  const tokens = getColorTokens(context.colorScheme ?? 'light', context.theme.brandColors);

  const ink = tokens.text.primary;
  const muted = tokens.card.stats.description;
  const brand = tokens.button.background;
  const dividerColor = withAlpha(ink, 0.12);
  const switchTrackOff = withAlpha(ink, 0.15);

  const [toggled, setToggled] = useState(defaultOn);

  const knownVariants = ['value', 'toggle', 'link', 'action'];
  if (!knownVariants.includes(variant)) {
    if (__DEV__) console.warn(`[SettingsRowNode] Unknown variant "${variant}", rendering as label-only`);
  }

  const handleToggle = (val: boolean) => {
    setToggled(val);
    if (typeof node.eventName === 'string') {
      context.dispatch({
        type: 'TriggerEvent',
        eventName: node.eventName,
        payload: { value: val, rowId: node.id },
      });
    }
  };

  const handlePress = () => {
    if (variant === 'toggle') {
      handleToggle(!toggled);
      return;
    }
    if (variant === 'link' && typeof node.url === 'string') {
      context.dispatch({ type: 'OpenExternalUrl', url: node.url });
    } else if (variant === 'action') {
      if (action === 'TriggerEvent') {
        context.dispatch({
          type: 'TriggerEvent',
          eventName: typeof node.eventName === 'string' ? node.eventName : '',
          payload: { rowId: node.id },
        });
      } else if (action === 'OpenCustomView') {
        context.dispatch({
          type: 'OpenCustomView',
          viewUrl: typeof node.viewUrl === 'string' ? node.viewUrl : '',
        });
      }
    }
  };

  const isTappable = variant === 'toggle' || variant === 'link' || variant === 'action';
  const labelColor = destructive ? alertRed : ink;

  const content = (
    <View style={styles.row}>
      {icon && <SettingsIcon name={icon} color={labelColor} />}
      <Text style={[styles.label, { color: labelColor }]} numberOfLines={2}>
        {label}
      </Text>
      <View style={styles.right}>
        {value != null && (
          <Text
            style={[styles.value, { color: muted }]}
            numberOfLines={1}
            ellipsizeMode="middle"
          >
            {value}
          </Text>
        )}
        {variant === 'toggle' && (
          // pointerEvents="none" so taps fall through to the row Pressable — no double-toggle
          <View pointerEvents="none">
            <Switch
              value={toggled}
              onValueChange={handleToggle}
              trackColor={{ false: switchTrackOff, true: brand }}
              ios_backgroundColor={switchTrackOff}
              thumbColor="#FFFFFF"
            />
          </View>
        )}
        {variant === 'link' && <ExternalLinkIcon color={muted} />}
        {/* A chevron only where the row opens a page; an action that asks first has none. */}
        {variant === 'action' && action === 'OpenCustomView' && <ChevronIcon color={muted} />}
      </View>
    </View>
  );

  return (
    <View>
      {isTappable ? (
        <Pressable
          accessibilityRole={variant === 'toggle' ? 'switch' : variant === 'link' ? 'link' : 'button'}
          accessibilityState={variant === 'toggle' ? { checked: toggled } : undefined}
          onPress={handlePress}
          style={({ pressed }) => pressed && styles.pressed}
        >
          {content}
        </Pressable>
      ) : (
        content
      )}
      {showDivider && <View style={[styles.divider, { backgroundColor: dividerColor }]} />}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Icons
// ---------------------------------------------------------------------------

function ExternalLinkIcon({ color, size = 16 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M7 17L17 7M8 7h9v9"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function ChevronIcon({ color, size = 16 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M9 5l7 7-7 7" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Leading glyph, drawn in the label's colour. Maps known names to simple SVG paths. */
function SettingsIcon({ name, color, size = 20 }: { name: string; color: string; size?: number }) {
  const paths: Record<string, string> = {
    bell: 'M10 17.5a2 2 0 01-4 0M14 8A5 5 0 004 8c0 5-2 7-2 7h16s-2-2-2-7',
    clock: 'M10 3a7 7 0 100 14 7 7 0 000-14zm0 3v4l3 2',
    info: 'M10 3a7 7 0 100 14 7 7 0 000-14zm0 5v4m0-7h.01',
    'help-circle': 'M10 3a7 7 0 100 14 7 7 0 000-14zm-1.5 5a1.5 1.5 0 013 0c0 1-1.5 1.25-1.5 2.5m0 1.5h.01',
    shield: 'M10 2L3 5v4.5c0 4.5 3.5 7 7 8.5 3.5-1.5 7-4 7-8.5V5l-7-3z',
    refresh: 'M17 3v5h-5M3 17v-5h5M3 10a7 7 0 0112.9-3.5M17 10a7 7 0 01-12.9 3.5',
    'log-out': 'M13 3h3a1 1 0 011 1v12a1 1 0 01-1 1h-3M8 17l5-5-5-5M13 12H3',
  };

  const d = paths[name];
  if (!d) return null;

  return (
    <View style={styles.icon}>
      <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
        <Path d={d} stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingVertical: 14,
  },
  pressed: {
    opacity: 0.6,
  },
  icon: {
    marginRight: 12,
  },
  label: {
    flex: 1,
    fontSize: 16,
    lineHeight: 22,
    fontFamily: fontFamily.regular,
    letterSpacing: tracking.regular,
    includeFontPadding: false,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    maxWidth: '50%',
    gap: 8,
    marginLeft: 12,
  },
  value: {
    fontSize: 15,
    fontFamily: fontFamily.regular,
    letterSpacing: tracking.regular,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
    flexShrink: 1,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
});
