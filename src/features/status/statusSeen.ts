import AsyncStorage from '@react-native-async-storage/async-storage';

/** Remembers, on this device, which statuses have already been opened. */
const KEY = '@textlio/status_seen';
const MAX_IDS = 400;

export async function loadSeenStatusIds(): Promise<Set<string>> {
  try {
    const parsed = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]') as unknown;
    return new Set(
      Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []
    );
  } catch {
    return new Set();
  }
}

export async function saveSeenStatusIds(ids: Set<string>): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify([...ids].slice(-MAX_IDS)));
  } catch {
    // Only affects the "Seen" label.
  }
}
