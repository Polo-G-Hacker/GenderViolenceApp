import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand, Radius, Shadow, Spacing, Type } from '@/constants/theme';

/** Back button + page title, for pages opened from a tab (Edit profile, Help...). */
export function PageHeader({ title }: { title: string }) {
  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel="Go back"
        hitSlop={8}
        style={({ pressed }) => [styles.back, pressed && styles.backPressed]}>
        <Ionicons name="arrow-back" size={20} color={Brand.text} />
      </Pressable>
      <Text style={styles.title} accessibilityRole="header" numberOfLines={2}>
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  back: {
    width: 44,
    height: 44,
    borderRadius: Radius.button,
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: Brand.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadow.soft,
  },
  backPressed: { backgroundColor: Brand.surfaceTint },
  title: { ...Type.headlineMd, flex: 1, color: Brand.text },
});
