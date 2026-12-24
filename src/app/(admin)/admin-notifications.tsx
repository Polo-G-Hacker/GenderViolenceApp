/**
 * Admin profile > Notification preferences (Stitch "Notification preferences").
 * Saved in users/{uid}.settings.adminNotifications (PATCH /me/settings; only admins may change them).
 * TODO(posts, reports and notifications teammates): read these choices before alerting an admin
 * (see backend/src/settings.js).
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PageHeader } from '@/components/page-header';
import { SettingRow, SettingsSection } from '@/components/settings-list';
import { ChoiceDialog } from '@/components/ui/dialog';
import { Brand, Spacing, Type } from '@/constants/theme';
import { useSettings } from '@/hooks/use-settings';
import type { Settings } from '@/services/profile-service';

type AdminSettings = Settings['adminNotifications'];
type Switch = Exclude<keyof AdminSettings, 'deliveryMethod'>;

const DELIVERY: { value: AdminSettings['deliveryMethod']; label: string; description: string }[] = [
  { value: 'push_and_email', label: 'Push and email', description: 'A notification on your phone and an email.' },
  { value: 'push', label: 'Push only', description: 'Only a notification on your phone.' },
  { value: 'email', label: 'Email only', description: 'Only an email.' },
];

export default function AdminNotificationsScreen() {
  const { settings, save, error } = useSettings();
  const [choosing, setChoosing] = useState(false);

  if (!settings) {
    return (
      <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.content}>
          <PageHeader title="Notification preferences" />
          {error ? <Text style={styles.error}>{error}</Text> : <ActivityIndicator color={Brand.primary} />}
        </ScrollView>
      </SafeAreaView>
    );
  }

  const a = settings.adminNotifications;
  const toggle = (key: Switch) => (next: boolean) => save({ adminNotifications: { [key]: next } });

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <PageHeader title="Notification preferences" />

        {!!error && <Text style={styles.error}>{error}</Text>}

        <SettingsSection title="Moderation">
          <SettingRow
            label="New reported post"
            description="When a user reports a post"
            switchValue={a.newReports}
            onSwitch={toggle('newReports')}
          />
          <SettingRow
            label="Post reported several times"
            description="When a post reaches 3 reports"
            switchValue={a.repeatedReports}
            onSwitch={toggle('repeatedReports')}
          />
          <SettingRow
            label="New kidnapping alert posted"
            description="So urgent posts are reviewed first"
            switchValue={a.kidnappingAlerts}
            onSwitch={toggle('kidnappingAlerts')}
          />
        </SettingsSection>

        <SettingsSection title="Team activity">
          <SettingRow
            label="Actions by other admins"
            description="When another admin removes a post or deactivates a user"
            switchValue={a.teamActions}
            onSwitch={toggle('teamActions')}
          />
        </SettingsSection>

        <SettingsSection title="Reports">
          <SettingRow label="Monthly report ready" switchValue={a.monthlyReport} onSwitch={toggle('monthlyReport')} />
        </SettingsSection>

        <SettingsSection title="Security">
          <SettingRow
            icon="lock-closed-outline"
            label="Sign-in alerts"
            description="Emails about sign-ins on a new device"
            value={settings.signInAlerts ? 'On' : 'Off'}
            onPress={() => router.push('/two-factor')}
          />
        </SettingsSection>

        <SettingsSection title="Delivery">
          <SettingRow
            label="Send by"
            value={DELIVERY.find((option) => option.value === a.deliveryMethod)?.label}
            onPress={() => setChoosing(true)}
          />
          <SettingRow
            label="Daily email summary at 08:00"
            switchValue={a.dailySummary}
            onSwitch={toggle('dailySummary')}
          />
        </SettingsSection>

        <Text style={styles.note}>
          Your choices are saved now. Alerts will follow them once reports, posts and push notifications are added to
          SafeVoice.
        </Text>
      </ScrollView>

      <ChoiceDialog
        visible={choosing}
        title="Send notifications by"
        options={DELIVERY}
        selected={a.deliveryMethod}
        onSelect={(deliveryMethod) => {
          setChoosing(false);
          save({ adminNotifications: { deliveryMethod } });
        }}
        onCancel={() => setChoosing(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.white },
  content: { padding: Spacing.four, gap: Spacing.four },
  error: { ...Type.bodySm, color: Brand.error },
  note: { ...Type.bodySm, color: Brand.textMuted, textAlign: 'center' },
});
