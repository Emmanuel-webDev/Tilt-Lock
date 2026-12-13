import { Vibration } from 'react-native';

/**
 * Gentle haptic feedback for lockout and park success.
 * Uses expo-haptics when its native module is present in the build,
 * and falls back safely to a brief vibration so older dev builds never crash.
 */
export async function hapticSuccess(): Promise<void> {
  try {
    const Haptics = await import('expo-haptics');
    if (typeof Haptics.notificationAsync === 'function') {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      return;
    }
  } catch {
    // Native module may be absent before the next EAS build; degrade calmly.
  }
  try {
    Vibration.vibrate(25);
  } catch {
    // Ignore on platforms without vibration support.
  }
}

export async function hapticGentle(): Promise<void> {
  try {
    const Haptics = await import('expo-haptics');
    if (typeof Haptics.impactAsync === 'function') {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      return;
    }
  } catch {
    // Fallback below.
  }
  try {
    Vibration.vibrate(15);
  } catch {
    // Ignore.
  }
}
