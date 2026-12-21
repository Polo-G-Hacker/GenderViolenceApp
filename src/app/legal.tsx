import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MenuList } from '@/components/menu-list';
import { PageHeader } from '@/components/page-header';
import { Brand, Spacing } from '@/constants/theme';

/** "Terms and policy" from the Profile tab: opens one of the two legal pages. */
export default function LegalScreen() {
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <PageHeader title="Terms and policy" />
      <MenuList
        items={[
          { icon: 'document-text-outline', label: 'Terms of Use', onPress: () => router.push('/terms') },
          { icon: 'lock-closed-outline', label: 'Privacy Policy', onPress: () => router.push('/privacy') },
        ]}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.white, padding: Spacing.four, gap: Spacing.four },
});
