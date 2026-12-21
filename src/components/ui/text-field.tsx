import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { Brand, Radius, Shadow, Spacing, Type } from '@/constants/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

type TextFieldProps = TextInputProps & {
  label: string;
  /** Ionicons name shown on the left, e.g. "person-outline". */
  icon?: IconName;
  /** Small fixed text before the input, e.g. "+237". */
  prefix?: string;
  /** Error message under the field. The border turns red when it is set. */
  error?: string;
  /** For passwords: hides the text and shows an eye button to reveal it. */
  secure?: boolean;
};

export function TextField({
  label,
  icon,
  prefix,
  error,
  secure = false,
  style,
  ...inputProps
}: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(secure);
  const iconColor = focused ? Brand.primary : Brand.textMuted;

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>

      <View style={[styles.box, focused && styles.boxFocused, !!error && styles.boxError]}>
        {icon && <Ionicons name={icon} size={20} color={iconColor} />}

        {prefix && (
          <>
            <View style={styles.prefix}>
              <Text style={styles.prefixText}>{prefix}</Text>
            </View>
            <View style={styles.divider} />
          </>
        )}

        <TextInput
          placeholderTextColor={Brand.textMuted}
          secureTextEntry={hidden}
          accessibilityLabel={label}
          {...inputProps}
          onFocus={(event) => {
            setFocused(true);
            inputProps.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            inputProps.onBlur?.(event);
          }}
          style={[styles.input, style]}
        />

        {secure && (
          <Pressable
            onPress={() => setHidden((value) => !value)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}>
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={Brand.textMuted} />
          </Pressable>
        )}
      </View>

      {!!error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

export const fieldStyles = StyleSheet.create({
  label: { ...Type.labelMd, color: Brand.text },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingHorizontal: Spacing.three,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: Radius.field,
    backgroundColor: Brand.white,
    ...Shadow.soft,
  },
  boxFocused: { borderColor: Brand.primary },
  boxError: { borderColor: Brand.error },
  error: { ...Type.bodySm, color: Brand.error },
});

const styles = StyleSheet.create({
  ...fieldStyles,
  wrapper: { gap: Spacing.one },
  prefix: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: Radius.sm,
    backgroundColor: Brand.surfaceTint,
  },
  prefixText: { ...Type.labelMd, color: Brand.primary },
  divider: { width: 1, height: 20, backgroundColor: Brand.border },
  input: { ...Type.bodyMd, flex: 1, minHeight: 48, color: Brand.text, paddingVertical: 0 },
});
