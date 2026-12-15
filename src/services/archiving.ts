import { useSyncExternalStore } from 'react';

import { fetchAuthenticatedBackend } from './backend-api';

interface ArchivedState {
  archivedCids: string[];
  loading: boolean;
}

let state: ArchivedState = {
  archivedCids: [],
  loading: false,
};

const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): ArchivedState {
  return state;
}

export function useArchivedChats() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function isChannelArchived(cid: string): boolean {
  return state.archivedCids.includes(cid);
}

export async function refreshArchivedChats(): Promise<string[]> {
  state = { ...state, loading: true };
  notify();
  try {
    const data = await fetchAuthenticatedBackend<{
      archivedCids?: string[];
      error?: string;
    }>('/archived-chats', {
      method: 'GET',
      fallbackError: 'Could not load archived chats',
    });

    const list = Array.isArray(data.archivedCids)
      ? data.archivedCids.filter((c): c is string => typeof c === 'string')
      : [];

    state = { archivedCids: list, loading: false };
    notify();
    return list;
  } catch {
    state = { ...state, loading: false };
    notify();
    return state.archivedCids;
  }
}

export async function archiveChat(channelCid: string): Promise<void> {
  if (!state.archivedCids.includes(channelCid)) {
    state = {
      ...state,
      archivedCids: [channelCid, ...state.archivedCids],
    };
    notify();
  }

  await fetchAuthenticatedBackend<{ archived?: boolean; error?: string }>(
    '/archived-chats',
    {
      method: 'POST',
      body: { channelCid },
      fallbackError: 'Could not archive chat',
    }
  );
}

export async function unarchiveChat(channelCid: string): Promise<void> {
  state = {
    ...state,
    archivedCids: state.archivedCids.filter((cid) => cid !== channelCid),
  };
  notify();

  await fetchAuthenticatedBackend<{ archived?: boolean; error?: string }>(
    `/archived-chats/${encodeURIComponent(channelCid)}`,
    {
      method: 'DELETE',
      fallbackError: 'Could not unarchive chat',
    }
  );
}

export function resetArchivedChatsState(): void {
  state = { archivedCids: [], loading: false };
  notify();
}
