/** Community posts, through the backend (/posts routes, see backend/src/routes/posts-routes.js). */
import type { PostCategory } from '@/constants/posts';
import { deleteJson, getJson, patchJson, postJson } from '@/services/api-client';

/** A photo or video of a post. `previewUrl` is a small picture of it. Sizes can be unknown. */
export type PostMedia = {
  id: string;
  kind: 'image' | 'video';
  url: string;
  previewUrl: string;
  width: number | null;
  height: number | null;
  seconds: number | null;
};

export type Post = {
  id: string;
  /** Short name, e.g. "Paul E." */
  author: { uid: string; displayName: string };
  isMine: boolean;
  title: string;
  text: string;
  category: PostCategory;
  city: string;
  neighbourhood: string;
  /** The author asked to hide the text until the reader taps. */
  sensitive: boolean;
  commentCount: number;
  media: PostMedia[];
  /** ISO dates */
  happenedAt: string;
  createdAt: string;
  updatedAt: string | null;
};

export type PostInput = Pick<
  Post,
  'title' | 'text' | 'category' | 'city' | 'neighbourhood' | 'happenedAt' | 'sensitive'
> & {
  /** Ids of the photos and videos, in the order to show them (see uploadMedia in media-service.ts). */
  media: string[];
};

/** `q`: words to search in the title, text and place. */
export type FeedFilters = { q?: string; city?: string; neighbourhood?: string; category?: PostCategory };

/** Longest search. Same limit as the backend. */
export const SEARCH_MAX = 100;

export type FeedPage = { posts: Post[]; nextCursor: string | null };

let changedAt = 0;

/** Call it after a change that must reload the feed. */
export function markPostsChanged() {
  changedAt = Date.now();
}

/** When this phone last shared, edited or deleted a post: the feed reloads if it is older than that. */
export const postsChangedAt = () => changedAt;

const commentCounts = new Map<string, number>();

/** The post page tells the feed the latest number of comments, so the feed doesn't have to reload. */
export function rememberCommentCount(postId: string, count: number) {
  commentCounts.set(postId, count);
}

export function withLatestCommentCount(post: Post): Post {
  const commentCount = commentCounts.get(post.id);
  return commentCount === undefined || commentCount === post.commentCount ? post : { ...post, commentCount };
}

/** { city: 'Douala' } -> "city=Douala" */
export function feedQuery(filters: FeedFilters) {
  return Object.entries(filters)
    .filter(([, value]) => !!value)
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');
}

/** One page of the feed, newest first. `query` comes from feedQuery(). */
export async function listPosts(query: string, cursor?: string): Promise<FeedPage> {
  const path = (from?: string) =>
    `/posts?${[query, from && `cursor=${encodeURIComponent(from)}`].filter(Boolean).join('&')}`;

  let page = await getJson<FeedPage>(path(cursor), { auth: true });
  // With a rare filter the backend can answer "nothing yet, keep looking": look a little further.
  for (let tries = 0; tries < 4 && page.posts.length === 0 && page.nextCursor; tries += 1) {
    page = await getJson<FeedPage>(path(page.nextCursor), { auth: true });
  }
  for (const post of page.posts) commentCounts.delete(post.id); // the server's number is newer
  return page;
}

/** The most commented posts of the week in `city` ('' = all of Cameroon). */
export async function listTopPosts(city: string): Promise<Post[]> {
  const posts = await getJson<Post[]>(`/posts/top?${feedQuery({ city })}`, { auth: true });
  for (const post of posts) commentCounts.delete(post.id); // the server's number is newer
  return posts;
}

export function getPost(id: string): Promise<Post> {
  return getJson<Post>(`/posts/${encodeURIComponent(id)}`, { auth: true });
}

/** "My posts" in the Profile tab, newest first. */
export function listMyPosts(): Promise<Post[]> {
  return getJson<Post[]>('/posts/mine', { auth: true });
}

/** The posts I saved, last saved first. Nobody else sees them. */
export function listSavedPosts(): Promise<Post[]> {
  return getJson<Post[]>('/posts/saved', { auth: true });
}

export function listSavedIds(): Promise<string[]> {
  return getJson<string[]>('/posts/saved/ids', { auth: true });
}

/** Screens call setSaved() in hooks/use-saved-ids.ts, which also updates the marks on the posts. */
export async function savePost(id: string): Promise<void> {
  await postJson(`/posts/${encodeURIComponent(id)}/save`, {}, { auth: true });
}

export async function unsavePost(id: string): Promise<void> {
  await deleteJson(`/posts/${encodeURIComponent(id)}/save`, { auth: true });
}

export async function createPost(input: PostInput): Promise<Post> {
  const post = await postJson<Post>('/posts', input, { auth: true });
  markPostsChanged();
  return post;
}

export async function updatePost(id: string, changes: Partial<PostInput>): Promise<Post> {
  const post = await patchJson<Post>(`/posts/${encodeURIComponent(id)}`, changes, { auth: true });
  markPostsChanged();
  return post;
}

export async function deletePost(id: string): Promise<void> {
  await deleteJson(`/posts/${encodeURIComponent(id)}`, { auth: true });
  markPostsChanged();
}
