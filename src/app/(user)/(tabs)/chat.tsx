/** Chat tab (Stitch "Messages"): my private conversations, most recent first. */
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, AppState, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ConversationRow } from '@/components/conversation-row';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { Brand, Spacing, Type } from '@/constants/theme';
import { setUnreadMessages } from '@/hooks/use-unread-messages';
import { ApiError } from '@/services/api-client';
import { listConversations, type ConversationSummary } from '@/services/chat-service';

/** New messages are asked for this often while the list is on screen. */
const CHECK_EVERY_MS = 15_000;

export default function ChatTab() {
  const [conversations, setConversations] = useState<ConversationSummary[] | null>(null);
  const [error, setError] = useState<string>();
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    try {
      const list = await listConversations();
      setConversations(list);
      setUnreadMessages(list.reduce((sum, { unreadCount }) => sum + unreadCount, 0));
      setError(undefined);
    } catch (problem) {
      setError(problem instanceof ApiError ? problem.message : 'Something went wrong. Please try again.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      const timer = setInterval(() => {
        if (AppState.currentState === 'active') load();
      }, CHECK_EVERY_MS);
      return () => clearInterval(timer);
    }, [load]),
  );

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  const wanted = search.trim().toLowerCase();
  const shown = conversations?.filter(
    ({ other, lastMessage }) =>
      other.displayName.toLowerCase().includes(wanted) || lastMessage.text.toLowerCase().includes(wanted),
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title} accessibilityRole="header">
            Messages
          </Text>
          <View style={styles.private}>
            <Ionicons name="lock-closed-outline" size={14} color={Brand.primary} />
            <Text style={styles.privateText}>Messages are private</Text>
          </View>
        </View>
        {!!conversations?.length && (
          <TextField
            label="Search conversations"
            icon="search-outline"
            placeholder="A name or the last message"
            value={search}
            onChangeText={setSearch}
            autoCorrect={false}
          />
        )}
      </View>

      <FlatList
        data={shown ?? []}
        keyExtractor={(conversation) => conversation.id}
        renderItem={({ item }) => (
          <ConversationRow
            conversation={item}
            onOpen={(id) => router.push({ pathname: '/conversation/[id]', params: { id } })}
          />
        )}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[Brand.primary]} tintColor={Brand.primary} />
        }
        ListHeaderComponent={
          error ? (
            <View style={styles.problem}>
              <Text style={styles.error}>{error}</Text>
              <Button title="Try again" variant="outline" onPress={load} />
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          conversations?.length ? (
            <Text style={styles.emptyText}>{`No conversation found for "${search.trim()}".`}</Text>
          ) : conversations ? (
            <View style={styles.empty}>
              <Ionicons name="chatbubbles-outline" size={32} color={Brand.primary} />
              <Text style={styles.emptyTitle}>No messages yet</Text>
              <Text style={styles.emptyText}>
                To write to someone, open the menu of their post in Home and choose &quot;Chat privately&quot;.
              </Text>
            </View>
          ) : error ? undefined : (
            <ActivityIndicator color={Brand.primary} style={styles.loading} />
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.white },
  header: {
    gap: Spacing.three,
    padding: Spacing.four,
    paddingBottom: Spacing.three,
    borderBottomWidth: 1,
    borderBottomColor: Brand.border,
  },
  title: { ...Type.headlineMd, color: Brand.text },
  private: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  privateText: { ...Type.bodySm, color: Brand.textMuted },
  list: { flexGrow: 1, padding: Spacing.four, paddingTop: Spacing.three, gap: 12 },
  problem: { gap: 12 },
  error: { ...Type.bodyMd, color: Brand.error },
  loading: { marginTop: Spacing.five },
  empty: { alignItems: 'center', gap: Spacing.two, paddingTop: Spacing.five },
  emptyTitle: { ...Type.titleLg, color: Brand.text },
  emptyText: { ...Type.bodyMd, color: Brand.textMuted, textAlign: 'center' },
});
