/**
 * Blocked users, through the backend (/me/blocks).
 * Chat and posts teammates: call blockUser(uid) from a "Block" button in a chat or on a post.
 */
import { deleteJson, getJson, postJson } from '@/services/api-client';

export type BlockedUser = {
  uid: string;
  /** Short name, e.g. "Paul E." */
  displayName: string;
  /** ISO date */
  blockedAt: string | null;
};

export function listBlockedUsers(): Promise<BlockedUser[]> {
  return getJson<BlockedUser[]>('/me/blocks', { auth: true });
}

export function blockUser(uid: string): Promise<{ blocked: true }> {
  return postJson('/me/blocks', { uid }, { auth: true });
}

export function unblockUser(uid: string): Promise<{ unblocked: true }> {
  return deleteJson(`/me/blocks/${encodeURIComponent(uid)}`, { auth: true });
}

/** "2026-12-12T..." -> "12 Dec 2026" */
export function blockedOn(blockedAt: string | null) {
  if (!blockedAt) return '';
  return new Date(blockedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
