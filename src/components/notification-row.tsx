import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { IconName } from '@/components/ui/text-field';
import { categoryLabel, type PostCategory } from '@/constants/posts';
import { Brand, Radius, Spacing, Type } from '@/constants/theme';
import type { AppNotification } from '@/services/notifications-service';
import { timeAgo } from '@/utils/time';

const POST_ICONS: Record<PostCategory, IconName> = {
  gbv: 'newspaper-outline',
  kidnapping: 'alert-circle-outline',
  alert: 'alert-circle-outline',
  safety_tip: 'bulb-outline',
};

type Props = { notification: AppNotification; onOpen: (postId: string) => void };

/** One line of the notifications list. New ones have a tinted background and a dot. */
export function NotificationRow({ notification, onOpen }: Props) {
  const { post, isNew, createdAt } = notification;
  const isComment = notification.type === 'comment';
  const title = isComment ? `${notification.actorName} commented on your post` : `New post in ${post.neighbourhood}`;
  // The title of someone else's sensitive post stays hidden, like in the feed.
  const detail = isComment ? post.title : `${categoryLabel(post.category)} · ${post.sensitive ? 'Sensitive content' : post.title}`;

  return (
    <Pressable
      onPress={() => onOpen(post.id)}
      accessibilityRole="button"
      accessibilityLabel={`${isNew ? 'New: ' : ''}${title}. ${detail}. ${timeAgo(createdAt)}`}
      style={({ pressed }) => [styles.row, isNew && styles.rowNew, pressed && styles.rowPressed]}>
      <View style={styles.icon}>
        <Ionicons
          name={isComment ? 'chatbubble-outline' : POST_ICONS[post.category]}
          size={20}
          color={Brand.primary}
        />
      </View>
      <View style={styles.texts}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.detail} numberOfLines={2}>
          {detail}
        </Text>
        <Text style={styles.time}>{timeAgo(createdAt)}</Text>
      </View>
      {isNew && <View style={styles.dot} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 12,
    padding: Spacing.three,
    borderRadius: Radius.button,
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: Brand.white,
  },
  rowNew: { backgroundColor: Brand.surfaceTint, borderColor: Brand.surfaceTint },
  rowPressed: { backgroundColor: Brand.surfaceSubtle },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: Brand.white,
  },
  texts: { flex: 1, gap: 2 },
  title: { ...Type.titleMd, color: Brand.text },
  detail: { ...Type.bodyMd, color: Brand.text },
  time: { ...Type.bodySm, color: Brand.textMuted },
  dot: { width: 8, height: 8, marginTop: Spacing.two, borderRadius: 4, backgroundColor: Brand.primary },
});
