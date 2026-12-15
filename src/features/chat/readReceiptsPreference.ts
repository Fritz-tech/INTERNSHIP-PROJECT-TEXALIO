import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

const STORAGE_KEY = 'textlio.read_receipts_enabled.v1';

let readReceiptsEnabled = true;
let hydrated = false;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): boolean {
  return readReceiptsEnabled;
}

export function getReadReceiptsEnabled(): boolean {
  return readReceiptsEnabled;
}

export function useReadReceiptsPreference(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export async function hydrateReadReceiptsPreference(): Promise<boolean> {
  if (hydrated) return readReceiptsEnabled;
  hydrated = true;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw === '0' || raw === 'false') {
      readReceiptsEnabled = false;
    } else {
      readReceiptsEnabled = true;
    }
    notify();
  } catch {
    // Keep default true if storage read fails.
  }
  return readReceiptsEnabled;
}

export async function setReadReceiptsPreference(enabled: boolean): Promise<void> {
  hydrated = true;
  readReceiptsEnabled = enabled;
  notify();
  try {
    await AsyncStorage.setItem(STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage persistence failure.
  }
}
