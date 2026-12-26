/** Reporting a post or a private chat, through the backend. Moderators review the reports. */
import { postJson } from '@/services/api-client';

export type ReportReason = 'false_information' | 'personal_details' | 'harassment' | 'graphic' | 'spam' | 'other';

/** Same keys as REPORT_REASONS in backend/src/validation.js. */
export const REPORT_REASONS: { value: ReportReason; label: string }[] = [
  { value: 'false_information', label: 'False information' },
  { value: 'personal_details', label: "Someone's personal details" },
  { value: 'harassment', label: 'Harassment or hate' },
  { value: 'graphic', label: 'Shocking content' },
  { value: 'spam', label: 'Spam' },
  { value: 'other', label: 'Something else' },
];

/** Same limit as the backend. */
export const REPORT_DETAILS_MAX = 300;

/** Fails with the code "ALREADY_REPORTED" if this person already reported the post. */
export function reportPost(postId: string, reason: ReportReason, details: string): Promise<{ reported: true }> {
  return postJson(`/posts/${encodeURIComponent(postId)}/reports`, { reason, details }, { auth: true });
}

/** The backend copies the last 20 messages into the report. Same "ALREADY_REPORTED" code. */
export function reportConversation(id: string, reason: ReportReason, details: string): Promise<{ reported: true }> {
  return postJson(`/conversations/${encodeURIComponent(id)}/reports`, { reason, details }, { auth: true });
}
