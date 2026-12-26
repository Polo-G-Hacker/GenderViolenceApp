import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { countUnreadMessages } from '@/services/chat-service';

const CHECK_EVERY_MS = 60_000;

let unread = 0;
const listeners = new Set<() => void>();

/** Called by the chat screens, so the number on the tab changes at once. */
export function setUnreadMessages(count: number) {
  if (count === unread) return;
  unread = count;
  listeners.forEach((listener) => listener());
}

export async function refreshUnreadMessages() {
  try {
    setUnreadMessages(await countUnreadMessages());
  } catch {
    // Offline: keep the last number.
  }
}

/** The number on the Chat tab, checked every minute while the app is open. Used once, by the tab bar. */
export function useUnreadMessages() {
  useEffect(() => {
    refreshUnreadMessages();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') refreshUnreadMessages();
    }, CHECK_EVERY_MS);
    return () => {
      clearInterval(timer);
      setUnreadMessages(0); // signed out: the next account starts from zero
    };
  }, []);

  return useSyncExternalStore(subscribe, getUnread, getUnread);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getUnread = () => unread;
