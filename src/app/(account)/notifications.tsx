/**
 * Profile tab > Notifications (Stitch "Notifications").
 * The choices are saved in users/{uid}.settings.notifications (PATCH /me/settings).
 * TODO(notifications teammate): when push notifications are added, read these choices
 * before sending anything (see backend/src/settings.js).
 */
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PageHeader } from '@/components/page-header';
import { SettingRow, SettingsSection } from '@/components/settings-list';
import { ChoiceDialog } from '@/components/ui/dialog';
import { Brand, Spacing, Type } from '@/constants/theme';
import { useSettings } from '@/hooks/use-settings';
import type { Settings } from '@/services/profile-service';

type Switches = Omit<Settings['notifications'], 'quietHours'>;

/** "00:00", "01:00" ... "23:00" */
const TIMES = Array.from({ length: 24 }, (_, hour) => {
  const time = `${String(hour).padStart(2, '0')}:00`;
  return { value: time, label: time };
});

export default function NotificationsScreen() {
  const { profile, settings, save, error } = useSettings();
  const [picking, setPicking] = useState<'from' | 'to' | null>(null);

  if (!settings) {
    return (
      <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.content}>
          <PageHeader title="Notifications" />
          {error ? <Text style={styles.error}>{error}</Text> : <ActivityIndicator color={Brand.primary} style={styles.loading} />}
        </ScrollView>
      </SafeAreaView>
    );
  }

  const n = settings.notifications;
  const toggle = (key: keyof Switches) => (next: boolean) => save({ notifications: { [key]: next } });
  const area = profile?.neighbourhood || profile?.city || 'your area';

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <PageHeader title="Notifications" />

        {!!error && <Text style={styles.error}>{error}</Text>}

        <SettingsSection title="Posts and alerts">
          <SettingRow
            label="New alerts in my area"
            description={`Kidnapping and urgent alerts near ${area}`}
            switchValue={n.areaAlerts}
            onSwitch={toggle('areaAlerts')}
          />
          <SettingRow label="New posts near me" switchValue={n.nearbyPosts} onSwitch={toggle('nearbyPosts')} />
          <SettingRow label="Safety tips" switchValue={n.safetyTips} onSwitch={toggle('safetyTips')} />
        </SettingsSection>

        <SettingsSection title="Activity">
          <SettingRow label="Comments on my posts" switchValue={n.comments} onSwitch={toggle('comments')} />
          <SettingRow label="Replies to my comments" switchValue={n.replies} onSwitch={toggle('replies')} />
          <SettingRow
            label="Updates on posts I reported"
            description="When a moderator reviews a post you reported"
            switchValue={n.reportUpdates}
            onSwitch={toggle('reportUpdates')}
          />
        </SettingsSection>

        <SettingsSection title="Messages">
          <SettingRow label="New private messages" switchValue={n.messages} onSwitch={toggle('messages')} />
          <SettingRow
            label="Show message preview"
            description="Hide message text on your lock screen for privacy"
            switchValue={n.messagePreview}
            onSwitch={toggle('messagePreview')}
          />
        </SettingsSection>

        <SettingsSection title="Quiet hours" note="Urgent alerts in your area will still come through.">
          <SettingRow
            label="Pause notifications at night"
            switchValue={n.quietHours.enabled}
            onSwitch={(enabled) => save({ notifications: { quietHours: { enabled } } })}
          />
          {n.quietHours.enabled && (
            <SettingRow label="Starts at" value={n.quietHours.from} onPress={() => setPicking('from')} />
          )}
          {n.quietHours.enabled && <SettingRow label="Ends at" value={n.quietHours.to} onPress={() => setPicking('to')} />}
        </SettingsSection>

        <SettingsSection title="Email">
          <SettingRow
            label="New sign-in alerts"
            description="Email me when my account signs in on a new phone"
            switchValue={settings.signInAlerts}
            onSwitch={(next) => save({ signInAlerts: next })}
          />
          <SettingRow
            icon="lock-closed-outline"
            label="Security emails"
            description="Verification codes are always sent."
            value="Always on"
          />
        </SettingsSection>

        <Text style={styles.note}>
          Your choices are saved now. Alerts on your phone will follow them once push notifications are added to
          SafeVoice.
        </Text>
      </ScrollView>

      <ChoiceDialog
        visible={picking !== null}
        title={picking === 'from' ? 'Quiet hours start at' : 'Quiet hours end at'}
        options={TIMES}
        selected={picking === 'to' ? n.quietHours.to : n.quietHours.from}
        onSelect={(time) => {
          const key = picking;
          setPicking(null);
          if (key) save({ notifications: { quietHours: { [key]: time } } });
        }}
        onCancel={() => setPicking(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.white },
  content: { padding: Spacing.four, gap: Spacing.four },
  loading: { marginTop: Spacing.six },
  error: { ...Type.bodySm, color: Brand.error },
  note: { ...Type.bodySm, color: Brand.textMuted, textAlign: 'center' },
});
