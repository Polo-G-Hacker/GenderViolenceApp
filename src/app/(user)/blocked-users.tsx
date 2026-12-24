/**
 * Profile tab > Blocked users (Stitch "Blocked users": list, Unblock pop-up, empty state).
 * People are blocked from a chat or a post (teammates call blockUser() from services/block-service.ts).
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PageHeader } from '@/components/page-header';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Brand, Radius, Spacing, Type } from '@/constants/theme';
import { ApiError } from '@/services/api-client';
import { blockedOn, listBlockedUsers, unblockUser, type BlockedUser } from '@/services/block-service';
import { initials } from '@/services/profile-service';

export default function BlockedUsersScreen() {
  const [people, setPeople] = useState<BlockedUser[] | null>(null);
  const [error, setError] = useState<string>();
  const [unblocking, setUnblocking] = useState<BlockedUser | null>(null);
  const [sending, setSending] = useState(false);

  useFocusEffect(
    useCallback(() => {
      listBlockedUsers()
        .then((list) => {
          setPeople(list);
          setError(undefined);
        })
        .catch(() => setError("We couldn't load your blocked users. Check your connection and try again."));
    }, []),
  );

  async function confirmUnblock() {
    if (!unblocking) return;
    setSending(true);
    try {
      await unblockUser(unblocking.uid);
      setPeople((current) => current?.filter((person) => person.uid !== unblocking.uid) ?? null);
      setUnblocking(null);
    } catch (problem) {
      setUnblocking(null);
      setError(problem instanceof ApiError ? problem.message : 'Something went wrong. Please try again.');
    } finally {
      setSending(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <PageHeader title="Blocked users" />
        <Text style={styles.intro}>
          Blocked users can&apos;t message you or see your profile. They won&apos;t be told that you blocked them.
        </Text>

        {!!error && <Text style={styles.error}>{error}</Text>}

        {people === null ? (
          !error && <ActivityIndicator color={Brand.primary} style={styles.loading} />
        ) : people.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Ionicons name="ban-outline" size={28} color={Brand.primary} />
            </View>
            <Text style={styles.emptyTitle}>No blocked users</Text>
            <Text style={styles.emptyText}>When you block someone from a chat or post, they&apos;ll appear here.</Text>
          </View>
        ) : (
          people.map((person) => (
            <View key={person.uid} style={styles.card}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials(person.displayName)}</Text>
              </View>
              <View style={styles.texts}>
                <Text style={styles.name}>{person.displayName}</Text>
                {!!person.blockedAt && <Text style={styles.date}>Blocked on {blockedOn(person.blockedAt)}</Text>}
              </View>
              <Pressable
                onPress={() => setUnblocking(person)}
                accessibilityRole="button"
                accessibilityLabel={`Unblock ${person.displayName}`}
                style={({ pressed }) => [styles.unblock, pressed && styles.unblockPressed]}>
                <Text style={styles.unblockText}>Unblock</Text>
              </Pressable>
            </View>
          ))
        )}
      </ScrollView>

      <ConfirmDialog
        visible={unblocking !== null}
        title={`Unblock ${unblocking?.displayName ?? ''}?`}
        message={`${unblocking?.displayName ?? 'This member'} will be able to message you and see your profile again.`}
        confirmLabel="Unblock"
        loading={sending}
        onConfirm={confirmUnblock}
        onCancel={() => setUnblocking(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.white },
  content: { flexGrow: 1, padding: Spacing.four, gap: 12 },
  intro: { ...Type.bodySm, color: Brand.textMuted, marginBottom: Spacing.two },
  loading: { marginTop: Spacing.six },
  error: { ...Type.bodySm, color: Brand.error },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: Spacing.three,
    borderRadius: Radius.button,
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: Brand.white,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Brand.surfaceTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { ...Type.labelMd, color: Brand.primary },
  texts: { flex: 1, gap: 2 },
  name: { ...Type.titleMd, color: Brand.text },
  date: { ...Type.bodySm, color: Brand.textMuted },
  unblock: {
    borderWidth: 1,
    borderColor: Brand.primary,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  unblockPressed: { backgroundColor: Brand.surfaceTint },
  unblockText: { ...Type.labelMd, color: Brand.primary },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.two, paddingBottom: Spacing.six },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Brand.surfaceTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.one,
  },
  emptyTitle: { ...Type.titleLg, color: Brand.text },
  emptyText: { ...Type.bodyMd, color: Brand.textMuted, textAlign: 'center', maxWidth: 280 },
});
