import { useEffect, useSyncExternalStore } from 'react';

import { listSavedIds, savePost, unsavePost } from '@/services/posts-service';

/** Ids of the posts I saved, shared by every screen; null until they are loaded. */
let ids: ReadonlySet<string> | null = null;
let session = 0; // changes at sign-out: answers for the previous account are ignored
const listeners = new Set<() => void>();

function setIds(next: ReadonlySet<string> | null) {
  ids = next;
  listeners.forEach((listener) => listener());
}

function mark(postId: string, saved: boolean) {
  const next = new Set(ids);
  if (saved) next.add(postId);
  else next.delete(postId);
  setIds(next);
}

export async function refreshSavedIds() {
  const asked = session;
  try {
    const loaded = await listSavedIds();
    if (asked === session) setIds(new Set(loaded));
  } catch {
    // Offline: the marks stay as they were.
  }
}

/** Shows the change at once, and takes it back if the backend refuses. Throws in that case. */
export async function setSaved(postId: string, saved: boolean) {
  const asked = session;
  mark(postId, saved);
  try {
    await (saved ? savePost : unsavePost)(postId);
  } catch (problem) {
    if (asked === session) mark(postId, !saved);
    throw problem;
  }
}

/** Loads the ids after sign-in and forgets them at sign-out. Used once, by the tab bar. */
export function useLoadSavedIds() {
  useEffect(() => {
    refreshSavedIds();
    return () => {
      session += 1;
      setIds(null);
    };
  }, []);
}

export function useSavedIds() {
  return useSyncExternalStore(subscribe, getIds, getIds);
}

export function useIsSaved(postId: string | undefined) {
  const isSaved = () => !!postId && !!ids?.has(postId);
  return useSyncExternalStore(subscribe, isSaved, isSaved);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getIds = () => ids;
