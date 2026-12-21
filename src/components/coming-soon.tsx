import Ionicons from '@expo/vector-icons/Ionicons';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PageHeader } from '@/components/page-header';
import type { IconName } from '@/components/ui/text-field';
import { Brand, Spacing, Type } from '@/constants/theme';

type Props = {
  title: string;
  icon: IconName;
  description: string;
  /** false for tab screens (no back button). */
  showBack?: boolean;
};

/** TEMPORARY page for features a teammate will build. Replace the whole file when you do. */
export function ComingSoon({ title, icon, description, showBack = true }: Props) {
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        {showBack ? <PageHeader title={title} /> : <Text style={styles.tabTitle}>{title}</Text>}
        <View style={styles.box}>
          <View style={styles.icon}>
            <Ionicons name={icon} size={32} color={Brand.primary} />
          </View>
          <Text style={styles.soon}>Coming soon</Text>
          <Text style={styles.description}>{description}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.white },
  content: { padding: Spacing.four, gap: Spacing.five, flexGrow: 1 },
  tabTitle: { ...Type.headlineMd, color: Brand.text },
  box: { alignItems: 'center', gap: Spacing.three, paddingTop: Spacing.six, paddingHorizontal: Spacing.four },
  icon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Brand.surfaceTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  soon: { ...Type.titleLg, color: Brand.text },
  description: { ...Type.bodyMd, color: Brand.textMuted, textAlign: 'center' },
});
