import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { EventHandler } from 'stream-chat';

import { resolveBackendAssetUrl } from '../../services/backend-api';
import {
  getChatClient,
  useStreamChatConnectionState,
} from '../../services/stream-chat';
import {
  formatLastSeenStatus,
  parseStreamTimestampMs,
  usePresenceClock,
} from './presenceUtils';

interface PeerPresenceState {
  targetUserId: string | null;
  peerImage: string | null;
  online: boolean;
  lastActiveMs: number | null;
}

const INITIAL_PRESENCE: PeerPresenceState = {
  targetUserId: null,
  peerImage: null,
  online: false,
  lastActiveMs: null,
};

/**
 * Resolves and subscribes to the other participant's live Stream presence
 * (`online` + real `last_active`) for an individual 1-to-1 chat screen.
 */
export function useChannelPeerPresence({
  channelId,
  peerId,
}: {
  channelId?: string;
  peerId?: string;
}) {
  const connectionState = useStreamChatConnectionState();
  const [presence, setPresence] = useState<PeerPresenceState>(INITIAL_PRESENCE);
  const resolveGenerationRef = useRef(0);

  const normalizedChannelId =
    typeof channelId === 'string' ? channelId.trim() : '';
  const normalizedPeerId = typeof peerId === 'string' ? peerId.trim() : '';

  const refreshPeerPresence = useCallback(async () => {
    const client = getChatClient();
    const currentUserId = client?.userID;

    if (!client || !currentUserId) {
      return;
    }

    const generation = ++resolveGenerationRef.current;

    let resolvedUserId =
      normalizedPeerId && normalizedPeerId !== currentUserId
        ? normalizedPeerId
        : '';

    let initialOnline = false;
    let initialLastActiveMs: number | null = null;
    let initialPeerImage: string | null = null;

    if (normalizedChannelId) {
      const existingChannel = client.channel('messaging', normalizedChannelId);

      // Watch existing channel with presence enabled when it already exists or
      // inspect cached members when opened from Chats.
      const cachedMembers = Object.values(existingChannel.state?.members ?? {});
      if (cachedMembers.length > 0 && !resolvedUserId) {
        const peerMember = cachedMembers.find(
          (m) => m.user_id && m.user_id !== currentUserId
        );
        if (peerMember?.user_id) {
          resolvedUserId = peerMember.user_id;
          initialOnline = peerMember.user?.online === true;
          initialLastActiveMs = parseStreamTimestampMs(
            peerMember.user?.last_active
          );
          initialPeerImage = resolveBackendAssetUrl(
            typeof peerMember.user?.image === 'string'
              ? peerMember.user.image
              : null
          );
        }
      }

      if (!resolvedUserId) {
        try {
          await existingChannel.watch({ presence: true });
          if (generation !== resolveGenerationRef.current) return;

          const members = Object.values(existingChannel.state?.members ?? {});
          const peerMember = members.find(
            (m) => m.user_id && m.user_id !== currentUserId
          );
          if (peerMember?.user_id) {
            resolvedUserId = peerMember.user_id;
            initialOnline = peerMember.user?.online === true;
            initialLastActiveMs = parseStreamTimestampMs(
              peerMember.user?.last_active
            );
            initialPeerImage = resolveBackendAssetUrl(
              typeof peerMember.user?.image === 'string'
                ? peerMember.user.image
                : null
            );
          }
        } catch {
          // Channel may not exist (e.g., placeholder route); fall back safely.
        }
      }
    }

    if (generation !== resolveGenerationRef.current) return;

    if (!resolvedUserId) {
      setPresence(INITIAL_PRESENCE);
      return;
    }

    try {
      const response = await client.queryUsers({
        payload: {
          filter_conditions: { id: { $in: [resolvedUserId] } },
          presence: true,
          limit: 1,
        },
      });

      if (generation !== resolveGenerationRef.current) return;

      const streamUser = response.users[0];
      if (streamUser?.id === resolvedUserId) {
        setPresence({
          targetUserId: resolvedUserId,
          peerImage:
            resolveBackendAssetUrl(
              typeof streamUser.image === 'string' ? streamUser.image : null
            ) ?? initialPeerImage,
          online: streamUser.online === true,
          lastActiveMs:
            parseStreamTimestampMs(streamUser.last_active) ??
            initialLastActiveMs,
        });
        return;
      }
    } catch {
      // Keep member-derived fallback if queryUsers transiently fails.
    }

    if (generation !== resolveGenerationRef.current) return;

    setPresence({
      targetUserId: resolvedUserId,
      peerImage: initialPeerImage,
      online: initialOnline,
      lastActiveMs: initialLastActiveMs,
    });
  }, [normalizedChannelId, normalizedPeerId]);

  useEffect(() => {
    if (connectionState.status === 'connected') {
      const timer = setTimeout(() => {
        void refreshPeerPresence();
      }, 0);
      return () => clearTimeout(timer);
    }

    if (connectionState.status === 'disconnected') {
      resolveGenerationRef.current++;
      const timer = setTimeout(() => {
        setPresence(INITIAL_PRESENCE);
      }, 0);
      return () => clearTimeout(timer);
    }

    return undefined;
  }, [connectionState.status, refreshPeerPresence]);

  useFocusEffect(
    useCallback(() => {
      if (connectionState.status === 'connected') {
        void refreshPeerPresence();
      }
    }, [connectionState.status, refreshPeerPresence])
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && connectionState.status === 'connected') {
        void refreshPeerPresence();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [connectionState.status, refreshPeerPresence]);

  useEffect(() => {
    const client = getChatClient();
    const targetUserId = presence.targetUserId;

    if (
      connectionState.status !== 'connected' ||
      !client ||
      !client.userID ||
      !targetUserId
    ) {
      return undefined;
    }

    const handlePresenceChanged: EventHandler<'user.presence.changed'> = (
      event
    ) => {
      const eventUser = event.user;
      if (eventUser?.id !== targetUserId) return;

      setPresence((prev) => ({
        ...prev,
        targetUserId,
        online: eventUser.online === true,
        lastActiveMs:
          parseStreamTimestampMs(eventUser.last_active) ?? prev.lastActiveMs,
      }));
    };

    const handleUserUpdated: EventHandler<'user.updated'> = (event) => {
      const eventUser = event.user;
      if (eventUser?.id !== targetUserId) return;

      setPresence((prev) => ({
        targetUserId,
        peerImage:
          eventUser.image !== undefined
            ? resolveBackendAssetUrl(
                typeof eventUser.image === 'string' ? eventUser.image : null
              )
            : prev.peerImage,
        online:
          typeof eventUser.online === 'boolean'
            ? eventUser.online
            : prev.online,
        lastActiveMs:
          parseStreamTimestampMs(eventUser.last_active) ?? prev.lastActiveMs,
      }));
    };

    const handleReconnect = () => {
      void refreshPeerPresence();
    };

    const subscriptions = [
      client.on('user.presence.changed', handlePresenceChanged),
      client.on('user.updated', handleUserUpdated),
      client.on('connection.recovered', handleReconnect),
      client.on('health.check', handleReconnect),
    ];

    return () => {
      subscriptions.forEach((sub) => sub.unsubscribe());
    };
  }, [
    connectionState.status,
    connectionState.userId,
    presence.targetUserId,
    refreshPeerPresence,
  ]);

  const nowMs = usePresenceClock(
    !presence.online && presence.lastActiveMs !== null
  );

  const formatted = useMemo(
    () =>
      formatLastSeenStatus({
        online: presence.online,
        lastActiveMs: presence.lastActiveMs,
        nowMs,
      }),
    [presence.lastActiveMs, presence.online, nowMs]
  );

  return {
    isOnline: formatted.isOnline,
    statusLabel: formatted.label,
    lastActiveMs: presence.lastActiveMs,
    peerId: presence.targetUserId,
    peerImage: presence.peerImage,
  };
}
