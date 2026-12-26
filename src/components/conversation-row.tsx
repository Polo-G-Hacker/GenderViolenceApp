import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand, Radius, Shadow, Spacing, Type } from '@/constants/theme';
import type { ConversationSummary } from '@/services/chat-service';
import { initials } from '@/services/profile-service';
import { timeOrDay } from '@/utils/time';

type Props = { conversation: ConversationSummary; onOpen: (id: string) => void };

/** One conversation in the Chat tab (Stitch "Messages"). */
export function ConversationRow({ conversation, onOpen }: Props) {
  const { id, other, lastMessage, unreadCount } = conversation;
  const isUnread = unreadCount > 0;
  const preview = `${lastMessage.isMine ? 'You: ' : ''}${lastMessage.text}`;
  const when = timeOrDay(lastMessage.createdAt);

  return (
    <Pressable
      onPress={() => onOpen(id)}
      accessibilityRole="button"
      accessibilityLabel={`${other.displayName}, ${when}. ${preview}${isUnread ? `. ${unreadCount} unread` : ''}`}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
      <View style={[styles.avatar, !isUnread && styles.avatarRead]}>
        <Text style={[styles.avatarText, !isUnread && styles.avatarTextRead]}>{initials(other.displayName)}</Text>
      </View>
      <View style={styles.texts}>
        <View style={styles.line}>
          <Text style={styles.name} numberOfLines={1}>
            {other.displayName}
          </Text>
          <Text style={[styles.time, isUnread && styles.timeUnread]}>{when}</Text>
        </View>
        <View style={styles.line}>
          <Text style={[styles.preview, isUnread && styles.previewUnread]} numberOfLines={1}>
            {preview}
          </Text>
          {isUnread && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
            </View>
          )}
        </View>
      </View>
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
  cardPressed: { backgroundColor: Brand.surfaceTint },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Brand.surfaceTint,
  },
  avatarRead: { backgroundColor: Brand.surfaceSubtle },
  avatarText: { ...Type.titleMd, color: Brand.primary },
  avatarTextRead: { color: Brand.text },
  texts: { flex: 1, gap: Spacing.one },
  line: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  name: { ...Type.titleMd, flex: 1, color: Brand.text },
  time: { ...Type.bodySm, color: Brand.textMuted },
  timeUnread: { color: Brand.primary },
  preview: { ...Type.bodyMd, flex: 1, color: Brand.textMuted },
  previewUnread: { color: Brand.text },
  badge: {
    minWidth: 24,
    height: 24,
    paddingHorizontal: 6,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Brand.primary,
  },
  badgeText: { ...Type.labelSm, color: Brand.white },
});
