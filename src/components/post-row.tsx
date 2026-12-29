import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { categoryLabel } from '@/constants/posts';
import { Brand, Radius, Shadow, Spacing, Type } from '@/constants/theme';
import type { Post } from '@/services/posts-service';
import { timeAgo } from '@/utils/time';

type Props = { post: Post; onOpen: (post: Post) => void };

/** One post in short, in the Profile tab (Stitch "Profile"). */
export function PostRow({ post, onOpen }: Props) {
  // Like in the feed: the title of someone else's sensitive post is not shown before a tap.
  const title = post.sensitive && !post.isMine ? 'Sensitive content' : post.title;

  return (
    <Pressable
      onPress={() => onOpen(post)}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${categoryLabel(post.category)}, ${post.city}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.texts}>
        <Text style={styles.tag}>{categoryLabel(post.category)}</Text>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.muted}>
          {post.city} · {timeAgo(post.createdAt)}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={Brand.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: Spacing.three,
    borderRadius: Radius.button,
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: Brand.white,
    ...Shadow.soft,
  },
  pressed: { backgroundColor: Brand.surfaceTint },
  texts: { flex: 1, gap: Spacing.one },
  tag: {
    ...Type.labelSm,
    alignSelf: 'flex-start',
    color: Brand.primary,
    backgroundColor: Brand.surfaceTint,
    paddingHorizontal: Spacing.two,
    paddingVertical: 2,
    borderRadius: 12,
    overflow: 'hidden',
  },
  title: { ...Type.bodyMd, color: Brand.text },
  muted: { ...Type.bodySm, color: Brand.textMuted },
});
