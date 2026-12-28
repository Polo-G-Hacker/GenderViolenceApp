/**
 * Admin-only calls to the backend (backend/src/routes/admin-routes.js).
 * TEAMMATES: add the Users, Posts and Logs calls here.
 */
import { getJson } from '@/services/api-client';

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

export function getMyActions(): Promise<MyActions> {
  return getJson<MyActions>('/admin/me/actions', { auth: true });
}
/** One member in the admin "Users" tab */
export type Member = {
  uid: string;
  fullName: string;
  phone: string;
  email: string;
  city: string;
  neighbourhood: string;
  status: 'active' | 'deactivated';
  /** ISO date */
  joinedAt: string;
  /** null until the posts and reports features exist */
  postCount: number | null;
  reportCount: number | null;
};

export async function listMembers(): Promise<Member[]> {
  const { users } = await getJson<{ users: Member[] }>('/admin/users', { auth: true });
  return users;
}
