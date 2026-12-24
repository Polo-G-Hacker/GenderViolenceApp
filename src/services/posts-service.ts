/** Community posts, through the backend (/posts routes, see backend/src/routes/posts-routes.js). */
import type { PostCategory } from '@/constants/posts';
import { deleteJson, getJson, patchJson, postJson } from '@/services/api-client';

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
  /** ISO dates */
  happenedAt: string;
  createdAt: string;
  updatedAt: string | null;
};

export type PostInput = Pick<
  Post,
  'title' | 'text' | 'category' | 'city' | 'neighbourhood' | 'happenedAt' | 'sensitive'
>;

export type FeedFilters = { city?: string; neighbourhood?: string; category?: PostCategory };

export type FeedPage = { posts: Post[]; nextCursor: string | null };

let changedAt = 0;
const markChanged = () => {
  changedAt = Date.now();
};

/** When this phone last shared, edited or deleted a post: the feed reloads if it is older than that. */
export const postsChangedAt = () => changedAt;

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
  return page;
}

export function getPost(id: string): Promise<Post> {
  return getJson<Post>(`/posts/${encodeURIComponent(id)}`, { auth: true });
}

export async function createPost(input: PostInput): Promise<Post> {
  const post = await postJson<Post>('/posts', input, { auth: true });
  markChanged();
  return post;
}

export async function updatePost(id: string, changes: Partial<PostInput>): Promise<Post> {
  const post = await patchJson<Post>(`/posts/${encodeURIComponent(id)}`, changes, { auth: true });
  markChanged();
  return post;
}

export async function deletePost(id: string): Promise<void> {
  await deleteJson(`/posts/${encodeURIComponent(id)}`, { auth: true });
  markChanged();
}
