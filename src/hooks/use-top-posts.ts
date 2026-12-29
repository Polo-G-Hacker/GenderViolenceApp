import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { STALE_AFTER_MS } from '@/hooks/use-feed';
import { listTopPosts, postsChangedAt, withLatestCommentCount, type Post } from '@/services/posts-service';

/**
 * "Top posts near you": the most commented posts of the week in `city` ('' = all of Cameroon).
 * Pass null to wait. If they can't be loaded the row is simply not shown: the feed shows the error.
 */
export function useTopPosts(city: string | null) {
  const [loaded, setLoaded] = useState<{ city: string; posts: Post[] } | null>(null);
  const latest = useRef(0); // number of the last load: older answers are ignored
  const last = useRef<{ city: string; at: number } | null>(null);

  const load = useCallback(async () => {
    if (city === null) return;
    const request = ++latest.current;
    try {
      const posts = await listTopPosts(city);
      if (request !== latest.current) return;
      last.current = { city, at: Date.now() };
      setLoaded({ city, posts });
    } catch {
      if (request === latest.current) setLoaded(null);
    }
  }, [city]);

  useFocusEffect(
    useCallback(() => {
      const current = last.current;
      const fresh =
        current?.city === city && current.at > postsChangedAt() && Date.now() - current.at < STALE_AFTER_MS;
      if (!fresh) load();
      else setLoaded((before) => before && { ...before, posts: before.posts.map(withLatestCommentCount) });
    }, [load, city]),
  );

  return { posts: loaded && loaded.city === city ? loaded.posts : [], load };
}
