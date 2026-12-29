import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { categoryLabel } from '@/constants/posts';
import { Brand, Radius, Shadow, Spacing, Type } from '@/constants/theme';
import type { Post } from '@/services/posts-service';
import { timeAgo } from '@/utils/time';

type Props = { title: string; posts: Post[]; onOpen: (post: Post) => void };

/** The row of small cards above the feed (Stitch "Top posts near you"). Areas only, never distances. */
export function TopPosts({ title, posts, onOpen }: Props) {
  return (
    <View style={styles.section}>
      <Text style={styles.heading} accessibilityRole="header">
        {title}
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.row} contentContainerStyle={styles.cards}>
        {posts.map((post) => (
          <Pressable
            key={post.id}
            onPress={() => onOpen(post)}
            accessibilityRole="button"
            accessibilityLabel={`Top post: ${post.title}, ${post.neighbourhood}, ${post.commentCount} ${post.commentCount === 1 ? 'comment' : 'comments'}`}
            style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
            <Text style={styles.tag}>{categoryLabel(post.category)}</Text>
            <Text style={styles.title} numberOfLines={2}>
              {post.title}
            </Text>
            <View style={styles.footer}>
              <Text style={styles.muted} numberOfLines={1}>
                {post.neighbourhood} · {timeAgo(post.createdAt)}
              </Text>
              <Ionicons name="chatbubble-outline" size={16} color={Brand.textMuted} />
              <Text style={styles.count}>{post.commentCount}</Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  heading: { ...Type.titleLg, color: Brand.text },
  row: { marginHorizontal: -Spacing.four }, // the cards scroll up to the edges of the screen
  cards: { paddingHorizontal: Spacing.four, paddingBottom: Spacing.two, gap: 12 },
  card: {
    width: 240,
    padding: Spacing.three,
    gap: Spacing.two,
    borderRadius: Radius.button,
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: Brand.white,
    ...Shadow.soft,
  },
  cardPressed: { backgroundColor: Brand.surfaceTint },
  tag: {
    ...Type.labelSm,
    alignSelf: 'flex-start',
    color: Brand.primary,
    backgroundColor: Brand.surfaceTint,
    paddingHorizontal: 12,
    paddingVertical: Spacing.one,
    borderRadius: 12,
    overflow: 'hidden',
  },
  title: { ...Type.titleMd, flex: 1, color: Brand.text },
  footer: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  muted: { ...Type.bodySm, flex: 1, color: Brand.textMuted },
  count: { ...Type.labelMd, color: Brand.textMuted },
});
