import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { Channel, EventHandler } from 'stream-chat';

import { resolveBackendAssetUrl } from '../../services/backend-api';
import {
  connectToChat,
  DiscoveredUser,
  fetchDiscoveredUsers,
  getChatClient,
  useStreamChatConnectionState,
} from '../../services/stream-chat';
import {
  formatConversationTime,
  formatLastSeenStatus,
  parseStreamTimestampMs,
  usePresenceClock,
} from './presenceUtils';

export interface OnlineUserItem {
  id: string;
  name: string;
  image: string | null;
  online: boolean;
  lastActiveMs: number | null;
}

export interface ConversationItem {
  id: string;
  cid: string;
  name: string;
  image: string | null;
  otherUserId: string | null;
  online: boolean;
  lastActiveMs: number | null;
  statusLabel: string | null;
  lastMessage: string;
  lastMessageAt: string | null;
  lastMessageStatus: 'Sent' | 'Read' | null;
  unreadCount: number;
}

interface PresenceRecord {
  online: boolean;
  lastActiveMs: number | null;
}

function extractLastMessagePreview(channel: Channel): string {
  const lastMsg = channel.messagePaginator.latestMessage;
  if (!lastMsg) {
    return 'No messages yet';
  }

  const text = typeof lastMsg.text === 'string' ? lastMsg.text.trim() : '';
  if (text) {
    return text;
  }

  if (Array.isArray(lastMsg.attachments) && lastMsg.attachments.length > 0) {
    return 'Attachment';
  }

  return 'Message';
}

export function useChatsDirectory() {
  const connectionState = useStreamChatConnectionState();

  const [discoveredUsers, setDiscoveredUsers] = useState<DiscoveredUser[]>([]);
  const [presenceById, setPresenceById] = useState<
    Record<string, PresenceRecord>
  >({});
  const [channels, setChannels] = useState<Channel[]>([]);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const syncGenerationRef = useRef(0);
  const discoveredIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    discoveredIdsRef.current = new Set(discoveredUsers.map((u) => u.id));
  }, [discoveredUsers]);

  const queryChannels = useCallback(async (currentUserId: string) => {
    const client = getChatClient();
    if (!client || client.userID !== currentUserId) {
      return [] as Channel[];
    }

    return client.queryChannelsAndHydrate({
      filter_conditions: {
        type: 'messaging',
        members: { $in: [currentUserId] },
      },
      sort: [{ field: 'last_message_at', direction: -1 }],
      watch: true,
      state: true,
      presence: true,
      limit: 30,
    });
  }, []);

  const syncDirectory = useCallback(
    async (mode: 'initial' | 'silent' | 'refresh' = 'silent') => {
      const generation = ++syncGenerationRef.current;

      if (mode === 'refresh') {
        setRefreshing(true);
      }

      try {
        let client = getChatClient();
        if (!client?.userID && mode !== 'silent') {
          client = await connectToChat();
        }

        const users = await fetchDiscoveredUsers({ limit: 100 });
        if (generation !== syncGenerationRef.current) return;

        setDiscoveredUsers(users);

        const activeClient = getChatClient();
        const currentUserId = activeClient?.userID;

        if (!activeClient || !currentUserId) {
          setPresenceById({});
          setChannels([]);
          setError(connectionState.error);
          return;
        }

        const nextPresence: Record<string, PresenceRecord> = {};

        for (let i = 0; i < users.length; i += 100) {
          const batchIds = users.slice(i, i + 100).map((u) => u.id);
          const presenceResult = await activeClient.queryUsers({
            payload: {
              filter_conditions: { id: { $in: batchIds } },
              presence: true,
              limit: batchIds.length,
            },
          });

          if (generation !== syncGenerationRef.current) return;

          for (const streamUser of presenceResult.users) {
            if (!streamUser?.id) continue;
            nextPresence[streamUser.id] = {
              online: streamUser.online === true,
              lastActiveMs: parseStreamTimestampMs(streamUser.last_active),
            };
          }
        }

        const nextChannels = await queryChannels(currentUserId);
        if (generation !== syncGenerationRef.current) return;

        setPresenceById(nextPresence);
        setChannels(nextChannels);
        setError(null);
      } catch (err) {
        if (generation !== syncGenerationRef.current) return;
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'Unable to load chats right now';
        setError(message);
      } finally {
        if (generation === syncGenerationRef.current) {
          setHasLoadedOnce(true);
          setRefreshing(false);
        }
      }
    },
    [connectionState.error, queryChannels]
  );

  // Sync when Stream connection transitions to connected, and reset on disconnect via microtask.
  useEffect(() => {
    if (connectionState.status === 'connected') {
      const timer = setTimeout(() => {
        void syncDirectory('initial');
      }, 0);
      return () => clearTimeout(timer);
    }

    if (connectionState.status === 'disconnected') {
      syncGenerationRef.current++;
      const timer = setTimeout(() => {
        setDiscoveredUsers([]);
        setPresenceById({});
        setChannels([]);
        setHasLoadedOnce(false);
        setError(null);
      }, 0);
      return () => clearTimeout(timer);
    }

    return undefined;
  }, [connectionState.status, syncDirectory]);

  // Refresh when returning to the Chats tab.
  useFocusEffect(
    useCallback(() => {
      if (connectionState.status === 'connected') {
        void syncDirectory('silent');
      }
    }, [connectionState.status, syncDirectory])
  );

  // Refresh when app returns to foreground.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && connectionState.status === 'connected') {
        void syncDirectory('silent');
      }
    });

    return () => {
      subscription.remove();
    };
  }, [connectionState.status, syncDirectory]);

  // Subscribe to real-time Stream Chat presence, profile, and channel events.
  useEffect(() => {
    const client = getChatClient();
    const currentUserId = client?.userID;

    if (
      connectionState.status !== 'connected' ||
      !client ||
      !currentUserId
    ) {
      return undefined;
    }

    const refreshChannelsOnly = async () => {
      try {
        const updated = await queryChannels(currentUserId);
        setChannels(updated);
      } catch {
        // Ignore transient listener refresh errors; pull-to-refresh recovers.
      }
    };

    const handlePresenceChanged: EventHandler<'user.presence.changed'> = (
      event
    ) => {
      const eventUser = event.user;
      if (!eventUser?.id || eventUser.id === currentUserId) return;

      const isOnline = eventUser.online === true;
      const parsedLastActiveMs = parseStreamTimestampMs(eventUser.last_active);

      setPresenceById((prev) => ({
        ...prev,
        [eventUser.id]: {
          online: isOnline,
          lastActiveMs:
            parsedLastActiveMs ?? prev[eventUser.id]?.lastActiveMs ?? null,
        },
      }));

      if (isOnline && !discoveredIdsRef.current.has(eventUser.id)) {
        void syncDirectory('silent');
      }
    };

    const handleUserUpdated: EventHandler<'user.updated'> = (event) => {
      const eventUser = event.user;
      if (!eventUser?.id || eventUser.id === currentUserId) return;

      const parsedLastActiveMs = parseStreamTimestampMs(eventUser.last_active);
      if (typeof eventUser.online === 'boolean' || parsedLastActiveMs !== null) {
        setPresenceById((prev) => ({
          ...prev,
          [eventUser.id]: {
            online:
              typeof eventUser.online === 'boolean'
                ? eventUser.online
                : (prev[eventUser.id]?.online ?? false),
            lastActiveMs:
              parsedLastActiveMs ?? prev[eventUser.id]?.lastActiveMs ?? null,
          },
        }));
      }

      const nextName =
        typeof eventUser.name === 'string' && eventUser.name.trim()
          ? eventUser.name.trim()
          : null;
      const nextImage =
        typeof eventUser.image === 'string' && eventUser.image.trim()
          ? eventUser.image.trim()
          : null;

      if (nextName || eventUser.image !== undefined) {
        setDiscoveredUsers((prev) =>
          prev.map((user) =>
            user.id === eventUser.id
              ? {
                  ...user,
                  name: nextName ?? user.name,
                  image: eventUser.image === undefined ? user.image : nextImage,
                }
              : user
          )
        );
      }
    };

    const handleChannelEvent = () => {
      void refreshChannelsOnly();
    };

    const handleConnectionRecovered = () => {
      void syncDirectory('silent');
    };

    const subscriptions = [
      client.on('user.presence.changed', handlePresenceChanged),
      client.on('user.updated', handleUserUpdated),
      client.on('connection.recovered', handleConnectionRecovered),
      client.on('health.check', handleConnectionRecovered),
      client.on('message.new', handleChannelEvent),
      client.on('notification.message_new', handleChannelEvent),
      client.on('notification.added_to_channel', handleChannelEvent),
      client.on('notification.mark_read', handleChannelEvent),
      client.on('channel.updated', handleChannelEvent),
      client.on('channel.deleted', handleChannelEvent),
    ];

    return () => {
      subscriptions.forEach((sub) => sub.unsubscribe());
    };
  }, [connectionState.status, connectionState.userId, queryChannels, syncDirectory]);

  const discoveredMap = useMemo(() => {
    const map = new Map<string, DiscoveredUser>();
    for (const user of discoveredUsers) {
      map.set(user.id, user);
    }
    return map;
  }, [discoveredUsers]);

  const onlineUsers = useMemo<OnlineUserItem[]>(() => {
    return discoveredUsers
      .filter((user) => presenceById[user.id]?.online === true)
      .map((user) => ({
        id: user.id,
        name: user.name,
        image: user.image,
        online: true,
        lastActiveMs: presenceById[user.id]?.lastActiveMs ?? null,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [discoveredUsers, presenceById]);

  const hasOfflineLastSeen = useMemo(
    () =>
      channels.some((channel) => {
        const members = Object.values(channel.state?.members ?? {});
        const currentUserId = getChatClient()?.userID ?? connectionState.userId;
        const otherMembers = currentUserId
          ? members.filter((m) => m.user_id && m.user_id !== currentUserId)
          : members;
        if (otherMembers.length !== 1) return false;
        const otherId = otherMembers[0]?.user_id;
        if (!otherId) return false;
        const record = presenceById[otherId];
        const isOnline =
          record?.online === true || otherMembers[0]?.user?.online === true;
        const lastActiveMs =
          record?.lastActiveMs ??
          parseStreamTimestampMs(otherMembers[0]?.user?.last_active);
        return !isOnline && lastActiveMs !== null;
      }),
    [channels, connectionState.userId, presenceById]
  );

  const nowMs = usePresenceClock(hasOfflineLastSeen);

  const conversations = useMemo<ConversationItem[]>(() => {
    const currentUserId = getChatClient()?.userID ?? connectionState.userId;

    return channels.map((channel) => {
      const members = Object.values(channel.state?.members ?? {});
      const otherMembers = currentUserId
        ? members.filter((m) => m.user_id && m.user_id !== currentUserId)
        : members;

      const isDirect = otherMembers.length === 1;
      const primaryMember = otherMembers[0];
      const otherUserId = isDirect ? (primaryMember?.user_id ?? null) : null;
      const discovered = otherUserId ? discoveredMap.get(otherUserId) : null;

      const customData = channel.data?.custom as
        | Record<string, unknown>
        | undefined;
      const rawCustomName = customData?.name;
      const customChannelName =
        typeof rawCustomName === 'string' && rawCustomName.trim()
          ? rawCustomName.trim()
          : null;

      let name = customChannelName ?? '';
      if (!name) {
        if (discovered?.name) {
          name = discovered.name;
        } else if (otherMembers.length > 0) {
          const memberNames = otherMembers
            .map((m) =>
              typeof m.user?.name === 'string' ? m.user.name.trim() : ''
            )
            .filter(Boolean);
          name = memberNames.join(', ');
        }
      }
      if (!name) {
        name = 'Conversation';
      }

      const streamMemberImage = resolveBackendAssetUrl(
        typeof primaryMember?.user?.image === 'string' &&
          primaryMember.user.image.trim()
          ? primaryMember.user.image.trim()
          : null
      );
      const image = isDirect ? (discovered?.image ?? streamMemberImage) : null;

      const presenceRecord = otherUserId
        ? presenceById[otherUserId]
        : undefined;

      const online =
        isDirect && otherUserId
          ? presenceRecord?.online === true ||
            primaryMember?.user?.online === true
          : false;

      const lastActiveMs =
        isDirect && otherUserId
          ? (presenceRecord?.lastActiveMs ??
            parseStreamTimestampMs(primaryMember?.user?.last_active))
          : null;

      const statusLabel = isDirect
        ? formatLastSeenStatus({
            online,
            lastActiveMs,
            nowMs,
          }).label
        : null;

      const lastMsg = channel.messagePaginator.latestMessage;
      const lastMessageAt = formatConversationTime(
        lastMsg?.created_at ?? channel.messagePaginator.latestMessageAt
      );

      let lastMessageStatus: 'Sent' | 'Read' | null = null;
      if (lastMsg && currentUserId && lastMsg.user?.id === currentUserId) {
        const msgCreatedMs = parseStreamTimestampMs(lastMsg.created_at);
        const readStates = Object.values(channel.state?.read ?? {});
        const isReadByPeer =
          msgCreatedMs !== null &&
          readStates.some((entry) => {
            if (!entry?.user?.id || entry.user.id === currentUserId) return false;
            const lastReadMs = parseStreamTimestampMs(entry.last_read);
            return lastReadMs !== null && lastReadMs >= msgCreatedMs;
          });
        lastMessageStatus = isReadByPeer ? 'Read' : 'Sent';
      }

      const unreadCount =
        typeof channel.countUnread === 'function' ? channel.countUnread() : 0;

      const cid = channel.cid;
      const id = channel.id || cid.split(':')[1] || cid;

      return {
        id,
        cid,
        name,
        image,
        otherUserId,
        online,
        lastActiveMs,
        statusLabel,
        lastMessage: extractLastMessagePreview(channel),
        lastMessageAt,
        lastMessageStatus,
        unreadCount,
      };
    });
  }, [channels, connectionState.userId, discoveredMap, nowMs, presenceById]);

  const refresh = useCallback(() => syncDirectory('refresh'), [syncDirectory]);

  const loading =
    connectionState.status === 'connecting' ||
    (connectionState.status === 'connected' && !hasLoadedOnce);

  const visibleError =
    connectionState.status === 'error'
      ? (error ?? connectionState.error ?? 'Chat connection failed')
      : error;

  return {
    connectionStatus: connectionState.status,
    discoveredUsersCount: discoveredUsers.length,
    onlineUsers,
    conversations,
    loading,
    refreshing,
    error: visibleError,
    refresh,
  };
}
