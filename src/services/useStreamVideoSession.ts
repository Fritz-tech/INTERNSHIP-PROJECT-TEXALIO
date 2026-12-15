import { useEffect } from 'react';

import { authClient } from './auth-client';
import {
  connectToVideo,
  disconnectFromVideo,
  getStreamVideoConnectionState,
} from './stream-video';

/**
 * Keeps the Stream Video client synchronized with the Better Auth session:
 * connects on login/session restore and disconnects on logout.
 */
export function useStreamVideoAuthSync(): void {
  const { data: sessionData, isPending } = authClient.useSession();
  const sessionUserId = sessionData?.session
    ? (sessionData.user?.id ?? null)
    : null;

  useEffect(() => {
    if (isPending) {
      return;
    }

    if (sessionUserId) {
      const current = getStreamVideoConnectionState();
      if (current.status === 'connected' && current.userId === sessionUserId) {
        return;
      }

      void connectToVideo().catch(() => {
        // Error is tracked in connectionState; screens surface actionable retries if needed.
      });
      return;
    }

    const current = getStreamVideoConnectionState();
    if (current.status !== 'disconnected' || current.userId !== null) {
      void disconnectFromVideo().catch(() => {});
    }
  }, [isPending, sessionUserId]);
}
