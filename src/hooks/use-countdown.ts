import { useEffect, useState } from 'react';

/** Counts down once per second. `restart(n)` starts again from n seconds. */
export function useCountdown(initialSeconds: number) {
  const [seconds, setSeconds] = useState(Math.max(0, initialSeconds));

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = setTimeout(() => setSeconds((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  return { seconds, restart: (next: number) => setSeconds(Math.max(0, next)) };
}

/** 45 -> "00:45" */
export function formatSeconds(total: number) {
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
