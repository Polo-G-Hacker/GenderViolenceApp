import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand, Radius, Shadow, Spacing, Type } from '@/constants/theme';
import type { PostTab } from '@/hooks/use-my-posts';

const LABELS: Record<PostTab, string> = { mine: 'My posts', saved: 'Saved' };

/** The "My posts / Saved" switch (Stitch "Profile"). */
export function PostTabs({ tab, onChange }: { tab: PostTab; onChange: (tab: PostTab) => void }) {
  return (
    <View style={styles.segment} accessibilityRole="tablist">
      {(['mine', 'saved'] as const).map((value) => (
        <Pressable
          key={value}
          onPress={() => onChange(value)}
          accessibilityRole="tab"
          accessibilityState={{ selected: tab === value }}
          style={[styles.button, tab === value && styles.active]}>
          <Text style={[styles.text, tab === value && styles.textActive]}>{LABELS[value]}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  segment: {
    flexDirection: 'row',
    gap: Spacing.two,
    padding: Spacing.one,
    borderRadius: Radius.button,
    backgroundColor: Brand.surfaceSubtle,
  },
  button: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.sm },
  active: { backgroundColor: Brand.white, ...Shadow.soft },
  text: { ...Type.labelMd, color: Brand.textMuted },
  textActive: { color: Brand.primary },
});
