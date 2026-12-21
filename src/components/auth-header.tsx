import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand, Radius, Shadow, Spacing, Type } from '@/constants/theme';

type AuthHeaderProps = {
  /** Shows the "Private & encrypted" badge on the right. */
  showPrivacyBadge?: boolean;
};

/** Back button (top left) and optional privacy badge (top right), as on the Stitch screens. */
export function AuthHeader({ showPrivacyBadge = false }: AuthHeaderProps) {
  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/welcome'))}
        accessibilityRole="button"
        accessibilityLabel="Go back"
        hitSlop={8}
        style={({ pressed }) => [styles.back, pressed && styles.backPressed]}>
        <Ionicons name="arrow-back" size={20} color={Brand.text} />
      </Pressable>

      {showPrivacyBadge && (
        <View style={styles.badge}>
          <Ionicons name="shield-checkmark" size={14} color={Brand.primary} />
          <Text style={styles.badgeText}>Private & encrypted</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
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
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: 12,
    paddingVertical: Spacing.one,
    borderRadius: 999,
    backgroundColor: Brand.surfaceTint,
  },
  badgeText: { ...Type.labelSm, color: Brand.primary },
});
