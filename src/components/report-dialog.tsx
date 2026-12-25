import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { ConfirmDialog } from '@/components/ui/dialog';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { ApiError } from '@/services/api-client';
import type { Post } from '@/services/posts-service';
import { REPORT_DETAILS_MAX, REPORT_REASONS, reportPost, type ReportReason } from '@/services/reports-service';

type Props = {
  /** The post to report; null keeps the pop-up closed. */
  post: Post | null;
  onClose: () => void;
  /** After the report, the person can also block the author. */
  onBlock: () => void;
};

/** "Report this post": choose a reason, then a thank-you message that also offers to block the author. */
export function ReportDialog({ post, onClose, onBlock }: Props) {
  const [reason, setReason] = useState<ReportReason>();
  const [details, setDetails] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string>();

  function reset() {
    setReason(undefined);
    setDetails('');
    setSent(false);
    setError(undefined);
  }

  async function send() {
    if (!post) return;
    if (!reason) return setError('Choose a reason.');
    if (reason === 'other' && details.trim().length < 3) return setError('Tell us what is wrong.');
    setSending(true);
    setError(undefined);
    try {
      await reportPost(post.id, reason, details);
      setSent(true);
    } catch (problem) {
      setError(problem instanceof ApiError ? problem.message : 'Something went wrong. Please try again.');
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return (
      <ConfirmDialog
        visible={post !== null}
        icon="checkmark"
        title="Thank you"
        message={`Moderators will review this post. ${post?.author.displayName ?? 'The author'} won't know that you reported it. Do you also want to block them?`}
        confirmLabel="Block"
        cancelLabel="Close"
        onConfirm={() => {
          reset();
          onBlock();
        }}
        onCancel={() => {
          reset();
          onClose();
        }}
      />
    );
  }

  return (
    <ConfirmDialog
      visible={post !== null}
      icon="flag-outline"
      title="Report this post?"
      message="What is wrong with it? Your report is private: the author won't know who sent it."
      confirmLabel="Report"
      loading={sending}
      error={error}
      onConfirm={send}
      onCancel={() => {
        reset();
        onClose();
      }}>
      <View style={styles.reasons}>
        {REPORT_REASONS.map(({ value, label }) => (
          <Chip
            key={value}
            label={label}
            selected={reason === value}
            onPress={() => {
              setReason(value);
              setError(undefined);
            }}
          />
        ))}
      </View>
      {!!reason && (
        <TextField
          label={reason === 'other' ? 'What is wrong?' : 'More details (optional)'}
          value={details}
          onChangeText={(value) => {
            setDetails(value);
            setError(undefined);
          }}
          maxLength={REPORT_DETAILS_MAX}
        />
      )}
    </ConfirmDialog>
  );
}

const styles = StyleSheet.create({
  reasons: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: Spacing.two },
});
