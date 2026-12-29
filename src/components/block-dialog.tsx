import { useState } from 'react';

import { ConfirmDialog } from '@/components/ui/dialog';
import { ApiError } from '@/services/api-client';
import { blockUser } from '@/services/block-service';
import { markPostsChanged } from '@/services/posts-service';

type Props = {
  /** Who to block; null keeps the pop-up closed. */
  person: { uid: string; displayName: string } | null;
  onCancel: () => void;
  onBlocked: () => void;
};

/** "Block Paul E.?" pop-up, for the author of a post or of a comment. */
export function BlockDialog({ person, onCancel, onBlocked }: Props) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();

  async function block() {
    if (!person) return;
    setSending(true);
    setError(undefined);
    try {
      await blockUser(person.uid);
      markPostsChanged(); // their posts leave the feed
      onBlocked();
    } catch (problem) {
      setError(problem instanceof ApiError ? problem.message : 'Something went wrong. Please try again.');
    } finally {
      setSending(false);
    }
  }

  return (
    <ConfirmDialog
      visible={person !== null}
      icon="ban-outline"
      title={`Block ${person?.displayName ?? ''}?`}
      message="You won't see each other's posts and comments, and they won't be told. You can unblock them from your profile."
      confirmLabel="Block"
      loading={sending}
      error={error}
      onConfirm={block}
      onCancel={() => {
        setError(undefined);
        onCancel();
      }}
    />
  );
}
