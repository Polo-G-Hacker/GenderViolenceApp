/** All my posts and the posts I saved, opened with "See all" in the Profile tab. ?tab=saved opens "Saved". */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PageHeader } from '@/components/page-header';
import { PostCard } from '@/components/post-card';
import { PostMenu } from '@/components/post-menu';
import { PostTabs } from '@/components/post-tabs';
import { Button } from '@/components/ui/button';
import { Brand, Spacing, Type } from '@/constants/theme';
import { useMyPosts, type PostTab } from '@/hooks/use-my-posts';
import type { Post } from '@/services/posts-service';

export default function MyPostsScreen() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<PostTab>(params.tab === 'saved' ? 'saved' : 'mine');
  const [menuPost, setMenuPost] = useState<Post | null>(null);
  const { mine, saved, error, load } = useMyPosts();
  const posts = tab === 'mine' ? mine : saved;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <PageHeader title="Your posts" />
        <PostTabs tab={tab} onChange={setTab} />
      </View>

      <FlatList
        key={tab} // each list starts at the top
        data={posts ?? []}
        keyExtractor={(post) => post.id}
        renderItem={({ item }) => (
          <PostCard
            post={item}
            onMenu={setMenuPost}
            onOpen={(post) => router.push({ pathname: '/post/[id]', params: { id: post.id } })}
          />
        )}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          error ? (
            <View style={styles.problem}>
              <Text style={styles.error}>{error}</Text>
              <Button title="Try again" variant="outline" onPress={load} />
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          posts ? (
            <Text style={styles.empty}>
              {tab === 'mine'
                ? "You haven't posted anything yet."
                : 'To save a post, open its menu and choose "Save post".'}
            </Text>
          ) : error ? undefined : (
            <ActivityIndicator color={Brand.primary} style={styles.loading} />
          )
        }
      />

      <PostMenu post={menuPost} onClose={() => setMenuPost(null)} onGone={load} />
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
  list: { flexGrow: 1, padding: Spacing.four, gap: Spacing.three },
  problem: { gap: 12 },
  error: { ...Type.bodyMd, color: Brand.error },
  empty: { ...Type.bodyMd, color: Brand.textMuted, textAlign: 'center', marginTop: Spacing.three },
  loading: { marginTop: Spacing.five },
});
