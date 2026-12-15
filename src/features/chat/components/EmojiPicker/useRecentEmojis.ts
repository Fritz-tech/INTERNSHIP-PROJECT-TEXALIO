import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

/**
 * Recently used emojis are a LOCAL preference, not chat data, so they
 * live in AsyncStorage on the device. This is intentionally separate
 * from Stream Chat: nothing here touches your backend.
 */
const STORAGE_KEY = 'textlio.recentEmojis';
const MAX_RECENTS = 24; // 3 rows of 8 in the grid

export function useRecentEmojis() {
  const [recents, setRecents] = useState<string[]>([]);
  // Prevents saving the empty initial list over stored data before load finishes.
  const [loaded, setLoaded] = useState(false);

  // 1) Load once on mount.
  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!alive || !raw) return;
        try {
          const parsed: unknown = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setRecents(
              parsed.filter((e): e is string => typeof e === 'string').slice(0, MAX_RECENTS),
            );
          }
        } catch {
          // Corrupt data: ignore and start fresh.
        }
      })
      .catch(() => {})
      .finally(() => alive && setLoaded(true));
    return () => {
      alive = false;
    };
  }, []);

  // 2) Save whenever the list changes (after the first load).
  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(recents)).catch(() => {});
  }, [recents, loaded]);

  /** Moves the emoji to the front and removes duplicates. */
  const addRecent = useCallback((emoji: string) => {
    setRecents((prev) => [emoji, ...prev.filter((e) => e !== emoji)].slice(0, MAX_RECENTS));
  }, []);

  return { recents, addRecent };
}