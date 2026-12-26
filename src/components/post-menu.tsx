import { router } from 'expo-router';
import { useState } from 'react';

import { BlockDialog } from '@/components/block-dialog';
import { ReportDialog } from '@/components/report-dialog';
import { ActionSheet, type SheetAction } from '@/components/ui/action-sheet';
import { ConfirmDialog } from '@/components/ui/dialog';
import { setSaved, useIsSaved } from '@/hooks/use-saved-ids';
import { ApiError } from '@/services/api-client';
import { deletePost, type Post } from '@/services/posts-service';

type Props = {
  /** The post whose "..." was tapped; null keeps the menu closed. */
  post: Post | null;
  onClose: () => void;
  /** The post was deleted, or its author blocked: it must leave the screen. */
  onGone: () => void;
};

/**
 * The "..." menu of a post, with its pop-ups: edit and delete for my posts; save, chat, report and block for others.
 */
export function PostMenu({ post, onClose, onGone }: Props) {
  const [step, setStep] = useState<'menu' | 'delete' | 'report' | 'block'>('menu');
  const [saveError, setSaveError] = useState<string>();
  const isSaved = useIsSaved(post?.id);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();

  function close() {
    setStep('menu');
    setError(undefined);
    onClose();
  }

  function gone() {
    close();
    onGone();
  }

  async function remove() {
    if (!post) return;
    setSending(true);
    setError(undefined);
    try {
      await deletePost(post.id);
      gone();
    } catch (problem) {
      setError(problem instanceof ApiError ? problem.message : 'Something went wrong. Please try again.');
    } finally {
      setSending(false);
    }
  }

  function edit() {
    if (!post) return;
    close();
    router.push({ pathname: '/new-post', params: { id: post.id } });
  }

  async function toggleSaved() {
    if (!post) return;
    close(); // the bookmark on the post shows the result
    try {
      await setSaved(post.id, !isSaved);
    } catch (problem) {
      setSaveError(problem instanceof ApiError ? problem.message : 'Something went wrong. Please try again.');
    }
  }

  function chat() {
    if (!post) return;
    close();
    router.push({ pathname: '/conversation/[id]', params: { id: 'new', postId: post.id } });
  }

  const actions: SheetAction[] = post?.isMine
    ? [
        { icon: 'create-outline', label: 'Edit post', onPress: edit },
        { icon: 'trash-outline', label: 'Delete post', danger: true, onPress: () => setStep('delete') },
      ]
    : [
        {
          icon: isSaved ? 'bookmark' : 'bookmark-outline',
          label: isSaved ? 'Remove from Saved' : 'Save post',
          onPress: toggleSaved,
        },
        { icon: 'chatbubble-outline', label: 'Chat privately', onPress: chat },
        { icon: 'flag-outline', label: 'Report post', danger: true, onPress: () => setStep('report') },
        {
          icon: 'ban-outline',
          label: `Block ${post?.author.displayName ?? ''}`,
          danger: true,
          onPress: () => setStep('block'),
        },
      ];

  return (
    <>
      <ActionSheet visible={!!post && step === 'menu'} actions={actions} onCancel={close} />
      <ConfirmDialog
        visible={!!post && step === 'delete'}
        icon="trash-outline"
        title="Delete this post?"
        message="It will disappear from the community feed, with its comments. This cannot be undone."
        confirmLabel="Delete"
        loading={sending}
        error={error}
        onConfirm={remove}
        onCancel={close}
      />
      <ConfirmDialog
        visible={!!saveError}
        icon="bookmark-outline"
        title="That didn't work"
        message={saveError ?? ''}
        confirmLabel="OK"
        onConfirm={() => setSaveError(undefined)}
        onCancel={() => setSaveError(undefined)}
      />
      <ReportDialog
        target={post && step === 'report' ? { kind: 'post', id: post.id, personName: post.author.displayName } : null}
        onClose={close}
        onBlock={() => setStep('block')}
      />
      <BlockDialog person={post && step === 'block' ? post.author : null} onCancel={close} onBlocked={gone} />
    </>
  );
}
