/**
 * Admin-only calls to the backend (backend/src/routes/admin-routes.js).
 * TEAMMATES: add the Users, Posts and Logs calls here.
 */
import { getJson, patchJson } from '@/services/api-client';

export type AdminAction = {
  id: string;
  /** e.g. "post.removed", "user.deactivated" (see backend/src/services/audit-service.js) */
  action: string;
  category: 'posts' | 'users' | 'reports' | 'other';
  /** e.g. "Removed post #4471 (Akwa, Douala)" */
  summary: string;
  /** ISO date */
  at: string;
};

export type MyActions = {
  /** This month's counts */
  stats: { postsReviewed: number; usersDeactivated: number; reportsGenerated: number };
  actions: AdminAction[];
};

export type AuditLog = AdminAction & { actorUid: string; actorName: string; targetId: string | null };
export type ModerationPost = {
  id: string; authorUid: string; authorName: string; city: string; neighbourhood: string;
  description: string; status: 'published' | 'removed'; reportCount: number; createdAt: string; updatedAt: string;
};

export function getMyActions(): Promise<MyActions> {
  return getJson<MyActions>('/admin/me/actions', { auth: true });
}

export async function getAuditLogs(): Promise<AuditLog[]> {
  return (await getJson<{ logs: AuditLog[] }>('/admin/audit-logs', { auth: true })).logs;
}

export async function getModerationPosts(): Promise<ModerationPost[]> {
  return (await getJson<{ posts: ModerationPost[] }>('/admin/posts', { auth: true })).posts;
}

export function moderatePost(postId: string, status: 'published' | 'removed'): Promise<{ post: ModerationPost }> {
  return patchJson<{ post: ModerationPost }>(`/admin/posts/${encodeURIComponent(postId)}/moderation`, { status }, { auth: true });
}
