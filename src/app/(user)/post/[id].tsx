/** One post with its comments, opened by tapping a post in the feed. */
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BlockDialog } from '@/components/block-dialog';
import { CommentRow } from '@/components/comment-row';
import { PageHeader } from '@/components/page-header';
import { PostCard } from '@/components/post-card';
import { PostMenu } from '@/components/post-menu';
import { ActionSheet } from '@/components/ui/action-sheet';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Brand, Radius, Spacing, Type } from '@/constants/theme';
import { ApiError } from '@/services/api-client';
import { addComment, COMMENT_MAX, deleteComment, listComments, type Comment } from '@/services/comments-service';
import { getPost, rememberCommentCount, type Post } from '@/services/posts-service';

/** What is open on top of the page for one comment. */
type CommentAction = { step: 'menu' | 'delete' | 'block'; comment: Comment };

export default function PostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [post, setPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [error, setError] = useState<string>();
  const [menuOpen, setMenuOpen] = useState(false);
  const [action, setAction] = useState<CommentAction | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string>();
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string>();
  const scroll = useRef<ScrollViewInstance>(null);

  const load = useCallback(async () => {
    setError(undefined);
    try {
      const [nextPost, nextComments] = await Promise.all([getPost(id), listComments(id)]);
      setPost(nextPost);
      setComments(nextComments);
      rememberCommentCount(id, nextPost.commentCount);
    } catch (problem) {
      setError(messageOf(problem));
    }
  }, [id]);

  // Also reloads after "Edit post".
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  /** Keeps the number on the post right, here and in the feed. */
  function changeCount(by: number) {
    if (!post) return;
    const commentCount = Math.max(post.commentCount + by, 0);
    setPost({ ...post, commentCount });
    rememberCommentCount(id, commentCount);
  }

  async function send() {
    if (!text.trim() || sending) return;
    setSending(true);
    setSendError(undefined);
    try {
      const comment = await addComment(id, text);
      setComments((current) => [...current, comment]);
      changeCount(1);
      setText('');
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 100); // once the new row is drawn
    } catch (problem) {
      setSendError(messageOf(problem)); // the text stays in the box
    } finally {
      setSending(false);
    }
  }

  function closeAction() {
    setAction(null);
    setDeleteError(undefined);
  }

  async function confirmDelete() {
    if (!action) return;
    setDeleting(true);
    setDeleteError(undefined);
    try {
      await deleteComment(id, action.comment.id);
      setComments((current) => current.filter((comment) => comment.id !== action.comment.id));
      changeCount(-1);
      closeAction();
    } catch (problem) {
      setDeleteError(messageOf(problem));
    } finally {
      setDeleting(false);
    }
  }

  function afterBlock() {
    closeAction();
    if (action?.comment.isPostAuthor) router.back(); // the post itself is hidden now
    else load();
  }

  const canSend = !!text.trim() && !sending;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      {/* "padding" on Android too: edge-to-edge apps are not resized for the keyboard (Expo guide). */}
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView ref={scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <PageHeader title="Post" />

          {!!error && (
            <View style={styles.problem}>
              <Text style={styles.error}>{error}</Text>
              <Button title="Try again" variant="outline" onPress={load} />
            </View>
          )}
          {!post && !error && <ActivityIndicator color={Brand.primary} style={styles.loading} />}

          {post && (
            <>
              <PostCard post={post} full onMenu={() => setMenuOpen(true)} />
              <Text style={styles.heading} accessibilityRole="header">
                Comments ({comments.length})
              </Text>
              {comments.length === 0 && (
                <Text style={styles.empty}>No comments yet. A kind or useful word can help.</Text>
              )}
              {comments.map((comment) => (
                <CommentRow
                  key={comment.id}
                  comment={comment}
                  onMenu={(chosen) => setAction({ step: 'menu', comment: chosen })}
                />
              ))}
            </>
          )}
        </ScrollView>

        {post && (
          <View style={styles.composer}>
            {!!sendError && <Text style={styles.error}>{sendError}</Text>}
            <View style={styles.composerRow}>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder="Write a comment..."
                placeholderTextColor={Brand.textMuted}
                accessibilityLabel="Write a comment"
                maxLength={COMMENT_MAX}
                multiline
                style={styles.input}
              />
              <Pressable
                onPress={send}
                disabled={!canSend}
                accessibilityRole="button"
                accessibilityLabel="Send comment"
                accessibilityState={{ disabled: !canSend, busy: sending }}
                style={({ pressed }) => [styles.send, !canSend && styles.sendOff, pressed && styles.sendPressed]}>
                {sending ? (
                  <ActivityIndicator color={Brand.white} />
                ) : (
                  <Ionicons name="send" size={18} color={Brand.white} />
                )}
              </Pressable>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>

      <PostMenu post={menuOpen ? post : null} onClose={() => setMenuOpen(false)} onGone={() => router.back()} />

      <ActionSheet
        visible={action?.step === 'menu'}
        actions={
          !action
            ? []
            : action.comment.isMine
              ? [
                  {
                    icon: 'trash-outline',
                    label: 'Delete comment',
                    danger: true,
                    onPress: () => setAction({ ...action, step: 'delete' }),
                  },
                ]
              : [
                  {
                    icon: 'ban-outline',
                    label: `Block ${action.comment.author.displayName}`,
                    danger: true,
                    onPress: () => setAction({ ...action, step: 'block' }),
                  },
                ]
        }
        onCancel={closeAction}
      />
      <ConfirmDialog
        visible={action?.step === 'delete'}
        icon="trash-outline"
        title="Delete this comment?"
        message="This cannot be undone."
        confirmLabel="Delete"
        loading={deleting}
        error={deleteError}
        onConfirm={confirmDelete}
        onCancel={closeAction}
      />
      <BlockDialog
        person={action?.step === 'block' ? action.comment.author : null}
        onCancel={closeAction}
        onBlocked={afterBlock}
      />
    </SafeAreaView>
  );
}

function messageOf(problem: unknown) {
  return problem instanceof ApiError ? problem.message : 'Something went wrong. Please try again.';
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.white },
  flex: { flex: 1 },
  content: { flexGrow: 1, padding: Spacing.four, gap: Spacing.three },
  loading: { marginTop: Spacing.six },
  problem: { gap: 12 },
  error: { ...Type.bodySm, color: Brand.error },
  heading: { ...Type.titleLg, color: Brand.text },
  empty: { ...Type.bodyMd, color: Brand.textMuted },
  composer: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: Brand.border,
    backgroundColor: Brand.white,
  },
  composerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.two },
  input: {
    ...Type.bodyMd,
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: Radius.field,
    color: Brand.text,
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: Radius.button,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Brand.primary,
  },
  sendOff: { opacity: 0.5 },
  sendPressed: { backgroundColor: Brand.primaryHover },
});
