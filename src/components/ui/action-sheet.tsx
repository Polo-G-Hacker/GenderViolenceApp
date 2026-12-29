import Ionicons from '@expo/vector-icons/Ionicons';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { IconName } from '@/components/ui/text-field';
import { Brand, Radius, Spacing, Type } from '@/constants/theme';

export type SheetAction = { icon: IconName; label: string; onPress: () => void; danger?: boolean };

type Props = { visible: boolean; actions: SheetAction[]; onCancel: () => void };

/** Menu that slides up from the bottom (Stitch "Home - own post menu"). Each action closes it itself. */
export function ActionSheet({ visible, actions, onCancel }: Props) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel} accessibilityLabel="Close" />
      <SafeAreaView edges={['bottom']} style={styles.sheet}>
        <View style={styles.handle} />
        <View style={styles.list}>
          {actions.map((action, index) => {
            const color = action.danger ? Brand.primary : Brand.text;
            return (
              <Pressable
                key={action.label}
                onPress={action.onPress}
                accessibilityRole="button"
                style={({ pressed }) => [styles.action, index > 0 && styles.divider, pressed && styles.pressed]}>
                <Ionicons name={action.icon} size={20} color={action.danger ? color : Brand.textMuted} />
                <Text style={[styles.label, { color }]}>{action.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          onPress={onCancel}
          accessibilityRole="button"
          style={({ pressed }) => [styles.cancel, pressed && styles.cancelPressed]}>
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(31,31,31,0.4)' },
  sheet: { backgroundColor: Brand.white, paddingHorizontal: Spacing.four, paddingTop: 12, gap: 12 },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: Brand.border, alignSelf: 'center' },
  list: { borderRadius: Radius.button, borderWidth: 1, borderColor: Brand.border, overflow: 'hidden' },
  action: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingHorizontal: Spacing.three },
  divider: { borderTopWidth: 1, borderTopColor: Brand.border },
  pressed: { backgroundColor: Brand.surfaceTint },
  label: { ...Type.titleMd },
  cancel: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.button,
    backgroundColor: Brand.surfaceSubtle,
    marginBottom: Spacing.four,
  },
  cancelPressed: { backgroundColor: Brand.border },
  cancelText: { ...Type.labelLg, color: Brand.text },
});
