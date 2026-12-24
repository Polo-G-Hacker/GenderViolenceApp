import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand, Radius, Spacing, Type } from '@/constants/theme';
import type { Comment } from '@/services/comments-service';
import { initials } from '@/services/profile-service';
import { timeAgo } from '@/utils/time';

/** One comment under a post. */
export function CommentRow({ comment, onMenu }: { comment: Comment; onMenu: (comment: Comment) => void }) {
  const { author, isMine, isPostAuthor, text, createdAt } = comment;
  const badge = isMine ? 'You' : isPostAuthor ? 'Author' : null;

  return (
    <View style={styles.row}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{initials(author.displayName)}</Text>
      </View>
      <View style={styles.bubble}>
        <View style={styles.header}>
          <Text style={styles.name} numberOfLines={1}>
            {author.displayName}
          </Text>
          {badge && <Text style={styles.badge}>{badge}</Text>}
          <Text style={styles.time}>{timeAgo(createdAt)}</Text>
          <Pressable
            onPress={() => onMenu(comment)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={`Options for the comment by ${author.displayName}`}>
            <Ionicons name="ellipsis-vertical" size={16} color={Brand.textMuted} />
          </Pressable>
        </View>
        <Text style={styles.text}>{text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Brand.surfaceTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { ...Type.labelSm, color: Brand.primary },
  bubble: { flex: 1, gap: Spacing.one, padding: 12, borderRadius: Radius.field, backgroundColor: Brand.surfaceSubtle },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  name: { ...Type.labelMd, flexShrink: 1, color: Brand.text },
  badge: { ...Type.labelSm, color: Brand.primary },
  time: { ...Type.bodySm, flex: 1, color: Brand.textMuted },
  text: { ...Type.bodyMd, color: Brand.text },
});
