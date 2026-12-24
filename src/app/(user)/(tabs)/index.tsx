/** Home tab: the community feed (Stitch "Home"), with an area picker, category chips and post menus. */
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PostCard } from '@/components/post-card';
import { SafeVoiceLogo } from '@/components/safevoice-logo';
import { ActionSheet, type SheetAction } from '@/components/ui/action-sheet';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { ChoiceDialog, ConfirmDialog } from '@/components/ui/dialog';
import { CITIES } from '@/constants/areas';
import { POST_CATEGORIES, type PostCategory } from '@/constants/posts';
import { Brand, Spacing, Type } from '@/constants/theme';
import { useFeed } from '@/hooks/use-feed';
import { ApiError } from '@/services/api-client';
import { blockUser } from '@/services/block-service';
import { deletePost, type FeedFilters, type Post } from '@/services/posts-service';
import { getMyProfile } from '@/services/profile-service';

const EVERYWHERE = 'everywhere';

type Area = { city: string; neighbourhood: string };
type Chosen = 'all' | 'near' | PostCategory;
/** What is open on top of the feed for one post. */
type PostAction = { step: 'menu' | 'delete' | 'block'; post: Post };

export default function HomeTab() {
  /** undefined: loading. null: unknown, so the feed shows every area. */
  const [home, setHome] = useState<Area | null>();
  /** The city chosen in the picker; undefined means "my city". */
  const [picked, setPicked] = useState<string>();
  const [choosingArea, setChoosingArea] = useState(false);
  const [chosen, setChosen] = useState<Chosen>('all');
  const [action, setAction] = useState<PostAction | null>(null);
  const [sending, setSending] = useState(false);
  const [actionError, setActionError] = useState<string>();

  useEffect(() => {
    getMyProfile()
      .then(({ city, neighbourhood }) => setHome({ city, neighbourhood }))
      .catch(() => setHome(null));
  }, []);

  const city = picked ?? home?.city ?? EVERYWHERE;
  const feed = useFeed(home === undefined ? null : filtersFor(chosen, city, home));

  const near = chosen === 'near' && home;
  const areaLabel = near ? `${home.neighbourhood}, ${home.city}` : cityLabel(city);
  const cities = home?.city && !CITIES.includes(home.city) ? [home.city, ...CITIES] : CITIES;

  function pickArea(next: string) {
    setPicked(next);
    if (chosen === 'near') setChosen('all'); // "Near me" is always my own neighbourhood
    setChoosingArea(false);
  }

  function closeAction() {
    setAction(null);
    setActionError(undefined);
  }

  async function runAction() {
    if (!action) return;
    setSending(true);
    setActionError(undefined);
    try {
      if (action.step === 'delete') await deletePost(action.post.id);
      else await blockUser(action.post.author.uid);
      closeAction();
      feed.load();
    } catch (problem) {
      setActionError(problem instanceof ApiError ? problem.message : 'Something went wrong. Please try again.');
    } finally {
      setSending(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.padded}>
          <SafeVoiceLogo />
          <Pressable
            onPress={() => setChoosingArea(true)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Area: ${areaLabel}. Change`}
            style={styles.area}>
            <Ionicons name="location" size={16} color={Brand.primary} />
            <Text style={styles.areaText}>{home === undefined ? ' ' : areaLabel}</Text>
            <Ionicons name="chevron-down" size={16} color={Brand.textMuted} />
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label="All" selected={chosen === 'all'} onPress={() => setChosen('all')} />
          {!!home && <Chip label="Near me" selected={chosen === 'near'} onPress={() => setChosen('near')} />}
          {POST_CATEGORIES.map(({ value, filter }) => (
            <Chip key={value} label={filter} selected={chosen === value} onPress={() => setChosen(value)} />
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={feed.posts ?? []}
        keyExtractor={(post) => post.id}
        renderItem={({ item }) => <PostCard post={item} onMenu={(post) => setAction({ step: 'menu', post })} />}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={feed.refreshing} onRefresh={feed.refresh} colors={[Brand.primary]} tintColor={Brand.primary} />
        }
        onEndReached={feed.loadMore}
        onEndReachedThreshold={0.5}
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <Text style={styles.heading} accessibilityRole="header">
              Community feed
            </Text>
            {!!feed.error && (
              <View style={styles.problem}>
                <Text style={styles.error}>{feed.error}</Text>
                <Button title="Try again" variant="outline" onPress={feed.load} />
              </View>
            )}
          </View>
        }
        ListEmptyComponent={
          feed.posts ? (
            <View style={styles.empty}>
              <Ionicons name="newspaper-outline" size={32} color={Brand.primary} />
              <Text style={styles.emptyTitle}>No posts here yet</Text>
              <Text style={styles.emptyText}>Try another area or category, or share what you know with the + button.</Text>
              {(near || city !== EVERYWHERE) && (
                <Button title="Show all of Cameroon" variant="outline" onPress={() => pickArea(EVERYWHERE)} />
              )}
            </View>
          ) : feed.error ? undefined : (
            <ActivityIndicator color={Brand.primary} style={styles.loading} />
          )
        }
        ListFooterComponent={feed.loadingMore ? <ActivityIndicator color={Brand.primary} /> : undefined}
      />

      <Pressable
        onPress={() => router.push('/new-post')}
        accessibilityRole="button"
        accessibilityLabel="Share information"
        style={({ pressed }) => [styles.add, pressed && styles.addPressed]}>
        <Ionicons name="add" size={28} color={Brand.white} />
      </Pressable>

      <ChoiceDialog
        visible={choosingArea}
        title="Show posts from"
        options={[EVERYWHERE, ...cities].map((value) => ({
          value,
          label: cityLabel(value),
          description: value === home?.city ? 'My city' : undefined,
        }))}
        selected={city}
        onSelect={pickArea}
        onCancel={() => setChoosingArea(false)}
      />

      <ActionSheet
        visible={action?.step === 'menu'}
        actions={action ? menuFor(action.post, setAction) : []}
        onCancel={closeAction}
      />
      <ConfirmDialog
        visible={action?.step === 'delete'}
        icon="trash-outline"
        title="Delete this post?"
        message="It will disappear from the community feed. This cannot be undone."
        confirmLabel="Delete"
        loading={sending}
        error={actionError}
        onConfirm={runAction}
        onCancel={closeAction}
      />
      <ConfirmDialog
        visible={action?.step === 'block'}
        icon="ban-outline"
        title={`Block ${action?.post.author.displayName ?? ''}?`}
        message="You won't see each other's posts, and they won't be told. You can unblock them from your profile."
        confirmLabel="Block"
        loading={sending}
        error={actionError}
        onConfirm={runAction}
        onCancel={closeAction}
      />
    </SafeAreaView>
  );
}

function filtersFor(chosen: Chosen, city: string, home: Area | null): FeedFilters {
  if (chosen === 'near' && home) return { city: home.city, neighbourhood: home.neighbourhood };
  return {
    city: city === EVERYWHERE ? undefined : city,
    category: chosen === 'all' || chosen === 'near' ? undefined : chosen,
  };
}

function cityLabel(city: string) {
  return city === EVERYWHERE ? 'All of Cameroon' : city;
}

/** TODO: "Chat privately" and "Report post" (Stitch) come with the chat and reporting features. */
function menuFor(post: Post, open: (action: PostAction | null) => void): SheetAction[] {
  if (!post.isMine) {
    return [
      { icon: 'ban-outline', label: `Block ${post.author.displayName}`, danger: true, onPress: () => open({ step: 'block', post }) },
    ];
  }
  return [
    {
      icon: 'create-outline',
      label: 'Edit post',
      onPress: () => {
        open(null);
        router.push({ pathname: '/new-post', params: { id: post.id } });
      },
    },
    { icon: 'trash-outline', label: 'Delete post', danger: true, onPress: () => open({ step: 'delete', post }) },
  ];
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.white },
  header: { borderBottomWidth: 1, borderBottomColor: Brand.border },
  padded: { paddingHorizontal: Spacing.four, paddingTop: Spacing.three, gap: 12 },
  area: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: Spacing.one },
  areaText: { ...Type.labelMd, color: Brand.text },
  chips: { paddingHorizontal: Spacing.four, paddingVertical: 12, gap: Spacing.two },
  list: { flexGrow: 1, paddingHorizontal: Spacing.four, paddingTop: Spacing.three, paddingBottom: 96, gap: Spacing.three },
  listHeader: { gap: Spacing.three },
  heading: { ...Type.titleLg, color: Brand.text },
  problem: { gap: 12 },
  error: { ...Type.bodyMd, color: Brand.error },
  loading: { marginTop: Spacing.five },
  empty: { alignItems: 'center', gap: Spacing.two, paddingTop: Spacing.five },
  emptyTitle: { ...Type.titleLg, color: Brand.text },
  emptyText: { ...Type.bodyMd, color: Brand.textMuted, textAlign: 'center', marginBottom: Spacing.two },
  add: {
    position: 'absolute',
    right: Spacing.four,
    bottom: Spacing.three,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Brand.primary,
    // Stitch: 0 8px 24px rgba(198,40,40,0.28)
    shadowColor: Brand.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 24,
    elevation: 6,
  },
  addPressed: { backgroundColor: Brand.primaryHover },
});
