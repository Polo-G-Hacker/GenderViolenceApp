import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MenuList } from '@/components/menu-list';
import type { IconName } from '@/components/ui/text-field';
import { Brand, Radius, Shadow, Spacing, Type } from '@/constants/theme';
import { signOut } from '@/services/auth-service';
import { formatPhone, getMyProfile, initials, type Profile } from '@/services/profile-service';

/** The admin Profile tab, from the Stitch "Admin Profile" design. */
export default function AdminProfileTab() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState<string>();

  // Reload every time the tab is shown, e.g. after saving "Edit profile".
  useFocusEffect(
    useCallback(() => {
      getMyProfile()
        .then((next) => {
          setProfile(next);
          setError(undefined);
        })
        .catch(() => setError("We couldn't load your profile. Check your connection."));
    }, []),
  );

  function confirmLogOut() {
    if (Platform.OS === 'web') {
      signOut();
      return;
    }
    Alert.alert('Log out?', 'You will need your email and password to sign in again.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: () => signOut() },
    ]);
  }

  const details: { icon: IconName; label: string; value: string }[] = profile
    ? [
        { icon: 'mail-outline', label: 'Email', value: profile.email },
        { icon: 'call-outline', label: 'Phone', value: formatPhone(profile.phone) },
        { icon: 'location-outline', label: 'Assigned area', value: `${profile.neighbourhood}, ${profile.city}` },
      ]
    : [];

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={styles.avatar}>
            {profile ? (
              <Text style={styles.avatarText}>{initials(profile.fullName)}</Text>
            ) : (
              <ActivityIndicator color={Brand.primary} />
            )}
          </View>
          <Text style={styles.name} accessibilityRole="header">
            {profile?.fullName ?? ' '}
          </Text>
          {/* One admin role in version 1 (a "super admin" role is a future improvement). */}
          <View style={styles.roleBadge}>
            <Text style={styles.roleText}>Administrator</Text>
          </View>
          {!!error && <Text style={styles.error}>{error}</Text>}
        </View>

        {!!profile && (
          <View style={styles.detailsCard}>
            {details.map((row, index) => (
              <View key={row.label} style={[styles.detailRow, index > 0 && styles.divider]}>
                <Ionicons name={row.icon} size={18} color={Brand.textMuted} />
                <Text style={styles.detailLabel}>{row.label}</Text>
                <Text style={styles.detailValue} numberOfLines={1}>
                  {row.value}
                </Text>
              </View>
            ))}
          </View>
        )}

        <Pressable
          onPress={() => router.push('/edit-profile')}
          disabled={!profile}
          accessibilityRole="button"
          style={({ pressed }) => [styles.editButton, pressed && styles.editPressed, !profile && styles.dim]}>
          <Text style={styles.editText}>Edit profile</Text>
        </Pressable>

        <MenuList
          items={[
            { icon: 'key-outline', label: 'Change password', onPress: () => router.push('/change-password') },
            {
              icon: 'shield-checkmark-outline',
              label: 'Two-factor authentication',
              highlight: true,
              badge: 'On',
              onPress: () => router.push('/two-factor'),
            },
            { icon: 'notifications-outline', label: 'Notification preferences', onPress: () => router.push('/admin-notifications') },
            { icon: 'time-outline', label: 'My recent actions', onPress: () => router.push('/my-actions') },
          ]}
        />

        <MenuList items={[{ icon: 'log-out-outline', label: 'Log out', danger: true, action: true, onPress: confirmLogOut }]} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.white },
  content: { padding: Spacing.four, gap: Spacing.four },
  header: { alignItems: 'center', gap: Spacing.two },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Brand.surfaceTint,
    borderWidth: 2,
    borderColor: Brand.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Brand.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 2,
  },
  avatarText: { ...Type.headlineMd, color: Brand.primary },
  name: { ...Type.headlineMd, color: Brand.text, textAlign: 'center' },
  roleBadge: {
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: Brand.primary,
  },
  roleText: { ...Type.labelSm, color: Brand.white },
  error: { ...Type.bodySm, color: Brand.error, textAlign: 'center' },
  detailsCard: {
    borderRadius: Radius.button,
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: Brand.white,
    ...Shadow.soft,
  },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: Spacing.three, paddingVertical: 14 },
  divider: { borderTopWidth: 1, borderTopColor: Brand.border },
  detailLabel: { ...Type.bodyMd, color: Brand.textMuted },
  detailValue: { ...Type.labelMd, flex: 1, color: Brand.text, textAlign: 'right' },
  editButton: {
    alignSelf: 'center',
    minHeight: 44,
    paddingHorizontal: Spacing.four,
    justifyContent: 'center',
    borderRadius: Radius.button,
    borderWidth: 1.5,
    borderColor: Brand.primary,
    backgroundColor: Brand.white,
  },
  editPressed: { backgroundColor: Brand.surfaceTint },
  editText: { ...Type.labelMd, color: Brand.primary },
  dim: { opacity: 0.5 },
});
