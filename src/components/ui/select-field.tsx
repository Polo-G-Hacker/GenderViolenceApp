import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { fieldStyles } from '@/components/ui/text-field';
import { Brand, Radius, Spacing, Type } from '@/constants/theme';

type SelectFieldProps = {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string;
  disabled?: boolean;
  /** Lets the user type a value that is not in the list. */
  allowCustom?: boolean;
};

/** A dropdown: tapping the field opens a list in a bottom sheet. */
export function SelectField({
  label,
  value,
  options,
  onChange,
  placeholder = 'Choose',
  error,
  disabled = false,
  allowCustom = false,
}: SelectFieldProps) {
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState('');

  function choose(next: string) {
    onChange(next);
    setCustom('');
    setOpen(false);
  }

  return (
    <View style={styles.wrapper}>
      <Text style={fieldStyles.label}>{label}</Text>

      <Pressable
        onPress={() => setOpen(true)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value || placeholder}`}
        style={[fieldStyles.box, !!error && fieldStyles.boxError, disabled && styles.disabled]}>
        <Text style={[styles.value, !value && styles.placeholder]} numberOfLines={1}>
          {value || placeholder}
        </Text>
        <Ionicons name="chevron-down" size={20} color={Brand.textMuted} />
      </Pressable>

      {!!error && <Text style={fieldStyles.error}>{error}</Text>}

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel="Close" />
        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>{label}</Text>
            <Pressable onPress={() => setOpen(false)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
              <Ionicons name="close" size={24} color={Brand.text} />
            </Pressable>
          </View>

          <FlatList
            data={options}
            keyExtractor={(item) => item}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <Pressable
                onPress={() => choose(item)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}>
                <Text style={styles.optionText}>{item}</Text>
                {item === value && <Ionicons name="checkmark" size={20} color={Brand.primary} />}
              </Pressable>
            )}
            ListFooterComponent={
              allowCustom ? (
                <View style={styles.customRow}>
                  <TextInput
                    value={custom}
                    onChangeText={setCustom}
                    placeholder="Not in the list? Type it"
                    placeholderTextColor={Brand.textMuted}
                    style={styles.customInput}
                    returnKeyType="done"
                    onSubmitEditing={() => custom.trim() && choose(custom.trim())}
                  />
                  <Pressable
                    onPress={() => custom.trim() && choose(custom.trim())}
                    disabled={!custom.trim()}
                    accessibilityRole="button"
                    style={[styles.customButton, !custom.trim() && styles.disabled]}>
                    <Text style={styles.customButtonText}>Use</Text>
                  </Pressable>
                </View>
              ) : undefined
            }
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, gap: Spacing.one },
  value: { ...Type.bodyMd, flex: 1, color: Brand.text },
  placeholder: { color: Brand.textMuted },
  disabled: { opacity: 0.5 },
  backdrop: { flex: 1, backgroundColor: 'rgba(31,31,31,0.35)' },
  sheet: {
    maxHeight: '70%',
    backgroundColor: Brand.white,
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: Spacing.two,
  },
  sheetTitle: { ...Type.titleLg, color: Brand.text },
  option: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Brand.border,
  },
  optionPressed: { backgroundColor: Brand.surfaceTint },
  optionText: { ...Type.bodyLg, color: Brand.text },
  customRow: { flexDirection: 'row', gap: Spacing.two, paddingVertical: Spacing.three },
  customInput: {
    ...Type.bodyMd,
    flex: 1,
    minHeight: 48,
    paddingHorizontal: Spacing.three,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: Radius.field,
    color: Brand.text,
  },
  customButton: {
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.field,
    backgroundColor: Brand.primary,
  },
  customButtonText: { ...Type.labelMd, color: Brand.white },
});
