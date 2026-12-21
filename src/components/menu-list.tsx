import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { IconName } from '@/components/ui/text-field';
import { Brand, Radius, Spacing, Type } from '@/constants/theme';

export type MenuItem = {
  icon: IconName;
  label: string;
  onPress: () => void;
  /** Red icon and text, e.g. "Log out". Red icon only: `highlight`. */
  danger?: boolean;
  highlight?: boolean;
  /** Hides the chevron (for actions rather than pages). */
  action?: boolean;
  /** Small grey label instead of the chevron, e.g. "Soon". */
  badge?: string;
};

/** A card with rows separated by lines, like the Profile settings list in Stitch. */
export function MenuList({ items }: { items: MenuItem[] }) {
  return (
    <View style={styles.card}>
      {items.map((item, index) => {
        const red = item.danger || item.highlight;
        return (
          <Pressable
            key={item.label}
            onPress={item.onPress}
            accessibilityRole="button"
            style={({ pressed }) => [styles.row, index > 0 && styles.divider, pressed && styles.pressed]}>
            <View style={[styles.iconBox, red ? styles.iconBoxRed : styles.iconBoxGrey]}>
              <Ionicons name={item.icon} size={20} color={red ? Brand.primary : Brand.textMuted} />
            </View>
            <Text style={[styles.label, item.danger && styles.labelDanger]}>{item.label}</Text>
            {item.badge ? (
              <Text style={styles.badge}>{item.badge}</Text>
            ) : (
              !item.action && <Ionicons name="chevron-forward" size={20} color={Brand.textMuted} />
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.button,
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: Brand.white,
    overflow: 'hidden',
    shadowColor: '#1F1F1F',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 20,
    elevation: 2,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: Spacing.three },
  divider: { borderTopWidth: 1, borderTopColor: Brand.border },
  pressed: { backgroundColor: Brand.surfaceTint },
  iconBox: { width: 36, height: 36, borderRadius: Radius.sm, alignItems: 'center', justifyContent: 'center' },
  iconBoxRed: { backgroundColor: Brand.surfaceTint },
  iconBoxGrey: { backgroundColor: Brand.surfaceSubtle },
  label: { ...Type.titleMd, flex: 1, color: Brand.text },
  labelDanger: { color: Brand.primary },
  badge: {
    ...Type.labelSm,
    color: Brand.textMuted,
    backgroundColor: Brand.surfaceSubtle,
    paddingHorizontal: Spacing.two,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
});
