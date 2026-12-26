import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { refreshSavedIds, useSavedIds } from '@/hooks/use-saved-ids';
import { ApiError } from '@/services/api-client';
import { listMyPosts, listSavedPosts, type Post } from '@/services/posts-service';

/** The two lists of the Profile tab. */
export type PostTab = 'mine' | 'saved';

/** My posts and the posts I saved. Reloads every time the screen is shown. Null until they are loaded. */
export function useMyPosts() {
  const [lists, setLists] = useState<Record<PostTab, Post[]> | null>(null);
  const [error, setError] = useState<string>();
  const savedIds = useSavedIds();

  const load = useCallback(async () => {
    try {
      const [mine, saved] = await Promise.all([listMyPosts(), listSavedPosts(), refreshSavedIds()]);
      setLists({ mine, saved });
      setError(undefined);
    } catch (problem) {
      setError(problem instanceof ApiError ? problem.message : 'Something went wrong. Please try again.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return {
    mine: lists?.mine ?? null,
    // A post leaves the list as soon as "Remove from Saved" is tapped.
    saved: lists && savedIds ? lists.saved.filter((post) => savedIds.has(post.id)) : (lists?.saved ?? null),
    error,
    load,
  };
}
