import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Honours the user's system Reduce Motion preference. */
export function useReduceMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setReduced(enabled);
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      setReduced(enabled);
    });
    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  return reduced;
}
