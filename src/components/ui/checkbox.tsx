import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fieldStyles } from '@/components/ui/text-field';
import { Brand, Radius, Spacing, Type } from '@/constants/theme';

type CheckboxProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** The text next to the box. Can contain links. */
  children: ReactNode;
  error?: string;
};

export function Checkbox({ checked, onChange, children, error }: CheckboxProps) {
  return (
    <View style={styles.wrapper}>
      <Pressable
        onPress={() => onChange(!checked)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        hitSlop={8}
        style={styles.row}>
        <View style={[styles.box, checked && styles.boxChecked, !!error && !checked && styles.boxError]}>
          {checked && <Ionicons name="checkmark" size={14} color={Brand.white} />}
        </View>
        <Text style={styles.label}>{children}</Text>
      </Pressable>
      {!!error && <Text style={fieldStyles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: Spacing.one },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  box: {
    width: 20,
    height: 20,
    marginTop: 1,
    borderRadius: Radius.sm / 2,
    borderWidth: 1.5,
    borderColor: Brand.outline,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Brand.white,
  },
  boxChecked: { backgroundColor: Brand.primary, borderColor: Brand.primary },
  boxError: { borderColor: Brand.error },
  label: { ...Type.bodySm, flex: 1, color: Brand.textMuted },
});
