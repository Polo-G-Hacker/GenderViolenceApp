/**
 * Signs an administrator out after a period without any touch on the screen (SRS section 5.2.6),
 * so a phone left unlocked doesn't stay open on the admin area.
 * Used by src/app/(admin)/_layout.tsx: it calls `touched()` on every touch.
 */
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { signOut } from '@/services/auth-service';

export const ADMIN_IDLE_MINUTES = 15;

export function useIdleSignOut(minutes = ADMIN_IDLE_MINUTES) {
  const lastTouch = useRef(Date.now());
  const limit = minutes * 60_000;

  const checkIdle = useCallback(() => {
    if (Date.now() - lastTouch.current > limit) {
      signOut().catch(() => {}); // the root layout then shows the welcome page
    }
  }, [limit]);

  useEffect(() => {
    const timer = setInterval(checkIdle, 30_000);
    // Coming back to the app after a long time in the background counts too.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') checkIdle();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [checkIdle]);

  return useCallback(() => {
    lastTouch.current = Date.now();
  }, []);
}
