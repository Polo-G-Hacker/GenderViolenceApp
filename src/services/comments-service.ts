/** Comments under a post, through the backend (/posts/:id/comments). */
import { deleteJson, getJson, postJson } from '@/services/api-client';

export type Comment = {
  id: string;
  /** Short name, e.g. "Paul E." */
  author: { uid: string; displayName: string };
  isMine: boolean;
  /** Written by the person who shared the post. */
  isPostAuthor: boolean;
  text: string;
  /** ISO date */
  createdAt: string;
};

/** Same limit as the backend. */
export const COMMENT_MAX = 500;

const pathOf = (postId: string) => `/posts/${encodeURIComponent(postId)}/comments`;

/** Oldest first. */
export function listComments(postId: string): Promise<Comment[]> {
  return getJson<Comment[]>(pathOf(postId), { auth: true });
}

export function addComment(postId: string, text: string): Promise<Comment> {
  return postJson<Comment>(pathOf(postId), { text }, { auth: true });
}

export function deleteComment(postId: string, commentId: string): Promise<{ deleted: true }> {
  return deleteJson(`${pathOf(postId)}/${encodeURIComponent(commentId)}`, { auth: true });
}
