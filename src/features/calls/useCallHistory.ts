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
  /** An incoming call this user never answered. */
  missed: boolean;
  isGroup: boolean;
  /** "32 min", "45 s", or null when the call never connected. */
  durationLabel: string | null;
}

function formatDuration(startIso?: string, endIso?: string): string | null {
  if (!startIso || !endIso) return null;
  const secs = Math.round((Date.parse(endIso) - Date.parse(startIso)) / 1000);
  if (!Number.isFinite(secs) || secs <= 0) return null;
  if (secs < 60) return `${secs} s`;
  const mins = Math.round(secs / 60);
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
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
          const session = call.state.session;
          const incoming = !call.isCreatedByMe;
          const answered = Boolean(session?.accepted_by?.[currentUserId]);
          const missed =
            incoming &&
            (Boolean(session?.missed_by?.[currentUserId]) ||
              (!answered && Boolean(session?.ended_at ?? call.state.endedAt)));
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
            missed,
            isGroup: peer.isGroupCall,
            durationLabel: missed
              ? null
              : formatDuration(session?.started_at, session?.ended_at),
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
