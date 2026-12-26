import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { ApiError } from '@/services/api-client';
import {
  feedQuery,
  listPosts,
  postsChangedAt,
  withLatestCommentCount,
  type FeedFilters,
  type Post,
} from '@/services/posts-service';

/** Coming back to the feed after this long reloads it. */
export const STALE_AFTER_MS = 5 * 60_000;

type Loaded = { query: string; posts: Post[]; nextCursor: string | null };

/**
 * The posts matching `filters`, page by page. Pass null while the filters are not known yet.
 * Reloads when the filters change, after a post was shared or edited, or when the feed is old.
 */
export function useFeed(filters: FeedFilters | null) {
  const query = filters ? feedQuery(filters) : null;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string>();
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const latest = useRef(0); // number of the last full load: older answers are ignored
  const busy = useRef(false); // a "load more" is running
  const last = useRef<{ query: string; at: number } | null>(null);

  const load = useCallback(async () => {
    if (query === null) return;
    const request = ++latest.current;
    setError(undefined);
    try {
      const page = await listPosts(query);
      if (request !== latest.current) return;
      last.current = { query, at: Date.now() };
      setLoaded({ query, ...page });
    } catch (problem) {
      if (request === latest.current) setError(messageOf(problem));
    }
  }, [query]);

  useFocusEffect(
    useCallback(() => {
      const current = last.current;
      const fresh =
        current?.query === query && current.at > postsChangedAt() && Date.now() - current.at < STALE_AFTER_MS;
      if (!fresh) load();
      else setLoaded((before) => before && { ...before, posts: before.posts.map(withLatestCommentCount) });
    }, [load, query]),
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const current = loaded?.query === query ? loaded : null;
  const nextCursor = current?.nextCursor;

  const loadMore = useCallback(async () => {
    if (query === null || !nextCursor || busy.current) return;
    const request = latest.current;
    busy.current = true;
    setLoadingMore(true);
    try {
      const page = await listPosts(query, nextCursor);
      if (request !== latest.current) return;
      setLoaded((before) => {
        if (before?.query !== query) return before;
        const known = new Set(before.posts.map((post) => post.id));
        return { query, posts: [...before.posts, ...page.posts.filter((post) => !known.has(post.id))], nextCursor: page.nextCursor };
      });
    } catch (problem) {
      if (request === latest.current) setError(messageOf(problem));
    } finally {
      busy.current = false;
      setLoadingMore(false);
    }
  }, [query, nextCursor]);

  /** `posts` is null until the first page has arrived. */
  return { posts: current?.posts ?? null, hasMore: !!nextCursor, error, refreshing, loadingMore, load, refresh, loadMore };
}

function messageOf(problem: unknown) {
  return problem instanceof ApiError ? problem.message : 'Something went wrong. Please try again.';
}
