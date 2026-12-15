import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import {
  formatConversationTime,
  parseStreamTimestampMs,
} from '../chat/presenceUtils';
import {
  connectToVideo,
  getVideoClient,
  resolveCallPeerInfo,
  useStreamVideoConnectionState,
} from '../../services/stream-video';

export interface CallHistoryItem {
  id: string;
  cid: string;
  peerId: string | null;
  peerName: string;
  peerImage: string | null;
  isVideo: boolean;
  direction: 'outgoing' | 'incoming';
  timeLabel: string | null;
}

/**
 * Loads real call history from Stream Video (`client.queryCalls`) without
 * inventing or caching synthetic records.
 */
export function useCallHistory() {
  const videoState = useStreamVideoConnectionState();
  const [calls, setCalls] = useState<CallHistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchHistory = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent' = 'silent') => {
      if (mode === 'initial') {
        setLoading(true);
      } else if (mode === 'refresh') {
        setRefreshing(true);
      }

      try {
        let client = getVideoClient();
        if (!client?.state.connectedUser?.id && mode !== 'silent') {
          client = await connectToVideo();
        }

        const currentUserId = client?.state.connectedUser?.id;
        if (!client || !currentUserId) {
          setCalls([]);
          return;
        }

        const response = await client.queryCalls({
          filter_conditions: {
            $or: [
              { created_by_user_id: currentUserId },
              { 'members.user_id': currentUserId },
            ],
          },
          sort: [{ field: 'created_at', direction: -1 }],
          limit: 25,
        });

        const mapped: CallHistoryItem[] = response.calls.map((call) => {
          const peer = resolveCallPeerInfo(call, currentUserId);
          const createdMs = parseStreamTimestampMs(call.state.createdAt);
          return {
            id: call.id,
            cid: call.cid,
            peerId: peer.peerId,
            peerName: peer.peerName,
            peerImage: peer.peerImage,
            isVideo: peer.isVideoCall,
            direction: call.isCreatedByMe ? 'outgoing' : 'incoming',
            timeLabel:
              createdMs !== null ? formatConversationTime(createdMs) : null,
          };
        });

        setCalls(mapped);
        setError(null);
      } catch (err) {
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'Unable to load call history';
        setError(message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    if (videoState.status === 'connected') {
      const t = setTimeout(() => {
        void fetchHistory('initial');
      }, 0);
      return () => clearTimeout(t);
    }

    if (videoState.status === 'disconnected') {
      const t = setTimeout(() => {
        setCalls([]);
        setError(null);
        setLoading(false);
      }, 0);
      return () => clearTimeout(t);
    }

    return undefined;
  }, [fetchHistory, videoState.status]);

  useFocusEffect(
    useCallback(() => {
      if (videoState.status === 'connected') {
        void fetchHistory('silent');
      }
    }, [fetchHistory, videoState.status])
  );

  const refresh = useCallback(() => fetchHistory('refresh'), [fetchHistory]);

  return {
    calls,
    loading,
    refreshing,
    error,
    refresh,
  };
}
