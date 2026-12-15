import { useSyncExternalStore } from 'react';
import { StreamChat } from 'stream-chat';

import { authClient } from './auth-client';
import {
  fetchAuthenticatedBackend,
  fetchAuthenticatedStreamToken,
  resolveBackendAssetUrl,
} from './backend-api';

export type StreamChatConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'error';

export interface StreamChatConnectionState {
  status: StreamChatConnectionStatus;
  userId: string | null;
  error: string | null;
}

export interface DiscoveredUser {
  id: string;
  name: string;
  username?: string | null;
  about?: string | null;
  image: string | null;
  phone?: string | null;
  joinedAt?: string | null;
}

interface UsersResponse {
  users?: {
    id?: unknown;
    name?: unknown;
    username?: unknown;
    about?: unknown;
    image?: unknown;
    phone?: unknown;
  }[];
  error?: unknown;
}

interface SingleUserResponse {
  user?: {
    id?: unknown;
    name?: unknown;
    username?: unknown;
    about?: unknown;
    image?: unknown;
    phone?: unknown;
    joinedAt?: unknown;
  };
  error?: unknown;
}

let chatClientInstance: StreamChat | null = null;
let inFlightConnect: Promise<StreamChat | null> | null = null;
let inFlightUserId: string | null = null;
let connectionGeneration = 0;

let connectionState: StreamChatConnectionState = {
  status: 'disconnected',
  userId: null,
  error: null,
};

const stateListeners = new Set<() => void>();

function setConnectionState(next: StreamChatConnectionState) {
  connectionState = next;
  stateListeners.forEach((listener) => listener());
}

function subscribeConnectionState(listener: () => void) {
  stateListeners.add(listener);
  return () => {
    stateListeners.delete(listener);
  };
}

export function getStreamChatConnectionState(): StreamChatConnectionState {
  return connectionState;
}

export function useStreamChatConnectionState(): StreamChatConnectionState {
  return useSyncExternalStore(
    subscribeConnectionState,
    getStreamChatConnectionState,
    getStreamChatConnectionState
  );
}

export function getChatClient(): StreamChat | null {
  return chatClientInstance;
}

async function fetchAuthenticatedChatToken() {
  return fetchAuthenticatedStreamToken('/chat-token', 'Chat');
}

/**
 * Connects Stream Chat as the currently authenticated Better Auth user.
 * Reuses an existing active/in-flight connection for the same user ID and
 * never accepts a client-supplied user ID.
 */
export async function connectToChat(): Promise<StreamChat | null> {
  const sessionResult = await authClient.getSession();
  const sessionUserId = sessionResult?.data?.user?.id;

  if (!sessionResult?.data?.session || !sessionUserId) {
    await disconnectFromChat();
    return null;
  }

  if (
    chatClientInstance?.userID === sessionUserId &&
    connectionState.status === 'connected'
  ) {
    return chatClientInstance;
  }

  if (inFlightConnect && inFlightUserId === sessionUserId) {
    return inFlightConnect;
  }

  const myGeneration = ++connectionGeneration;

  const task = (async (): Promise<StreamChat | null> => {
    setConnectionState({
      status: 'connecting',
      userId: sessionUserId,
      error: null,
    });

    try {
      if (
        chatClientInstance?.userID &&
        chatClientInstance.userID !== sessionUserId
      ) {
        await chatClientInstance.disconnectUser();
      }

      if (myGeneration !== connectionGeneration) {
        return null;
      }

      const { apiKey, token, user } = await fetchAuthenticatedChatToken();

      if (user.id !== sessionUserId) {
        throw new Error(
          'Authenticated Better Auth user does not match Stream Chat token user'
        );
      }

      if (myGeneration !== connectionGeneration) {
        return null;
      }

      const client = StreamChat.getInstance(apiKey);
      chatClientInstance = client;

      if (client.userID && client.userID !== user.id) {
        await client.disconnectUser();
      }

      if (client.userID !== user.id) {
        await client.connectUser(user, token);
      }

      if (myGeneration !== connectionGeneration) {
        if (client.userID) {
          await client.disconnectUser();
        }
        return null;
      }

      setConnectionState({
        status: 'connected',
        userId: user.id,
        error: null,
      });

      return client;
    } catch (error) {
      const message =
        error instanceof Error && error.message
          ? error.message
          : 'Stream Chat connection failed';

      if (myGeneration === connectionGeneration) {
        setConnectionState({
          status: 'error',
          userId: null,
          error: message,
        });
      }
      throw error;
    } finally {
      if (myGeneration === connectionGeneration) {
        inFlightConnect = null;
        inFlightUserId = null;
      }
    }
  })();

  inFlightConnect = task;
  inFlightUserId = sessionUserId;
  return task;
}

/**
 * Disconnects the Stream Chat client and clears local connection state.
 */
export async function disconnectFromChat(): Promise<void> {
  connectionGeneration++;
  inFlightConnect = null;
  inFlightUserId = null;

  try {
    if (chatClientInstance?.userID) {
      await chatClientInstance.disconnectUser();
    }
  } finally {
    setConnectionState({
      status: 'disconnected',
      userId: null,
      error: null,
    });
  }
}

/**
 * Fetches registered Textlio users from Neon PostgreSQL (excluding current user).
 */
export async function fetchDiscoveredUsers(options?: {
  query?: string;
  limit?: number;
  offset?: number;
}): Promise<DiscoveredUser[]> {
  const params = new URLSearchParams();
  if (options?.query?.trim()) {
    params.set('q', options.query.trim());
  }
  if (typeof options?.limit === 'number') {
    params.set('limit', String(options.limit));
  }
  if (typeof options?.offset === 'number') {
    params.set('offset', String(options.offset));
  }

  const suffix = params.toString();
  const payload = await fetchAuthenticatedBackend<UsersResponse>(
    suffix ? `/users?${suffix}` : '/users',
    {
      method: 'GET',
      fallbackError: 'Could not load Textlio users',
    }
  );

  if (!Array.isArray(payload.users)) {
    return [];
  }

  const users: DiscoveredUser[] = [];
  for (const entry of payload.users) {
    const id = typeof entry?.id === 'string' ? entry.id.trim() : '';
    if (!id) continue;

    const name =
      typeof entry?.name === 'string' && entry.name.trim()
        ? entry.name.trim()
        : 'Textlio User';
    const username =
      typeof entry?.username === 'string' && entry.username.trim()
        ? entry.username.trim()
        : null;
    const about =
      typeof entry?.about === 'string' && entry.about.trim()
        ? entry.about.trim()
        : null;
    const image = resolveBackendAssetUrl(
      typeof entry?.image === 'string' ? entry.image : null
    );
    const phone =
      typeof entry?.phone === 'string' && entry.phone.trim()
        ? entry.phone.trim()
        : null;

    users.push({ id, name, username, about, image, phone });
  }

  return users;
}

/**
 * Fetches public profile fields for a single Textlio user by ID.
 */
export async function fetchUserProfile(
  targetUserId: string
): Promise<DiscoveredUser | null> {
  const cleanId = targetUserId.trim();
  if (!cleanId) return null;

  const payload = await fetchAuthenticatedBackend<SingleUserResponse>(
    `/users/${encodeURIComponent(cleanId)}`,
    {
      method: 'GET',
      fallbackError: 'Could not load user profile',
    }
  );

  const entry = payload.user;
  const id = typeof entry?.id === 'string' ? entry.id.trim() : '';
  if (!id) return null;

  return {
    id,
    name:
      typeof entry?.name === 'string' && entry.name.trim()
        ? entry.name.trim()
        : 'Textlio User',
    username:
      typeof entry?.username === 'string' && entry.username.trim()
        ? entry.username.trim()
        : null,
    about:
      typeof entry?.about === 'string' && entry.about.trim()
        ? entry.about.trim()
        : null,
    image: resolveBackendAssetUrl(
      typeof entry?.image === 'string' ? entry.image : null
    ),
    phone:
      typeof entry?.phone === 'string' && entry.phone.trim()
        ? entry.phone.trim()
        : null,
    joinedAt:
      typeof entry?.joinedAt === 'string' ? entry.joinedAt : null,
  };
}

/**
 * Resolves or creates the distinct 1-to-1 Stream messaging channel between the
 * currently connected Better Auth user and the target user.
 */
export async function openDirectChannel(otherUserId: string): Promise<{
  channelId: string;
  cid: string;
}> {
  const client = getChatClient() ?? (await connectToChat());
  const currentUserId = client?.userID;

  if (!client || !currentUserId) {
    throw new Error('Chat connection is not ready yet');
  }

  const targetId = otherUserId.trim();
  if (!targetId || targetId === currentUserId) {
    throw new Error('Invalid chat recipient');
  }

  const channel = client.channel('messaging', {
    members: [{ user_id: currentUserId }, { user_id: targetId }],
  });

  await channel.watch({ presence: true });

  const cid = channel.cid;
  const channelId = channel.id || cid.split(':')[1] || cid;

  return { channelId, cid };
}

/**
 * Creates a real Stream `messaging` group channel with multiple registered
 * members and a persisted group name.
 */
export async function createGroupChannel(params: {
  name: string;
  memberIds: string[];
}): Promise<{ channelId: string; cid: string }> {
  const client = getChatClient() ?? (await connectToChat());
  const currentUserId = client?.userID;

  if (!client || !currentUserId) {
    throw new Error('Chat connection is not ready yet');
  }

  const trimmedName = params.name.trim();
  if (!trimmedName) {
    throw new Error('Group name is required');
  }

  const uniqueMemberIds = Array.from(
    new Set([
      currentUserId,
      ...params.memberIds.map((id) => id.trim()).filter(Boolean),
    ])
  );

  if (uniqueMemberIds.length < 2) {
    throw new Error('Select at least one person to add to the group');
  }

  const groupId = `group-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 7)}`;

  const channel = client.channel('messaging', groupId, {
    members: uniqueMemberIds.map((user_id) => ({ user_id })),
    custom: {
      name: trimmedName,
      is_group: true,
    },
  });

  await channel.create();
  await channel.watch({ state: true, presence: true });

  return { channelId: groupId, cid: channel.cid };
}
