import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Brand, Radius, Spacing, Type } from '@/constants/theme';
import { ApiError } from '@/services/api-client';

type Props = {
  /** Also read by screen readers, e.g. "Write a comment". */
  placeholder: string;
  sendLabel: string;
  maxLength: number;
  /** If it fails, the text stays in the box and the reason is shown above it. */
  onSend: (text: string) => Promise<void>;
};

/** The box at the bottom of a page to write a comment or a message. */
export function Composer({ placeholder, sendLabel, maxLength, onSend }: Props) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();
  const canSend = !!text.trim() && !sending;

  async function send() {
    if (!canSend) return;
    setSending(true);
    setError(undefined);
    try {
      await onSend(text);
      setText('');
    } catch (problem) {
      setError(problem instanceof ApiError ? problem.message : 'Something went wrong. Please try again.');
    } finally {
      setSending(false);
    }
  }

  return (
    <View style={styles.composer}>
      {!!error && <Text style={styles.error}>{error}</Text>}
      <View style={styles.row}>
        <TextInput
          value={text}
          onChangeText={setText}
          editable={!sending}
          placeholder={`${placeholder}...`}
          placeholderTextColor={Brand.textMuted}
          accessibilityLabel={placeholder}
          maxLength={maxLength}
          multiline
          style={styles.input}
        />
        <Pressable
          onPress={send}
          disabled={!canSend}
          accessibilityRole="button"
          accessibilityLabel={sendLabel}
          accessibilityState={{ disabled: !canSend, busy: sending }}
          style={({ pressed }) => [styles.send, !canSend && styles.sendOff, pressed && styles.sendPressed]}>
          {sending ? <ActivityIndicator color={Brand.white} /> : <Ionicons name="send" size={18} color={Brand.white} />}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  composer: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: Brand.border,
    backgroundColor: Brand.white,
  },
  error: { ...Type.bodySm, color: Brand.error },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.two },
  input: {
    ...Type.bodyMd,
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: Radius.field,
    color: Brand.text,
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: Radius.button,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Brand.primary,
  },
  sendOff: { opacity: 0.5 },
  sendPressed: { backgroundColor: Brand.primaryHover },
});
