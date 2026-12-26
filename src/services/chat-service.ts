/** Private chat, through the backend (/conversations, see backend/src/routes/conversations-routes.js). */
import { getJson, postJson } from '@/services/api-client';

/** Short name, e.g. "Paul E." */
type Person = { uid: string; displayName: string };

export type ConversationSummary = {
  id: string;
  other: Person;
  /** `createdAt`: ISO date */
  lastMessage: { text: string; isMine: boolean; createdAt: string };
  unreadCount: number;
};

export type Message = {
  id: string;
  isMine: boolean;
  text: string;
  /** ISO date */
  createdAt: string;
};

/** Newest first. */
type MessagePage = { messages: Message[]; hasOlder: boolean };

export type Conversation = MessagePage & {
  id: string;
  other: Person;
  /** The post the chat was started from; null if it was deleted. */
  post: { id: string; title: string } | null;
  messageCount: number;
  unreadCount: number;
};

/** Same limit as the backend. */
export const MESSAGE_MAX = 1000;

const pathOf = (id: string) => `/conversations/${encodeURIComponent(id)}`;

/** Most recent first. */
export function listConversations(): Promise<ConversationSummary[]> {
  return getJson<ConversationSummary[]>('/conversations', { auth: true });
}

/** Opens the chat with the author of a post. They see nothing until the first message. */
export function startConversation(postId: string): Promise<{ id: string }> {
  return postJson<{ id: string }>('/conversations', { postId }, { auth: true });
}

/** With `known` (the messageCount already on screen), the answer is `unchanged` if nothing was sent since. */
export function getConversation(id: string, known?: number): Promise<Conversation | { unchanged: true }> {
  return getJson(`${pathOf(id)}${known === undefined ? '' : `?known=${known}`}`, { auth: true });
}

export function listOlderMessages(id: string, before: string): Promise<MessagePage> {
  return getJson<MessagePage>(`${pathOf(id)}/older?before=${encodeURIComponent(before)}`, { auth: true });
}

export function sendMessage(id: string, text: string): Promise<Message> {
  return postJson<Message>(`${pathOf(id)}/messages`, { text }, { auth: true });
}

export async function markConversationRead(id: string): Promise<void> {
  await postJson(`${pathOf(id)}/read`, {}, { auth: true });
}

export async function countUnreadMessages(): Promise<number> {
  return (await getJson<{ unreadCount: number }>('/conversations/unread', { auth: true })).unreadCount;
}
