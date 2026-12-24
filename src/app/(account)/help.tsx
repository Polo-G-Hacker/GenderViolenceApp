import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MenuList } from '@/components/menu-list';
import { PageHeader } from '@/components/page-header';
import { Brand, Radius, Spacing, Type } from '@/constants/theme';

const SUPPORT_EMAIL = 'safevoice57@gmail.com';

export default function HelpScreen() {
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <PageHeader title="Help and support" />

        <View style={styles.urgent}>
          <Text style={styles.urgentTitle}>In danger right now?</Text>
          <Text style={styles.urgentText}>
            SafeVoice does not replace the emergency services. Tap a number to call.
          </Text>
        </View>

        <MenuList
          items={[
            { icon: 'shield-outline', label: 'Police — 117', highlight: true, onPress: () => Linking.openURL('tel:117') },
            { icon: 'flame-outline', label: 'Fire brigade — 118', highlight: true, onPress: () => Linking.openURL('tel:118') },
            { icon: 'medkit-outline', label: 'Ambulance (SAMU) — 119', highlight: true, onPress: () => Linking.openURL('tel:119') },
          ]}
        />

        <Text style={styles.sectionTitle}>Contact SafeVoice</Text>
        <MenuList
          items={[
            {
              icon: 'mail-outline',
              label: SUPPORT_EMAIL,
              onPress: () => Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=SafeVoice%20support`),
            },
          ]}
        />
        <Text style={styles.note}>
          To change your email address, write to us from the email of your account. To delete your account, go to Profile, then Privacy and security.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.white },
  content: { padding: Spacing.four, gap: Spacing.four },
  urgent: { backgroundColor: Brand.surfaceTint, borderRadius: Radius.field, padding: Spacing.three, gap: Spacing.one },
  urgentTitle: { ...Type.titleMd, color: Brand.primary },
  urgentText: { ...Type.bodyMd, color: Brand.text },
  sectionTitle: { ...Type.titleMd, color: Brand.text, marginTop: Spacing.two },
  note: { ...Type.bodySm, color: Brand.textMuted },
});
