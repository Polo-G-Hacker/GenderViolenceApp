/** The bell of the Home tab, through the backend (/notifications). */
import type { PostCategory } from '@/constants/posts';
import { getJson, postJson } from '@/services/api-client';

type NotificationPost = {
  id: string;
  title: string;
  category: PostCategory;
  neighbourhood: string;
  sensitive: boolean;
};

export type AppNotification = {
  id: string;
  /** Arrived after the list was last opened. */
  isNew: boolean;
  /** ISO date */
  createdAt: string;
  post: NotificationPost;
} & (
  | { type: 'comment'; actorName: string } // someone commented on my post
  | { type: 'post' } // a new post in my neighbourhood
);

export type NotificationList = { items: AppNotification[]; unreadCount: number; checkedAt: string };

let seenAt = 0;

/** When this phone last marked the list as read: the bell checks again if it is older than that. */
export const notificationsSeenAt = () => seenAt;

export function listNotifications(): Promise<NotificationList> {
  return getJson<NotificationList>('/notifications', { auth: true });
}

/** `checkedAt` comes from listNotifications: what arrived since then stays unread. */
export async function markNotificationsSeen(checkedAt: string): Promise<void> {
  await postJson('/notifications/seen', { checkedAt }, { auth: true });
  seenAt = Date.now();
}
