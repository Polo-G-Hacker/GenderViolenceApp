import { Pressable, StyleSheet, Text } from 'react-native';

import { Brand, Spacing, Type } from '@/constants/theme';

/** A round filter or choice: red when selected, light pink otherwise. */
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      hitSlop={{ top: 5, bottom: 5 }}
      style={({ pressed }) => [styles.chip, selected && styles.selected, pressed && styles.pressed]}>
      <Text style={[styles.label, selected && styles.labelSelected]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 999,
    backgroundColor: Brand.surfaceTint,
  },
  selected: { backgroundColor: Brand.primary },
  pressed: { opacity: 0.8 },
  label: { ...Type.labelMd, color: Brand.primary },
  labelSelected: { color: Brand.white },
});
