import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Brand, Radius, Shadow, Spacing, Type } from '@/constants/theme';

type OtpInputProps = {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  error?: boolean;
  onComplete?: (code: string) => void;
};

/**
 * Six boxes for the code. One hidden input does the typing, so the phone's
 * "paste code" and SMS/email autofill work, and Backspace moves back naturally.
 */
export function OtpInput({ value, onChange, length = 6, error = false, onComplete }: OtpInputProps) {
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  const activeIndex = Math.min(value.length, length - 1);

  return (
    <Pressable
      onPress={() => inputRef.current?.focus()}
      style={styles.row}
      accessibilityLabel={`${length}-digit verification code`}>
      {Array.from({ length }, (_, index) => {
        const active = focused && index === activeIndex;
        return (
          <View key={index} style={[styles.box, active && styles.boxActive, error && styles.boxError]}>
            <Text style={styles.digit}>{value[index] ?? ''}</Text>
          </View>
        );
      })}

      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={(text) => {
          const digits = text.replace(/\D/g, '').slice(0, length);
          onChange(digits);
          if (digits.length === length) onComplete?.(digits);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={length}
        autoFocus
        caretHidden
        style={styles.hiddenInput}
        accessibilityLabel="Verification code"
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.two, width: '100%' },
  box: {
    flex: 1,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.button,
    borderWidth: 1.5,
    borderColor: Brand.border,
    backgroundColor: Brand.white,
    ...Shadow.soft,
  },
  boxActive: { borderColor: Brand.primary },
  boxError: { borderColor: Brand.error },
  digit: { ...Type.headlineMd, color: Brand.text },
  hiddenInput: { position: 'absolute', width: 1, height: 1, opacity: 0 },
});
