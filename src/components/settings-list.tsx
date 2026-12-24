/**
 * Building blocks for settings pages (Privacy and security, Notifications), as in Stitch:
 *   <SettingsSection title="Messages" note="...">
 *     <SettingRow label="..." switchValue={on} onSwitch={setOn} />
 *     <SettingRow label="..." value="Everyone" onPress={...} />
 *   </SettingsSection>
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { Children, type ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import type { IconName } from '@/components/ui/text-field';
import { Brand, Radius, Spacing, Type } from '@/constants/theme';

/** A grey title, a card of rows with lines between them, and an optional small note under it. */
export function SettingsSection({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  const rows = Children.toArray(children).filter(Boolean);
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {title}
      </Text>
      <View style={styles.card}>
        {rows.map((row, index) => (
          <View key={index} style={index > 0 && styles.divider}>
            {row}
          </View>
        ))}
      </View>
      {!!note && <Text style={styles.note}>{note}</Text>}
    </View>
  );
}

type SettingRowProps = {
  label: string;
  /** Small grey text under the label. */
  description?: string;
  icon?: IconName;
  /** Red icon and label, e.g. "Delete my account". */
  danger?: boolean;
  /** Red icon only, on a pink square, e.g. the area pin. */
  highlight?: boolean;
  /** Small grey pill on the right, e.g. "This device". */
  badge?: string;
  /** Grey text on the right, e.g. "Everyone", "Always on". */
  value?: string;
  /** Red text on the right instead of the chevron, e.g. "Change". */
  actionLabel?: string;
  /** Makes the row a switch. */
  switchValue?: boolean;
  onSwitch?: (next: boolean) => void;
  /** Makes the row tappable (with a chevron unless actionLabel is set). */
  onPress?: () => void;
  disabled?: boolean;
};

export function SettingRow({
  label,
  description,
  icon,
  danger,
  highlight,
  badge,
  value,
  actionLabel,
  switchValue,
  onSwitch,
  onPress,
  disabled,
}: SettingRowProps) {
  const isSwitch = switchValue !== undefined;
  const content = (
    <>
      {icon && (
        <View style={[styles.iconBox, danger || highlight ? styles.iconBoxRed : styles.iconBoxGrey]}>
          <Ionicons name={icon} size={20} color={danger || highlight ? Brand.primary : Brand.textMuted} />
        </View>
      )}
      <View style={styles.texts}>
        <Text style={[styles.label, danger && styles.labelDanger]}>{label}</Text>
        {!!description && <Text style={styles.description}>{description}</Text>}
      </View>
      {!!value && <Text style={styles.value}>{value}</Text>}
      {!!badge && <Text style={styles.badge}>{badge}</Text>}
      {isSwitch && (
        <Switch
          value={switchValue}
          onValueChange={onSwitch}
          disabled={disabled}
          trackColor={{ false: Brand.outline, true: Brand.primary }}
          thumbColor={Brand.white}
          // Web only: the knob colour when on (the phone uses thumbColor).
          {...({ activeThumbColor: Brand.white } as object)}
          accessibilityLabel={label}
        />
      )}
      {!!actionLabel && <Text style={styles.action}>{actionLabel}</Text>}
      {onPress && !actionLabel && !isSwitch && (
        <Ionicons name="chevron-forward" size={20} color={danger ? Brand.primary : Brand.textMuted} />
      )}
    </>
  );

  if (!onPress) return <View style={[styles.row, disabled && styles.disabled]}>{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && styles.pressed, disabled && styles.disabled]}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.two },
  sectionTitle: { ...Type.labelMd, color: Brand.textMuted },
  card: {
    borderRadius: Radius.button,
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: Brand.white,
    overflow: 'hidden',
  },
  divider: { borderTopWidth: 1, borderTopColor: Brand.border },
  note: { ...Type.bodySm, color: Brand.textMuted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: Spacing.three, paddingVertical: 14 },
  pressed: { backgroundColor: Brand.surfaceTint },
  disabled: { opacity: 0.5 },
  iconBox: { width: 36, height: 36, borderRadius: Radius.sm, alignItems: 'center', justifyContent: 'center' },
  iconBoxRed: { backgroundColor: Brand.surfaceTint },
  iconBoxGrey: { backgroundColor: Brand.surfaceSubtle },
  texts: { flex: 1, gap: 2 },
  label: { ...Type.titleMd, color: Brand.text },
  labelDanger: { color: Brand.primary },
  description: { ...Type.bodySm, color: Brand.textMuted },
  value: { ...Type.bodySm, color: Brand.textMuted },
  badge: {
    ...Type.labelSm,
    color: Brand.textMuted,
    backgroundColor: Brand.surfaceSubtle,
    paddingHorizontal: Spacing.two,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  action: { ...Type.labelMd, color: Brand.primary },
});
