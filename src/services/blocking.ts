import { useSyncExternalStore } from 'react';
import type { Channel } from 'stream-chat';

import {
  fetchAuthenticatedBackend,
  resolveBackendAssetUrl,
} from './backend-api';
import { getChatClient } from './stream-chat';

export interface BlockedUserItem {
  id: string;
  name: string;
  image: string | null;
  blockedAt?: string | null;
}

export interface BlockingState {
  blockedUsers: BlockedUserItem[];
  blockedIds: string[];
  blockedByIds: string[];
  loading: boolean;
  loaded: boolean;
}

interface BlocksApiResponse {
  blockedUsers?: {
    id?: unknown;
    name?: unknown;
    image?: unknown;
    blockedAt?: unknown;
  }[];
  blockedByIds?: unknown[];
  error?: unknown;
}

interface MutateBlockResponse {
  blocked?: boolean;
  user?: {
    id?: unknown;
    name?: unknown;
    image?: unknown;
  };
  error?: unknown;
}

let state: BlockingState = {
  blockedUsers: [],
  blockedIds: [],
  blockedByIds: [],
  loading: false,
  loaded: false,
};

const listeners = new Set<() => void>();
let inFlightRefresh: Promise<BlockingState> | null = null;

function setState(next: BlockingState) {
  state = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getBlockingSnapshot(): BlockingState {
  return state;
}

export function useBlockingState(): BlockingState {
  return useSyncExternalStore(subscribe, getBlockingSnapshot, getBlockingSnapshot);
}

export function resetBlockingState(): void {
  inFlightRefresh = null;
  setState({
    blockedUsers: [],
    blockedIds: [],
    blockedByIds: [],
    loading: false,
    loaded: false,
  });
}

export function isUserBlockedByMe(userId?: string | null): boolean {
  if (!userId) return false;
  return state.blockedIds.includes(userId);
}

export function hasUserBlockedMe(userId?: string | null): boolean {
  if (!userId) return false;
  return state.blockedByIds.includes(userId);
}

export function isPairBlocked(userId?: string | null): boolean {
  return isUserBlockedByMe(userId) || hasUserBlockedMe(userId);
}

export async function refreshBlockingState(): Promise<BlockingState> {
  if (inFlightRefresh) return inFlightRefresh;

  inFlightRefresh = (async () => {
    setState({ ...state, loading: true });
    try {
      const payload = await fetchAuthenticatedBackend<BlocksApiResponse>('/blocks', {
        method: 'GET',
        fallbackError: 'Could not load blocked users',
      });

      const blockedUsers: BlockedUserItem[] = [];
      if (Array.isArray(payload.blockedUsers)) {
        for (const entry of payload.blockedUsers) {
          const id = typeof entry?.id === 'string' ? entry.id.trim() : '';
          if (!id) continue;
          blockedUsers.push({
            id,
            name:
              typeof entry?.name === 'string' && entry.name.trim()
                ? entry.name.trim()
                : 'Textlio User',
            image: resolveBackendAssetUrl(
              typeof entry?.image === 'string' ? entry.image : null
            ),
            blockedAt:
              typeof entry?.blockedAt === 'string' ? entry.blockedAt : null,
          });
        }
      }

      const blockedByIds = Array.isArray(payload.blockedByIds)
        ? payload.blockedByIds
            .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
            .map((id) => id.trim())
        : [];

      const next: BlockingState = {
        blockedUsers,
        blockedIds: blockedUsers.map((u) => u.id),
        blockedByIds,
        loading: false,
        loaded: true,
      };
      setState(next);
      return next;
    } catch {
      const next: BlockingState = { ...state, loading: false };
      setState(next);
      return next;
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}

async function notifyPeerDirectChannelBlockChange(
  targetUserId: string,
  blocked: boolean
): Promise<void> {
  try {
    const client = getChatClient();
    const currentUserId = client?.userID;
    if (!client || !currentUserId) return;

    const channel: Channel = client.channel('messaging', {
      members: [{ user_id: currentUserId }, { user_id: targetUserId }],
    });
    await channel.watch({ state: false, presence: false }).catch(() => {});
    await channel.sendEvent({
      event: {
        type: 'user_block_updated',
        custom: {
          actor_id: currentUserId,
          target_id: targetUserId,
          blocked,
        },
      },
    } as unknown as Parameters<Channel['sendEvent']>[0]);
  } catch {
    // Non-fatal; backend PostgreSQL state remains authoritative.
  }
}

export async function blockUserAccount(target: {
  id: string;
  name?: string;
  image?: string | null;
}): Promise<void> {
  const targetId = target.id.trim();
  if (!targetId) throw new Error('Invalid user');

  const res = await fetchAuthenticatedBackend<MutateBlockResponse>('/blocks', {
    method: 'POST',
    body: { targetUserId: targetId },
    fallbackError: 'Could not block user',
  });

  const savedUser: BlockedUserItem = {
    id: targetId,
    name:
      (typeof res.user?.name === 'string' && res.user.name.trim()) ||
      target.name?.trim() ||
      'Textlio User',
    image:
      resolveBackendAssetUrl(
        typeof res.user?.image === 'string' ? res.user.image : target.image
      ) ?? null,
    blockedAt: new Date().toISOString(),
  };

  const nextUsers = state.blockedUsers.some((u) => u.id === targetId)
    ? state.blockedUsers
    : [...state.blockedUsers, savedUser].sort((a, b) =>
        a.name.localeCompare(b.name)
      );

  setState({
    ...state,
    blockedUsers: nextUsers,
    blockedIds: nextUsers.map((u) => u.id),
    loaded: true,
  });

  const chatClient = getChatClient();
  if (chatClient?.userID) {
    await chatClient.blockUser(targetId).catch(() => {});
  }
  await notifyPeerDirectChannelBlockChange(targetId, true);
}

export async function unblockUserAccount(targetId: string): Promise<void> {
  const cleanId = targetId.trim();
  if (!cleanId) throw new Error('Invalid user');

  await fetchAuthenticatedBackend<MutateBlockResponse>(
    `/blocks/${encodeURIComponent(cleanId)}`,
    {
      method: 'DELETE',
      fallbackError: 'Could not unblock user',
    }
  );

  const nextUsers = state.blockedUsers.filter((u) => u.id !== cleanId);
  setState({
    ...state,
    blockedUsers: nextUsers,
    blockedIds: nextUsers.map((u) => u.id),
    loaded: true,
  });

  const chatClient = getChatClient();
  if (chatClient?.userID) {
    await chatClient.unblockUser(cleanId).catch(() => {});
  }
  await notifyPeerDirectChannelBlockChange(cleanId, false);
}
