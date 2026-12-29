import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { categoryLabel } from '@/constants/posts';
import { MediaGallery, MediaPreview } from '@/components/post-media';
import { Brand, Radius, Shadow, Spacing, Type } from '@/constants/theme';
import { useIsSaved } from '@/hooks/use-saved-ids';
import type { Post } from '@/services/posts-service';
import { initials, whenShort } from '@/services/profile-service';
import { timeAgo } from '@/utils/time';

type Props = {
  post: Post;
  /** Opens the "..." menu. */
  onMenu: (post: Post) => void;
  /** Opens the post page. */
  onOpen?: (post: Post) => void;
  /** On the post page: the whole text, and no comment count (it is under the post). */
  full?: boolean;
};

/** One post, in the feed or on its own page. A sensitive post stays hidden until the reader taps. */
export function PostCard({ post, onMenu, onOpen, full = false }: Props) {
  const [revealed, setRevealed] = useState(false);
  const hidden = post.sensitive && !revealed;
  const isSaved = useIsSaved(post.id);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials(post.author.displayName)}</Text>
        </View>
        <View style={styles.who}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {post.author.displayName}
            </Text>
            {post.isMine && <Text style={styles.you}>You</Text>}
          </View>
          <Text style={styles.muted}>
            {post.neighbourhood}, {post.city} · {timeAgo(post.createdAt)}
            {post.updatedAt ? ' · edited' : ''}
          </Text>
        </View>
        {isSaved && <Ionicons name="bookmark" size={18} color={Brand.primary} accessibilityLabel="Saved" />}
        <Pressable
          onPress={() => onMenu(post)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Options for the post "${post.title}"`}
          style={({ pressed }) => [styles.menu, pressed && styles.menuPressed]}>
          <Ionicons name="ellipsis-vertical" size={20} color={Brand.textMuted} />
        </Pressable>
      </View>

      <View style={styles.tags}>
        <Text style={styles.tag}>{categoryLabel(post.category)}</Text>
        {post.sensitive && (
          <View style={styles.sensitiveTag}>
            <Ionicons name="eye-off-outline" size={14} color={Brand.textMuted} />
            <Text style={styles.sensitiveTagText}>Sensitive content</Text>
          </View>
        )}
      </View>

      {hidden ? (
        <Pressable onPress={() => setRevealed(true)} accessibilityRole="button" style={styles.cover}>
          <View style={styles.coverPill}>
            <Ionicons name="eye-off-outline" size={18} color={Brand.primary} />
            <Text style={styles.coverText}>Sensitive content · Tap to view</Text>
          </View>
        </Pressable>
      ) : (
        <Pressable
          onPress={() => onOpen?.(post)}
          disabled={!onOpen}
          accessibilityRole={onOpen ? 'button' : undefined}
          accessibilityHint={onOpen ? 'Opens the post and its comments' : undefined}
          style={styles.body}>
          <Text style={styles.title}>{post.title}</Text>
          <Text style={styles.text} numberOfLines={full ? undefined : 2}>
            {post.text}
          </Text>
          {!full && post.media.length > 0 && (
            <View style={styles.preview}>
              <MediaPreview media={post.media} />
            </View>
          )}
          {full && <Text style={styles.muted}>Happened: {whenShort(post.happenedAt)}</Text>}
        </Pressable>
      )}
      {full && !hidden && <MediaGallery media={post.media} />}

      {!full && (
        <Pressable
          onPress={() => onOpen?.(post)}
          accessibilityRole="button"
          accessibilityLabel={`${post.commentCount} ${post.commentCount === 1 ? 'comment' : 'comments'} on "${post.title}"`}
          style={styles.footer}>
          <Ionicons name="chatbubble-outline" size={18} color={Brand.textMuted} />
          <Text style={styles.count}>{post.commentCount}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.four,
    gap: 12,
    borderRadius: Radius.button,
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: Brand.white,
    ...Shadow.soft,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Brand.surfaceTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { ...Type.labelMd, color: Brand.primary },
  who: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  name: { ...Type.titleMd, flexShrink: 1, color: Brand.text },
  you: {
    ...Type.labelSm,
    color: Brand.textMuted,
    backgroundColor: Brand.surfaceSubtle,
    paddingHorizontal: Spacing.two,
    paddingVertical: 2,
    borderRadius: Radius.sm,
    overflow: 'hidden',
  },
  muted: { ...Type.bodySm, color: Brand.textMuted },
  menu: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.sm },
  menuPressed: { backgroundColor: Brand.surfaceTint },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  tag: {
    ...Type.labelSm,
    color: Brand.primary,
    backgroundColor: Brand.surfaceTint,
    paddingHorizontal: 12,
    paddingVertical: Spacing.one,
    borderRadius: 12,
    overflow: 'hidden',
  },
  sensitiveTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    backgroundColor: Brand.surfaceSubtle,
    paddingHorizontal: 12,
    paddingVertical: Spacing.one,
    borderRadius: 12,
  },
  sensitiveTagText: { ...Type.labelSm, color: Brand.textMuted },
  cover: {
    minHeight: 96,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.button,
    backgroundColor: Brand.surfaceSubtle,
  },
  coverPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 999,
    backgroundColor: Brand.white,
  },
  coverText: { ...Type.labelMd, color: Brand.text },
  body: { gap: Spacing.one },
  preview: { marginTop: Spacing.two },
  title: { ...Type.titleMd, color: Brand.text },
  text: { ...Type.bodyMd, color: Brand.text },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Brand.border,
  },
  count: { ...Type.labelMd, color: Brand.textMuted },
});
