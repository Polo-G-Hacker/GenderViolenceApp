import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MenuList } from '@/components/menu-list';
import { Brand, Radius, Shadow, Spacing, Type } from '@/constants/theme';
import { signOut } from '@/services/auth-service';
import { getMyProfile, initials, memberSince, type Profile } from '@/services/profile-service';

type PostTab = 'mine' | 'saved';

export default function ProfileTab() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState<string>();
  const [tab, setTab] = useState<PostTab>('mine');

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

  // TODO(posts teammate): replace with the real counts from Firestore.
  const stats = [
    { label: 'Posts', value: 0 },
    { label: 'Comments', value: 0 },
    { label: 'Supports', value: 0 },
  ];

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
          <View style={styles.nameBlock}>
            <Text style={styles.name} accessibilityRole="header">
              {profile?.fullName ?? ' '}
            </Text>
            {!!profile?.createdAt && <Text style={styles.muted}>Member since {memberSince(profile.createdAt)}</Text>}
            {!!profile && (
              <View style={styles.area}>
                <Ionicons name="location-outline" size={14} color={Brand.primary} />
                <Text style={styles.areaText}>
                  {profile.neighbourhood}, {profile.city}
                </Text>
              </View>
            )}
          </View>
          <Pressable
            onPress={() => router.push('/edit-profile')}
            disabled={!profile}
            accessibilityRole="button"
            style={({ pressed }) => [styles.editButton, pressed && styles.editPressed, !profile && styles.dim]}>
            <Text style={styles.editText}>Edit profile</Text>
          </Pressable>
          {!!error && <Text style={styles.error}>{error}</Text>}
        </View>

        <View style={styles.stats} accessibilityLabel="Community activity summary">
          {stats.map((stat, index) => (
            <View key={stat.label} style={[styles.stat, index > 0 && styles.statDivider]}>
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text style={styles.muted}>{stat.label}</Text>
            </View>
          ))}
        </View>

        <View style={styles.postsSection}>
          <View style={styles.segment} accessibilityRole="tablist">
            {(['mine', 'saved'] as const).map((value) => (
              <Pressable
                key={value}
                onPress={() => setTab(value)}
                accessibilityRole="tab"
                accessibilityState={{ selected: tab === value }}
                style={[styles.segmentButton, tab === value && styles.segmentActive]}>
                <Text style={[styles.segmentText, tab === value && styles.segmentTextActive]}>
                  {value === 'mine' ? 'My posts' : 'Saved'}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* TODO(posts teammate): list the user's posts / saved posts here. */}
          <View style={styles.empty}>
            <Ionicons name={tab === 'mine' ? 'create-outline' : 'bookmark-outline'} size={22} color={Brand.textMuted} />
            <Text style={styles.emptyText}>
              {tab === 'mine' ? "You haven't posted anything yet." : 'Posts you save will appear here.'}
            </Text>
          </View>
        </View>

        <MenuList
          items={[
            { icon: 'shield-outline', label: 'Privacy and anonymity', highlight: true, onPress: () => router.push('/privacy-settings') },
            { icon: 'notifications-outline', label: 'Notifications', onPress: () => router.push('/notifications') },
            { icon: 'ban-outline', label: 'Blocked users', onPress: () => router.push('/blocked-users') },
            { icon: 'help-circle-outline', label: 'Help and support', onPress: () => router.push('/help') },
            { icon: 'document-text-outline', label: 'Terms and policy', onPress: () => router.push('/legal') },
            { icon: 'log-out-outline', label: 'Log out', danger: true, action: true, onPress: confirmLogOut },
          ]}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.white },
  content: { paddingHorizontal: Spacing.four, paddingVertical: Spacing.four, gap: Spacing.four },
  header: { alignItems: 'center', gap: 12 },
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
  nameBlock: { alignItems: 'center', gap: Spacing.one },
  name: { ...Type.headlineMd, color: Brand.text, textAlign: 'center' },
  muted: { ...Type.bodySm, color: Brand.textMuted },
  area: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  areaText: { ...Type.bodySm, color: Brand.text },
  editButton: {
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
  error: { ...Type.bodySm, color: Brand.error, textAlign: 'center' },
  stats: {
    flexDirection: 'row',
    borderRadius: Radius.button,
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: Brand.white,
    paddingVertical: Spacing.three,
    ...Shadow.soft,
  },
  stat: { flex: 1, alignItems: 'center', gap: Spacing.one },
  statDivider: { borderLeftWidth: 1, borderLeftColor: Brand.border },
  statValue: { ...Type.titleLg, color: Brand.text },
  postsSection: { gap: 12 },
  segment: {
    flexDirection: 'row',
    gap: Spacing.two,
    padding: Spacing.one,
    borderRadius: Radius.button,
    backgroundColor: Brand.surfaceSubtle,
  },
  segmentButton: { flex: 1, alignItems: 'center', paddingVertical: Spacing.two, borderRadius: Radius.sm },
  segmentActive: { backgroundColor: Brand.white, ...Shadow.soft },
  segmentText: { ...Type.labelMd, color: Brand.textMuted },
  segmentTextActive: { color: Brand.primary },
  empty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: Spacing.three,
    borderRadius: Radius.button,
    borderWidth: 1,
    borderColor: Brand.border,
    borderStyle: 'dashed',
  },
  emptyText: { ...Type.bodyMd, flex: 1, color: Brand.textMuted },
});
