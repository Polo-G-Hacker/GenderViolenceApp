/**
 * Admin profile > Two-factor authentication (Stitch "Two-Factor Authentication").
 * Two-factor is always on for admins: every sign-in asks for a code sent by email
 * (backend: accounts.signIn + verifySignIn). This page shows it, the sign-in alerts switch,
 * the phones that signed in, and "Sign out of all other devices".
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PageHeader } from '@/components/page-header';
import { SettingRow, SettingsSection } from '@/components/settings-list';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Brand, Radius, Spacing, Type } from '@/constants/theme';
import { useSettings } from '@/hooks/use-settings';
import { ApiError } from '@/services/api-client';
import { getThisDevice } from '@/services/device-service';
import { listMyDevices, signOutOtherDevices, whenShort, type SignInDevice } from '@/services/profile-service';

export default function TwoFactorScreen() {
  const { profile, settings, save, error, setError } = useSettings();
  const [devices, setDevices] = useState<SignInDevice[] | null>(null);
  const [thisDeviceId, setThisDeviceId] = useState<string>();
  const [confirming, setConfirming] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [done, setDone] = useState<string>();

  useFocusEffect(
    useCallback(() => {
      getThisDevice().then((device) => setThisDeviceId(device.id));
      listMyDevices()
        .then(setDevices)
        .catch(() => setDevices([]));
    }, []),
  );

  async function handleSignOutOthers() {
    setSigningOut(true);
    try {
      await signOutOtherDevices();
      setDone('Your other devices were signed out. They will need your password and a code to sign in again.');
    } catch (problem) {
      setError(problem instanceof ApiError ? problem.message : 'Something went wrong. Please try again.');
    } finally {
      setSigningOut(false);
      setConfirming(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <PageHeader title="Two-factor authentication" />

        <View style={styles.banner}>
          <View style={styles.bannerIcon}>
            <Ionicons name="shield-checkmark" size={22} color={Brand.primary} />
          </View>
          <View style={styles.bannerTexts}>
            <Text style={styles.bannerTitle}>Two-factor authentication is on</Text>
            <Text style={styles.bannerText}>Required for all admin accounts. It can&apos;t be turned off.</Text>
          </View>
        </View>

        {!!error && <Text style={styles.error}>{error}</Text>}
        {!!done && <Text style={styles.done}>{done}</Text>}

        {!profile || !settings ? (
          !error && <ActivityIndicator color={Brand.primary} />
        ) : (
          <>
            <SettingsSection
              title="Verification method"
              note="A 6-digit code is sent to this email every time you sign in.">
              <SettingRow icon="mail" highlight label="Code sent by email" description={profile.email} />
            </SettingsSection>

            <SettingsSection title="Sign-in alerts">
              <SettingRow
                label="Email me when my account signs in on a new device"
                switchValue={settings.signInAlerts}
                onSwitch={(next) => save({ signInAlerts: next })}
              />
            </SettingsSection>
          </>
        )}

        <SettingsSection title="Recent sign-ins" note="SafeVoice doesn't record where you sign in from, only the phone.">
          {devices === null ? (
            <ActivityIndicator color={Brand.primary} style={styles.rowLoading} />
          ) : devices.length === 0 ? (
            <Text style={styles.empty}>Your sign-ins will appear here from your next sign-in.</Text>
          ) : (
            devices.map((device) => {
              const isThis = device.deviceId === thisDeviceId;
              return (
                <SettingRow
                  key={device.deviceId}
                  icon="phone-portrait-outline"
                  highlight={isThis}
                  label={device.deviceName}
                  description={`Last sign-in: ${whenShort(device.lastSignInAt)}`}
                  badge={isThis ? 'This device' : undefined}
                />
              );
            })
          )}
        </SettingsSection>

        <Button title="Sign out of all other devices" variant="outline" onPress={() => setConfirming(true)} />
      </ScrollView>

      <ConfirmDialog
        visible={confirming}
        icon="phone-portrait-outline"
        title="Sign out other devices?"
        message="Every other phone signed in to your account will be signed out. You stay signed in here."
        confirmLabel="Sign out"
        loading={signingOut}
        onConfirm={handleSignOutOthers}
        onCancel={() => setConfirming(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.white },
  content: { padding: Spacing.four, gap: Spacing.four },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: Spacing.three,
    borderRadius: Radius.button,
    backgroundColor: Brand.surfaceTint,
    borderWidth: 1,
    borderColor: Brand.primarySoft,
  },
  bannerIcon: {
    width: 40,
    height: 40,
    borderRadius: Radius.sm,
    backgroundColor: Brand.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTexts: { flex: 1, gap: 2 },
  bannerTitle: { ...Type.titleMd, color: Brand.text },
  bannerText: { ...Type.bodySm, color: Brand.textMuted },
  error: { ...Type.bodySm, color: Brand.error },
  done: { ...Type.bodySm, color: Brand.text },
  rowLoading: { padding: Spacing.three },
  empty: { ...Type.bodySm, color: Brand.textMuted, padding: Spacing.three },
});
