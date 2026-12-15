import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { getStickerById, type StickerItem } from './stickerData';

/**
 * Recently used stickers are stored locally on the device via AsyncStorage.
 * Only compact sticker IDs are persisted so updating sticker art/labels
 * automatically applies to existing recents.
 */
const STORAGE_KEY = 'textlio.recentStickers';
const MAX_RECENTS = 16; // 4 rows of 4 in the sticker grid

export function useRecentStickers() {
  const [recentIds, setRecentIds] = useState<string[]>([]);
  // Prevents writing the empty initial array over saved stickers before load completes.
  const [loaded, setLoaded] = useState(false);

  // 1) Load persisted sticker IDs once on mount.
  useEffect(() => {
    let alive = true;

    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!alive || !raw) return;
        try {
          const parsed: unknown = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            const validIds = parsed
              .filter(
                (id): id is string =>
                  typeof id === 'string' && getStickerById(id) !== undefined
              )
              .slice(0, MAX_RECENTS);
            setRecentIds(validIds);
          }
        } catch {
          // Ignore corrupted local storage and start fresh.
        }
      })
      .catch(() => {})
      .finally(() => {
        if (alive) {
          setLoaded(true);
        }
      });

    return () => {
      alive = false;
    };
  }, []);

  // 2) Persist updates once initial load has finished.
  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(recentIds)).catch(() => {});
  }, [recentIds, loaded]);

  /** Moves a selected sticker ID to the front and deduplicates. */
  const addRecentSticker = useCallback((stickerId: string) => {
    if (!getStickerById(stickerId)) return;
    setRecentIds((prev) =>
      [stickerId, ...prev.filter((id) => id !== stickerId)].slice(0, MAX_RECENTS)
    );
  }, []);

  /** Clears all locally stored recent stickers. */
  const clearRecentStickers = useCallback(() => {
    setRecentIds([]);
  }, []);

  const recentStickers = useMemo<StickerItem[]>(
    () =>
      recentIds
        .map((id) => getStickerById(id))
        .filter((item): item is StickerItem => item !== undefined),
    [recentIds]
  );

  return {
    recentStickers,
    addRecentSticker,
    clearRecentStickers,
  };
}
