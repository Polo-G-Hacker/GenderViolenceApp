import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { Brand, Radius, Spacing, Type } from '@/constants/theme';
import { ApiError } from '@/services/api-client';
import { signOut } from '@/services/auth-service';
import { changeMyPassword } from '@/services/profile-service';
import { validateNewPassword, validatePasswordMatch, validateRequiredPassword } from '@/utils/validation';

type Field = 'currentPassword' | 'newPassword' | 'confirmPassword';
type Errors = Partial<Record<Field | 'form', string>>;

export default function ChangePasswordScreen() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  function update(field: Field, setter: (value: string) => void) {
    return (value: string) => {
      setter(value);
      if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
    };
  }

  async function handleSave() {
    const nextErrors: Errors = {
      currentPassword: validateRequiredPassword(currentPassword),
      newPassword:
        validateNewPassword(newPassword) ??
        (newPassword === currentPassword ? 'Choose a password different from your current one.' : undefined),
      confirmPassword: validatePasswordMatch(newPassword, confirmPassword),
    };
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    setSaving(true);
    try {
      await changeMyPassword(currentPassword, newPassword);
      // All sessions were ended by the server: sign out here too, and say why.
      if (Platform.OS === 'web') {
        signOut();
      } else {
        Alert.alert('Password changed', 'For your safety, please sign in again with your new password.', [
          { text: 'OK', onPress: () => signOut() },
        ]);
      }
    } catch (error) {
      if (error instanceof ApiError) {
        setErrors({ ...error.fields, form: Object.keys(error.fields).length ? undefined : error.message });
      } else {
        setErrors({ form: 'Something went wrong. Please try again.' });
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <PageHeader title="Change password" />

          <View style={styles.note}>
            <Text style={styles.noteText}>
              After the change, you will be signed out on every phone, and sign in again with the new password.
            </Text>
          </View>

          <View style={styles.form}>
            <TextField
              label="Current password"
              icon="lock-closed-outline"
              placeholder="Enter your current password"
              value={currentPassword}
              onChangeText={update('currentPassword', setCurrentPassword)}
              error={errors.currentPassword}
              secure
              autoCapitalize="none"
              autoComplete="current-password"
              textContentType="password"
            />
            <TextField
              label="New password"
              icon="lock-closed-outline"
              placeholder="Create a strong password"
              value={newPassword}
              onChangeText={update('newPassword', setNewPassword)}
              error={errors.newPassword}
              secure
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
            />
            <TextField
              label="Confirm new password"
              icon="lock-closed-outline"
              placeholder="Re-enter your new password"
              value={confirmPassword}
              onChangeText={update('confirmPassword', setConfirmPassword)}
              error={errors.confirmPassword}
              secure
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
            />
          </View>

          {!!errors.form && <Text style={styles.error}>{errors.form}</Text>}

          <Button title="Change password" onPress={handleSave} loading={saving} style={styles.save} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.white },
  flex: { flex: 1 },
  content: { flexGrow: 1, padding: Spacing.four, gap: Spacing.four },
  note: { backgroundColor: Brand.surfaceTint, borderRadius: Radius.field, padding: Spacing.three },
  noteText: { ...Type.bodyMd, color: Brand.text },
  form: { gap: Spacing.three },
  error: { ...Type.bodySm, color: Brand.error },
  save: { marginTop: 'auto' },
});
