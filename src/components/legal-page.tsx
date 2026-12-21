import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthHeader } from '@/components/auth-header';
import type { LegalDocument } from '@/constants/legal';
import { Brand, Radius, Spacing, Type } from '@/constants/theme';

/** Displays a legal text (Terms of Use, Privacy Policy) from src/constants/legal.ts. */
export function LegalPage({ document }: { document: LegalDocument }) {
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <AuthHeader showPrivacyBadge />

        <View style={styles.heading}>
          <Text style={styles.title} accessibilityRole="header">
            {document.title}
          </Text>
          <Text style={styles.updated}>Last updated: {document.lastUpdated}</Text>
        </View>

        <View style={styles.intro}>
          <Text style={styles.introText}>{document.intro}</Text>
        </View>

        {document.sections.map((section) => (
          <View key={section.heading} style={styles.section}>
            <Text style={styles.sectionTitle} accessibilityRole="header">
              {section.heading}
            </Text>
            {section.paragraphs?.map((paragraph) => (
              <Text key={paragraph} style={styles.paragraph}>
                {paragraph}
              </Text>
            ))}
            {section.bullets?.map((bullet) => (
              <View key={bullet} style={styles.bulletRow}>
                <View style={styles.dot} />
                <Text style={styles.bulletText}>{bullet}</Text>
              </View>
            ))}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.white },
  content: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.six,
    gap: Spacing.four,
  },
  heading: { gap: Spacing.one },
  title: { ...Type.displayMobile, color: Brand.text },
  updated: { ...Type.bodySm, color: Brand.textMuted },
  intro: { backgroundColor: Brand.surfaceTint, borderRadius: Radius.field, padding: Spacing.three },
  introText: { ...Type.bodyMd, color: Brand.text },
  section: { gap: Spacing.two },
  sectionTitle: { ...Type.titleMd, color: Brand.text },
  paragraph: { ...Type.bodyMd, color: Brand.textMuted },
  bulletRow: { flexDirection: 'row', gap: 10, paddingRight: Spacing.two },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Brand.primary, marginTop: 8 },
  bulletText: { ...Type.bodyMd, flex: 1, color: Brand.textMuted },
});
