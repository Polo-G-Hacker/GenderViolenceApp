import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { listNotifications, notificationsSeenAt } from '@/services/notifications-service';

/** Coming back to the Home tab after this long checks again. */
const CHECK_AFTER_MS = 2 * 60_000;

/** The number on the bell. If it can't be loaded the bell simply has no number. */
export function useUnreadCount() {
  const [count, setCount] = useState(0);
  const checkedAt = useRef(0);

  const load = useCallback(async () => {
    checkedAt.current = Date.now();
    try {
      setCount((await listNotifications()).unreadCount);
    } catch {
      checkedAt.current = 0; // try again next time
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      const justSeen = notificationsSeenAt() > checkedAt.current;
      if (justSeen) setCount(0);
      if (justSeen || Date.now() - checkedAt.current > CHECK_AFTER_MS) load();
    }, [load]),
  );

  return { count, load };
}
