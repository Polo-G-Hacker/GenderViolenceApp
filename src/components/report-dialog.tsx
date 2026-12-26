import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { ConfirmDialog } from '@/components/ui/dialog';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { ApiError } from '@/services/api-client';
import {
  REPORT_DETAILS_MAX,
  REPORT_REASONS,
  reportConversation,
  reportPost,
  type ReportReason,
} from '@/services/reports-service';

type Props = {
  /** What to report; null keeps the pop-up closed. `personName` wrote the post, or is the other person in the chat. */
  target: { kind: 'post' | 'conversation'; id: string; personName: string } | null;
  onClose: () => void;
  /** After the report, the user can also block that person. */
  onBlock: () => void;
};

/** "Report": choose a reason, then a thank-you message that also offers to block the person. */
export function ReportDialog({ target, onClose, onBlock }: Props) {
  const [reason, setReason] = useState<ReportReason>();
  const [details, setDetails] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string>();

  const isChat = target?.kind === 'conversation';
  const name = target?.personName ?? '';

  function reset() {
    setReason(undefined);
    setDetails('');
    setSent(false);
    setError(undefined);
  }

  async function send() {
    if (!target) return;
    if (!reason) return setError('Choose a reason.');
    if (reason === 'other' && details.trim().length < 3) return setError('Tell us what is wrong.');
    setSending(true);
    setError(undefined);
    try {
      await (isChat ? reportConversation : reportPost)(target.id, reason, details);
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
        visible={target !== null}
        icon="checkmark"
        title="Thank you"
        message={`Moderators will review this ${isChat ? 'chat' : 'post'}. ${name} won't know that you reported it. Do you also want to block them?`}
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
      visible={target !== null}
      icon="flag-outline"
      title={isChat ? `Report ${name}?` : 'Report this post?'}
      message={
        isChat
          ? `Moderators receive a copy of the last 20 messages of this chat. ${name} won't know about it.`
          : "What is wrong with it? Your report is private: the author won't know who sent it."
      }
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
