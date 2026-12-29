/**
 * The list behind the bell of the Home tab: comments on my posts and new posts near me.
 * (The page /notifications is the one with the choices, opened from the Profile tab.)
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NotificationRow } from '@/components/notification-row';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Brand, Spacing, Type } from '@/constants/theme';
import { ApiError } from '@/services/api-client';
import { listNotifications, markNotificationsSeen, type AppNotification } from '@/services/notifications-service';

export default function ActivityScreen() {
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [error, setError] = useState<string>();
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError(undefined);
    try {
      const list = await listNotifications();
      setItems(list.items); // the new ones stay marked while the page is open
      if (list.unreadCount > 0) markNotificationsSeen(list.checkedAt).catch(() => {}); // they just stay unread
    } catch (problem) {
      setError(problem instanceof ApiError ? problem.message : 'Something went wrong. Please try again.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <FlatList
        data={items ?? []}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <NotificationRow
            notification={item}
            onOpen={(id) => router.push({ pathname: '/post/[id]', params: { id } })}
          />
        )}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[Brand.primary]} tintColor={Brand.primary} />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <PageHeader title="Notifications" />
            {!!error && (
              <View style={styles.problem}>
                <Text style={styles.error}>{error}</Text>
                <Button title="Try again" variant="outline" onPress={load} />
              </View>
            )}
          </View>
        }
        ListEmptyComponent={
          items ? (
            <View style={styles.empty}>
              <Ionicons name="notifications-outline" size={32} color={Brand.primary} />
              <Text style={styles.emptyTitle}>Nothing new</Text>
              <Text style={styles.emptyText}>Comments on your posts and new posts in your neighbourhood appear here.</Text>
            </View>
          ) : error ? undefined : (
            <ActivityIndicator color={Brand.primary} style={styles.loading} />
          )
        }
        ListFooterComponent={
          items ? (
            <Button title="Choose what I receive" variant="outline" onPress={() => router.push('/notifications')} />
          ) : undefined
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.white },
  content: { flexGrow: 1, padding: Spacing.four, gap: 12 },
  header: { gap: Spacing.three, marginBottom: Spacing.one },
  problem: { gap: 12 },
  error: { ...Type.bodyMd, color: Brand.error },
  loading: { marginTop: Spacing.five },
  empty: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.five },
  emptyTitle: { ...Type.titleLg, color: Brand.text },
  emptyText: { ...Type.bodyMd, color: Brand.textMuted, textAlign: 'center' },
});
