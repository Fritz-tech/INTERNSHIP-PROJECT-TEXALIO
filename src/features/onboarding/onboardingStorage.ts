import AsyncStorage from '@react-native-async-storage/async-storage';

const ONBOARDED_KEY = 'textlio.onboarded.v1';

let cached: boolean | null = null;

/** True once this device has finished (or skipped) the intro. */
export async function hasSeenOnboarding(): Promise<boolean> {
  if (cached !== null) return cached;
  try {
    cached = (await AsyncStorage.getItem(ONBOARDED_KEY)) === '1';
  } catch {
    cached = false;
  }
  return cached;
}

export async function markOnboardingSeen(): Promise<void> {
  cached = true;
  try {
    await AsyncStorage.setItem(ONBOARDED_KEY, '1');
  } catch {
    // Not fatal: the intro may show once more.
  }
}
