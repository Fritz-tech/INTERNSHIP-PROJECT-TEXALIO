import { useEffect } from 'react';

import { authClient } from './auth-client';
import { refreshBlockingState, resetBlockingState } from './blocking';
import {
  connectToChat,
  disconnectFromChat,
  getStreamChatConnectionState,
} from './stream-chat';

/**
 * Keeps the Stream Chat client synchronized with the Better Auth session:
 * connects on login/session restore and disconnects when signed out.
 */
export function useStreamChatAuthSync(): void {
  const { data: sessionData, isPending } = authClient.useSession();
  const sessionUserId = sessionData?.session ? sessionData.user?.id ?? null : null;

  useEffect(() => {
    if (isPending) {
      return;
    }

    if (sessionUserId) {
      const current = getStreamChatConnectionState();
      if (current.status === 'connected' && current.userId === sessionUserId) {
        return;
      }

      void connectToChat()
        .then((client) => {
          if (client?.userID) {
            void refreshBlockingState();
          }
        })
        .catch(() => {
          // Error state is recorded in streamChat connectionState without crashing the app.
        });
      return;
    }

    const current = getStreamChatConnectionState();
    if (current.status !== 'disconnected' || current.userId !== null) {
      resetBlockingState();
      void disconnectFromChat().catch(() => {});
    }
  }, [isPending, sessionUserId]);
}
