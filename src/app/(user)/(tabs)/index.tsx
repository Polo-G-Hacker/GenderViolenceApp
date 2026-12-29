/** Home tab: the community feed (Stitch "Home"), with an area picker, category chips and post menus. */
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PostCard } from '@/components/post-card';
import { PostMenu } from '@/components/post-menu';
import { SafeVoiceLogo } from '@/components/safevoice-logo';
import { TopPosts } from '@/components/top-posts';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { ChoiceDialog } from '@/components/ui/dialog';
import { CITIES } from '@/constants/areas';
import { POST_CATEGORIES, type PostCategory } from '@/constants/posts';
import { Brand, Spacing, Type } from '@/constants/theme';
import { useFeed } from '@/hooks/use-feed';
import { useTopPosts } from '@/hooks/use-top-posts';
import { useUnreadCount } from '@/hooks/use-unread-count';
import type { FeedFilters, Post } from '@/services/posts-service';
import { getMyProfile, profileChangedAt } from '@/services/profile-service';

const EVERYWHERE = 'everywhere';

type Area = { city: string; neighbourhood: string };
type Chosen = 'all' | 'near' | PostCategory;

export default function HomeTab() {
  /** undefined: loading. null: unknown, so the feed shows every area. */
  const [home, setHome] = useState<Area | null>();
  /** The city chosen in the picker; undefined means "my city". */
  const [picked, setPicked] = useState<string>();
  const [choosingArea, setChoosingArea] = useState(false);
  const [chosen, setChosen] = useState<Chosen>('near'); // the posts of my own area come first (SRS FR-10)
  const [menuPost, setMenuPost] = useState<Post | null>(null);

  // Loads my area, and loads it again after I changed it in Profile.
  const areaLoadedAt = useRef(-1);
  useFocusEffect(
    useCallback(() => {
      if (areaLoadedAt.current >= profileChangedAt()) return;
      areaLoadedAt.current = Date.now();
      getMyProfile()
        .then(({ city, neighbourhood }) => setHome(city && neighbourhood ? { city, neighbourhood } : null))
        .catch(() => setHome((before) => before ?? null));
    }, []),
  );

  const city = picked ?? home?.city ?? EVERYWHERE;
  const feed = useFeed(home === undefined ? null : filtersFor(chosen, city, home));

  const near = chosen === 'near' && home;
  const topCity = near ? home.city : city;
  const showTop = home !== undefined && (chosen === 'all' || chosen === 'near');
  const top = useTopPosts(showTop ? (topCity === EVERYWHERE ? '' : topCity) : null);
  const bell = useUnreadCount();

  const areaLabel = near ? `${home.neighbourhood}, ${home.city}` : cityLabel(city);
  const cities = home?.city && !CITIES.includes(home.city) ? [home.city, ...CITIES] : CITIES;

  function showNearMe() {
    setPicked(undefined); // back to my own city, for the categories too
    setChosen('near');
  }

  function pickArea(next: string) {
    setPicked(next);
    if (chosen === 'near') setChosen('all'); // "Near me" is always my own neighbourhood
    setChoosingArea(false);
  }

  function refresh() {
    feed.refresh();
    top.load();
    bell.load();
  }

  /** When a post was deleted or its author blocked. */
  function reload() {
    feed.load();
    top.load();
  }

  function openPost(post: Post) {
    router.push({ pathname: '/post/[id]', params: { id: post.id } });
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.padded}>
          <View style={styles.topBar}>
            <SafeVoiceLogo />
            <View style={styles.icons}>
              <Pressable
                onPress={() => router.push('/search')}
                accessibilityRole="button"
                accessibilityLabel="Search posts"
                style={({ pressed }) => [styles.iconButton, pressed && styles.iconButtonPressed]}>
                <Ionicons name="search-outline" size={24} color={Brand.text} />
              </Pressable>
              <Pressable
                onPress={() => router.push('/activity')}
                accessibilityRole="button"
                accessibilityLabel={bell.count > 0 ? `Notifications, ${bell.count} new` : 'Notifications'}
                style={({ pressed }) => [styles.iconButton, pressed && styles.iconButtonPressed]}>
                <Ionicons name="notifications-outline" size={24} color={Brand.text} />
                {bell.count > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{bell.count > 9 ? '9+' : bell.count}</Text>
                  </View>
                )}
              </Pressable>
            </View>
          </View>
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
          <Chip label="All" selected={chosen === 'all' || (chosen === 'near' && home === null)} onPress={() => setChosen('all')} />
          {!!home && <Chip label="Near me" selected={chosen === 'near'} onPress={showNearMe} />}
          {POST_CATEGORIES.map(({ value, filter }) => (
            <Chip key={value} label={filter} selected={chosen === value} onPress={() => setChosen(value)} />
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={feed.posts ?? []}
        keyExtractor={(post) => post.id}
        renderItem={({ item }) => <PostCard post={item} onMenu={setMenuPost} onOpen={openPost} />}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={feed.refreshing} onRefresh={refresh} colors={[Brand.primary]} tintColor={Brand.primary} />
        }
        onEndReached={feed.loadMore}
        onEndReachedThreshold={0.5}
        ListHeaderComponent={
          <View style={styles.listHeader}>
            {top.posts.length > 0 && (
              <TopPosts
                title={topCity === home?.city ? 'Top posts near you' : `Top posts in ${topCity === EVERYWHERE ? 'Cameroon' : topCity}`}
                posts={top.posts}
                onOpen={openPost}
              />
            )}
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
              {near ? (
                <Button title={`Show all of ${home.city}`} variant="outline" onPress={() => pickArea(home.city)} />
              ) : (
                city !== EVERYWHERE && (
                  <Button title="Show all of Cameroon" variant="outline" onPress={() => pickArea(EVERYWHERE)} />
                )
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

      <PostMenu post={menuPost} onClose={() => setMenuPost(null)} onGone={reload} />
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

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.white },
  header: { borderBottomWidth: 1, borderBottomColor: Brand.border },
  padded: { paddingHorizontal: Spacing.four, paddingTop: Spacing.three, gap: 12 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  icons: { flexDirection: 'row', gap: Spacing.one },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  iconButtonPressed: { backgroundColor: Brand.surfaceTint },
  badge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Brand.primary,
  },
  badgeText: { ...Type.labelSm, fontSize: 11, lineHeight: 14, color: Brand.white },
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
