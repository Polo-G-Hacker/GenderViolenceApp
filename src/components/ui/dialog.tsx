/**
 * Centred pop-ups from the Stitch designs (Delete account, Unblock).
 *
 *   <ConfirmDialog visible={open} title="Unblock Paul E.?" message="..." confirmLabel="Unblock"
 *     onConfirm={unblock} onCancel={() => setOpen(false)} loading={sending} />
 *
 *   <ChoiceDialog visible={open} title="Who can message me" options={[{ value: 'everyone', label: 'Everyone' }]}
 *     selected={value} onSelect={save} onCancel={() => setOpen(false)} />
 *
 * We use these instead of Alert.alert because Alert can't hold a password field, and doesn't work on web.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import type { IconName } from '@/components/ui/text-field';
import { Brand, Radius, Spacing, Type } from '@/constants/theme';

function DialogFrame({ visible, onCancel, children }: { visible: boolean; onCancel: () => void; children: ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} accessibilityLabel="Close" />
        <View style={styles.card} accessibilityViewIsModal>
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  message: string;
  /** Round red icon at the top, e.g. "trash-outline". */
  icon?: IconName;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** Spinner on the confirm button while the request runs. */
  loading?: boolean;
  /** Error under the message (or under the field in `children`). */
  error?: string;
  /** Extra content between the message and the buttons, e.g. a password field. */
  children?: ReactNode;
};

export function ConfirmDialog({
  visible,
  title,
  message,
  icon,
  confirmLabel,
  onConfirm,
  onCancel,
  loading,
  error,
  children,
}: ConfirmDialogProps) {
  return (
    <DialogFrame visible={visible} onCancel={loading ? () => {} : onCancel}>
      {icon && (
        <View style={styles.icon}>
          <Ionicons name={icon} size={24} color={Brand.primary} />
        </View>
      )}
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.message}>{message}</Text>
      {children}
      {!!error && <Text style={styles.error}>{error}</Text>}
      <View style={styles.buttons}>
        <Button title="Cancel" variant="outline" onPress={onCancel} disabled={loading} style={styles.button} />
        <Button title={confirmLabel} onPress={onConfirm} loading={loading} style={styles.button} />
      </View>
    </DialogFrame>
  );
}

type ChoiceDialogProps<T extends string> = {
  visible: boolean;
  title: string;
  options: { value: T; label: string; description?: string }[];
  selected: T;
  onSelect: (value: T) => void;
  onCancel: () => void;
};

/** A list of choices with a tick on the current one. Tapping a choice picks it. */
export function ChoiceDialog<T extends string>({ visible, title, options, selected, onSelect, onCancel }: ChoiceDialogProps<T>) {
  return (
    <DialogFrame visible={visible} onCancel={onCancel}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <ScrollView style={styles.choices}>
        {options.map((option) => {
          const isSelected = option.value === selected;
          return (
            <Pressable
              key={option.value}
              onPress={() => onSelect(option.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected }}
              style={({ pressed }) => [styles.choice, isSelected && styles.choiceSelected, pressed && styles.choicePressed]}>
              <View style={styles.choiceTexts}>
                <Text style={styles.choiceLabel}>{option.label}</Text>
                {!!option.description && <Text style={styles.choiceDescription}>{option.description}</Text>}
              </View>
              {isSelected && <Ionicons name="checkmark" size={20} color={Brand.primary} />}
            </Pressable>
          );
        })}
      </ScrollView>
      <Button title="Cancel" variant="outline" onPress={onCancel} />
    </DialogFrame>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(31,31,31,0.45)', justifyContent: 'center', padding: Spacing.three },
  card: {
    backgroundColor: Brand.white,
    borderRadius: Radius.lg,
    padding: 20,
    gap: 12,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  icon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Brand.surfaceTint,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  title: { ...Type.titleLg, color: Brand.text, textAlign: 'center' },
  message: { ...Type.bodySm, color: Brand.textMuted, textAlign: 'center' },
  error: { ...Type.bodySm, color: Brand.error, textAlign: 'center' },
  buttons: { flexDirection: 'row', gap: 12, marginTop: Spacing.two },
  button: { flex: 1, paddingHorizontal: Spacing.two },
  choices: { maxHeight: 360 },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: Radius.field,
    borderWidth: 1,
    borderColor: Brand.border,
    marginBottom: Spacing.two,
  },
  choiceSelected: { borderColor: Brand.primary, backgroundColor: Brand.surfaceTint },
  choicePressed: { backgroundColor: Brand.surfaceTint },
  choiceTexts: { flex: 1, gap: 2 },
  choiceLabel: { ...Type.titleMd, color: Brand.text },
  choiceDescription: { ...Type.bodySm, color: Brand.textMuted },
});
