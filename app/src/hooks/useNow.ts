import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/**
 * Returns the current local Date and automatically refreshes it whenever the
 * app returns to the foreground (AppState 'active') or on the given interval.
 */
export function useNow(refreshMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNow(new Date());
    });
    const timer = setInterval(() => setNow(new Date()), refreshMs);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [refreshMs]);

  return now;
}
