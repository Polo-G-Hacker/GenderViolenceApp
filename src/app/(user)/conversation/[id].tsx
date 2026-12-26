/**
 * A private conversation (Stitch "Conversation").
 * /conversation/<id> opens an existing one; /conversation/new?postId=<id> the one with the author of a post.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BlockDialog } from '@/components/block-dialog';
import { Composer } from '@/components/composer';
import { ReportDialog } from '@/components/report-dialog';
import { ActionSheet } from '@/components/ui/action-sheet';
import { Button } from '@/components/ui/button';
import { Brand, Radius, Shadow, Spacing, Type } from '@/constants/theme';
import { useConversation } from '@/hooks/use-conversation';
import { MESSAGE_MAX, type Message } from '@/services/chat-service';
import { dayLabel, initials } from '@/services/profile-service';
import { clockTime } from '@/utils/time';

export default function ConversationScreen() {
  const { id, postId } = useLocalSearchParams<{ id: string; postId?: string }>();
  const { conversation, error, loadingOlder, retry, send, loadOlder } = useConversation(id === 'new' ? { postId } : { id });
  const [step, setStep] = useState<'menu' | 'report' | 'block' | null>(null);

  const other = conversation?.other;
  const messages = conversation?.messages ?? [];
  const post = conversation?.post;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
          <Ionicons name="arrow-back" size={20} color={Brand.text} />
        </Pressable>
        {other && (
          <>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials(other.displayName)}</Text>
            </View>
            <View style={styles.who}>
              <Text style={styles.name} numberOfLines={1} accessibilityRole="header">
                {other.displayName}
              </Text>
              {/* Not "encrypted": see backend/src/services/conversations-service.js */}
              <View style={styles.private}>
                <Ionicons name="lock-closed-outline" size={12} color={Brand.primary} />
                <Text style={styles.muted}>Private chat</Text>
              </View>
            </View>
            <Pressable
              onPress={() => setStep('menu')}
              accessibilityRole="button"
              accessibilityLabel="Conversation options"
              style={({ pressed }) => [styles.menu, pressed && styles.pressed]}>
              <Ionicons name="ellipsis-vertical" size={20} color={Brand.textMuted} />
            </Pressable>
          </>
        )}
      </View>

      {post && (
        <Pressable
          onPress={() => router.push({ pathname: '/post/[id]', params: { id: post.id } })}
          accessibilityRole="button"
          accessibilityLabel={`About the post "${post.title}". Open it`}
          style={({ pressed }) => [styles.about, pressed && styles.pressed]}>
          <Ionicons name="newspaper-outline" size={16} color={Brand.primary} />
          <Text style={styles.aboutText} numberOfLines={1}>
            About: {post.title}
          </Text>
          <Ionicons name="chevron-forward" size={16} color={Brand.textMuted} />
        </Pressable>
      )}

      {/* "padding" on Android too: edge-to-edge apps are not resized for the keyboard (Expo guide). */}
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        {!other ? (
          <View style={styles.center}>
            {error ? (
              <>
                <Text style={styles.error}>{error}</Text>
                <Button title="Try again" variant="outline" onPress={retry} />
              </>
            ) : (
              <ActivityIndicator color={Brand.primary} />
            )}
          </View>
        ) : messages.length === 0 ? (
          <View style={styles.center}>
            <Text style={styles.hint}>
              Write the first message to {other.displayName}. Never share your password or your sign-in codes, and only
              tell your address to people you trust.
            </Text>
          </View>
        ) : (
          <FlatList
            inverted // newest at the bottom, and the list stays there when a message arrives
            data={messages}
            keyExtractor={(message) => message.id}
            renderItem={({ item, index }) => <Bubble message={item} earlier={messages[index + 1]} />}
            contentContainerStyle={styles.messages}
            keyboardShouldPersistTaps="handled"
            onEndReached={loadOlder}
            onEndReachedThreshold={0.3}
            ListFooterComponent={loadingOlder ? <ActivityIndicator color={Brand.primary} /> : undefined}
          />
        )}

        {other && (
          <Composer
            placeholder="Write a private message"
            sendLabel="Send message"
            maxLength={MESSAGE_MAX}
            onSend={send}
          />
        )}
      </KeyboardAvoidingView>

      <ActionSheet
        visible={step === 'menu'}
        actions={[
          { icon: 'flag-outline', label: 'Report', danger: true, onPress: () => setStep('report') },
          { icon: 'ban-outline', label: `Block ${other?.displayName ?? ''}`, danger: true, onPress: () => setStep('block') },
        ]}
        onCancel={() => setStep(null)}
      />
      <ReportDialog
        target={
          step === 'report' && conversation
            ? { kind: 'conversation', id: conversation.id, personName: conversation.other.displayName }
            : null
        }
        onClose={() => setStep(null)}
        onBlock={() => setStep('block')}
      />
      <BlockDialog
        person={step === 'block' && other ? other : null}
        onCancel={() => setStep(null)}
        onBlocked={() => router.back()}
      />
    </SafeAreaView>
  );
}

/** `earlier` is the message above: the day is written when it changes. */
function Bubble({ message, earlier }: { message: Message; earlier?: Message }) {
  const date = new Date(message.createdAt);
  const day = dayLabel(date);
  const startsDay = !earlier || dayLabel(new Date(earlier.createdAt)) !== day;

  return (
    <View style={styles.item}>
      {startsDay && <Text style={styles.day}>{day}</Text>}
      <View style={[styles.bubble, message.isMine ? styles.bubbleMine : styles.bubbleTheirs]}>
        <Text style={[styles.text, message.isMine && styles.textMine]} selectable>
          {message.text}
        </Text>
      </View>
      <Text style={[styles.time, message.isMine && styles.timeMine]}>{clockTime(date)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.white },
  flex: { flex: 1, backgroundColor: Brand.surfaceSubtle },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 68,
    paddingHorizontal: Spacing.four,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Brand.border,
  },
  back: {
    width: 44,
    height: 44,
    borderRadius: Radius.button,
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: Brand.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadow.soft,
  },
  pressed: { backgroundColor: Brand.surfaceTint },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Brand.surfaceTint,
  },
  avatarText: { ...Type.labelMd, color: Brand.primary },
  who: { flex: 1 },
  name: { ...Type.titleMd, color: Brand.text },
  private: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  muted: { ...Type.bodySm, color: Brand.textMuted },
  menu: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.sm },
  about: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Brand.border,
  },
  aboutText: { ...Type.bodySm, flex: 1, color: Brand.text },
  center: { flex: 1, justifyContent: 'center', gap: Spacing.three, padding: Spacing.four },
  hint: { ...Type.bodyMd, color: Brand.textMuted, textAlign: 'center' },
  error: { ...Type.bodyMd, color: Brand.error, textAlign: 'center' },
  messages: { paddingHorizontal: Spacing.four, paddingVertical: Spacing.three, gap: Spacing.three },
  item: { gap: Spacing.one },
  day: {
    ...Type.labelSm,
    alignSelf: 'center',
    marginBottom: Spacing.two,
    paddingHorizontal: 12,
    paddingVertical: Spacing.one,
    borderRadius: 12,
    overflow: 'hidden',
    color: Brand.textMuted,
    backgroundColor: Brand.white,
  },
  bubble: { maxWidth: '82%', paddingHorizontal: Spacing.three, paddingVertical: 12, borderRadius: Radius.button },
  bubbleTheirs: { alignSelf: 'flex-start', borderTopLeftRadius: 4, backgroundColor: Brand.white },
  bubbleMine: { alignSelf: 'flex-end', borderTopRightRadius: 4, backgroundColor: Brand.primary },
  text: { ...Type.bodyMd, color: Brand.text },
  textMine: { color: Brand.white },
  time: { ...Type.bodySm, color: Brand.textMuted },
  timeMine: { alignSelf: 'flex-end' },
});
