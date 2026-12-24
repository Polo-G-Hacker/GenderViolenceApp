/**
 * Profile tab > Privacy and security (Stitch "Privacy and security" + "Delete account").
 * Settings are saved one by one through PATCH /me/settings (see hooks/use-settings.ts).
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, Share, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PageHeader } from '@/components/page-header';
import { SettingRow, SettingsSection } from '@/components/settings-list';
import { ChoiceDialog, ConfirmDialog } from '@/components/ui/dialog';
import { TextField } from '@/components/ui/text-field';
import { Brand, Spacing, Type } from '@/constants/theme';
import { useSettings } from '@/hooks/use-settings';
import { ApiError } from '@/services/api-client';
import { signOut } from '@/services/auth-service';
import { detectArea, LocationError } from '@/services/location-service';
import {
  deleteMyAccount,
  exportMyData,
  signOutEverywhere,
  updateMyProfile,
  type Settings,
} from '@/services/profile-service';

const MESSAGE_OPTIONS: { value: Settings['whoCanMessage']; label: string; description: string }[] = [
  { value: 'everyone', label: 'Everyone', description: 'Any SafeVoice member can send you a private message.' },
  { value: 'nobody', label: 'Nobody', description: 'No one can start a private conversation with you.' },
];

type Dialog = 'whoCanMessage' | 'signOutEverywhere' | 'delete' | null;

export default function PrivacySettingsScreen() {
  const { profile, setProfile, settings, save, error, setError } = useSettings();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState<'location' | 'export' | 'signOut' | 'delete' | null>(null);
  const [password, setPassword] = useState('');
  const [deleteError, setDeleteError] = useState<string>();

  async function updateAreaFromLocation() {
    setBusy('location');
    setError(undefined);
    try {
      const area = await detectArea();
      setProfile(await updateMyProfile(area));
    } catch (problem) {
      setError(
        problem instanceof LocationError || problem instanceof ApiError
          ? problem.message
          : "We couldn't update your area. Please try again.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function downloadMyData() {
    setBusy('export');
    setError(undefined);
    try {
      const data = await exportMyData();
      await Share.share({ title: 'My SafeVoice data', message: JSON.stringify(data, null, 2) });
    } catch (problem) {
      setError(problem instanceof ApiError ? problem.message : "We couldn't share your data from this device.");
    } finally {
      setBusy(null);
    }
  }

  async function confirmSignOutEverywhere() {
    setBusy('signOut');
    try {
      await signOutEverywhere();
      await signOut(); // this phone too; the app goes back to the welcome page
    } catch (problem) {
      setDialog(null);
      setError(problem instanceof ApiError ? problem.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(null);
    }
  }

  async function confirmDelete() {
    if (!password) {
      setDeleteError('Enter your password to confirm.');
      return;
    }
    setBusy('delete');
    setDeleteError(undefined);
    try {
      await deleteMyAccount(password);
      await signOut(); // the account no longer exists; the app goes back to the welcome page
    } catch (problem) {
      setDeleteError(
        problem instanceof ApiError ? (problem.fields.password ?? problem.message) : 'Something went wrong. Please try again.',
      );
      setBusy(null);
    }
  }

  function closeDelete() {
    setDialog(null);
    setPassword('');
    setDeleteError(undefined);
  }

  const area = profile ? [profile.neighbourhood, profile.city].filter(Boolean).join(', ') : '';

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <PageHeader title="Privacy and security" />

        {!!error && <Text style={styles.error}>{error}</Text>}

        {!profile || !settings ? (
          !error && <ActivityIndicator color={Brand.primary} style={styles.loading} />
        ) : (
          <>
            <SettingsSection title="Your area" note="Only your area is shown on your posts, never your exact address.">
              <SettingRow
                icon="location"
                highlight
                label={area || 'No area chosen'}
                actionLabel="Change"
                onPress={() => router.push('/edit-profile')}
              />
              <SettingRow
                label="Update my area from my current location"
                description="Your position is used once on this phone and never saved."
                value={busy === 'location' ? 'Finding…' : undefined}
                onPress={updateAreaFromLocation}
                disabled={busy !== null}
              />
            </SettingsSection>

            <SettingsSection title="Messages">
              <SettingRow
                label="Who can message me"
                value={MESSAGE_OPTIONS.find((option) => option.value === settings.whoCanMessage)?.label}
                onPress={() => setDialog('whoCanMessage')}
              />
            </SettingsSection>

            <SettingsSection title="Profile">
              <SettingRow
                label="Show my area on my profile"
                switchValue={settings.showAreaOnProfile}
                onSwitch={(next) => save({ showAreaOnProfile: next })}
              />
            </SettingsSection>

            <SettingsSection title="Security">
              <SettingRow icon="lock-closed-outline" label="Change password" onPress={() => router.push('/change-password')} />
              <SettingRow icon="mail-outline" label="Email address" description={profile.email} />
              <SettingRow
                icon="phone-portrait-outline"
                label="Sign out on all devices"
                description="Useful if you lost your phone or someone else knows your password."
                onPress={() => setDialog('signOutEverywhere')}
              />
            </SettingsSection>

            <SettingsSection
              title="Your data"
              note="Deleting your account removes your profile and everything linked to it. This cannot be undone.">
              <SettingRow
                icon="download-outline"
                label="Download my data"
                value={busy === 'export' ? 'Preparing…' : undefined}
                onPress={downloadMyData}
                disabled={busy !== null}
              />
              <SettingRow icon="trash-outline" label="Delete my account" danger onPress={() => setDialog('delete')} />
            </SettingsSection>

            <ChoiceDialog
              visible={dialog === 'whoCanMessage'}
              title="Who can message me"
              options={MESSAGE_OPTIONS}
              selected={settings.whoCanMessage}
              onSelect={(value) => {
                setDialog(null);
                save({ whoCanMessage: value });
              }}
              onCancel={() => setDialog(null)}
            />
          </>
        )}
      </ScrollView>

      <ConfirmDialog
        visible={dialog === 'signOutEverywhere'}
        icon="phone-portrait-outline"
        title="Sign out on all devices?"
        message="You will be signed out on every phone, this one too. Sign in again with your email and password."
        confirmLabel="Sign out"
        loading={busy === 'signOut'}
        onConfirm={confirmSignOutEverywhere}
        onCancel={() => setDialog(null)}
      />

      <ConfirmDialog
        visible={dialog === 'delete'}
        icon="trash-outline"
        title="Delete your account?"
        message="Your profile, posts, comments and messages will be permanently deleted. Enter your password to confirm."
        confirmLabel="Delete account"
        loading={busy === 'delete'}
        error={deleteError}
        onConfirm={confirmDelete}
        onCancel={closeDelete}>
        <TextField
          label="Password"
          icon="lock-closed-outline"
          placeholder="Enter your password"
          secure
          value={password}
          onChangeText={(value) => {
            setPassword(value);
            setDeleteError(undefined);
          }}
          autoComplete="current-password"
        />
      </ConfirmDialog>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.white },
  content: { padding: Spacing.four, gap: Spacing.four },
  loading: { marginTop: Spacing.six },
  error: { ...Type.bodySm, color: Brand.error },
});
