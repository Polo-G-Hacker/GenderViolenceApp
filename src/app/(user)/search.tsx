/** Search posts by word or place, in all of Cameroon. Opened with the magnifier of the Home tab. */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PageHeader } from '@/components/page-header';
import { PostCard } from '@/components/post-card';
import { PostMenu } from '@/components/post-menu';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { Brand, Spacing, Type } from '@/constants/theme';
import { useFeed } from '@/hooks/use-feed';
import { SEARCH_MAX, type Post } from '@/services/posts-service';

const MIN_LETTERS = 2;
/** Searches once the person stops typing for this long. */
const TYPING_PAUSE_MS = 500;

export default function SearchScreen() {
  const [text, setText] = useState('');
  const [words, setWords] = useState('');
  const [menuPost, setMenuPost] = useState<Post | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setWords(text.trim()), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const ready = words.length >= MIN_LETTERS;
  const feed = useFeed(ready ? { q: words } : null);
  const posts = ready ? feed.posts : null;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <PageHeader title="Search" />
        <TextField
          label="Search posts"
          icon="search-outline"
          placeholder="A word or a place, e.g. Akwa"
          value={text}
          onChangeText={setText}
          onSubmitEditing={() => setWords(text.trim())}
          maxLength={SEARCH_MAX}
          autoFocus
          autoCorrect={false}
          returnKeyType="search"
        />
      </View>

      <FlatList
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
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListHeaderComponent={
          ready && feed.error ? (
            <View style={styles.problem}>
              <Text style={styles.error}>{feed.error}</Text>
              <Button title="Try again" variant="outline" onPress={feed.load} />
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          !ready ? (
            <Text style={styles.hint}>Search in the titles, texts and places of all posts in Cameroon.</Text>
          ) : posts ? (
            <Text style={styles.hint}>
              {feed.hasMore ? `Nothing in the latest posts for "${words}".` : `No posts found for "${words}". Try another word.`}
            </Text>
          ) : feed.error ? undefined : (
            <ActivityIndicator color={Brand.primary} style={styles.loading} />
          )
        }
        ListFooterComponent={
          // The backend looks through a few hundred posts at a time.
          posts && feed.hasMore ? (
            <Button title="Search older posts" variant="outline" loading={feed.loadingMore} onPress={feed.loadMore} />
          ) : undefined
        }
      />

      <PostMenu post={menuPost} onClose={() => setMenuPost(null)} onGone={feed.load} />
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
  hint: { ...Type.bodyMd, color: Brand.textMuted, textAlign: 'center', marginTop: Spacing.three },
  loading: { marginTop: Spacing.five },
  problem: { gap: 12 },
  error: { ...Type.bodyMd, color: Brand.error },
});
