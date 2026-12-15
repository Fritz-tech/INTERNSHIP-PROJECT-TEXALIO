import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

export type VisibilityOption = 'everyone' | 'contacts' | 'nobody';

export interface SettingsPreferencesState {
  messageNotifications: boolean;
  groupNotifications: boolean;
  showMessagePreviews: boolean;
  inAppBanners: boolean;
  sounds: boolean;
  lastSeenVisibility: VisibilityOption;
  profilePhotoVisibility: VisibilityOption;
  typingIndicator: boolean;
}

const STORAGE_KEY = 'textlio.settings_preferences.v1';

const DEFAULT_PREFERENCES: SettingsPreferencesState = {
  messageNotifications: true,
  groupNotifications: true,
  showMessagePreviews: true,
  inAppBanners: true,
  sounds: true,
  lastSeenVisibility: 'contacts',
  profilePhotoVisibility: 'everyone',
  typingIndicator: true,
};

let currentPreferences: SettingsPreferencesState = { ...DEFAULT_PREFERENCES };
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

function getSnapshot(): SettingsPreferencesState {
  return currentPreferences;
}

function isVisibility(value: unknown): value is VisibilityOption {
  return value === 'everyone' || value === 'contacts' || value === 'nobody';
}

export function useSettingsPreferences(): SettingsPreferencesState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export async function hydrateSettingsPreferences(): Promise<SettingsPreferencesState> {
  if (hydrated) return currentPreferences;
  hydrated = true;

  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return currentPreferences;

    const parsed = JSON.parse(raw) as Partial<SettingsPreferencesState>;
    currentPreferences = {
      messageNotifications:
        typeof parsed.messageNotifications === 'boolean'
          ? parsed.messageNotifications
          : DEFAULT_PREFERENCES.messageNotifications,
      groupNotifications:
        typeof parsed.groupNotifications === 'boolean'
          ? parsed.groupNotifications
          : DEFAULT_PREFERENCES.groupNotifications,
      showMessagePreviews:
        typeof parsed.showMessagePreviews === 'boolean'
          ? parsed.showMessagePreviews
          : DEFAULT_PREFERENCES.showMessagePreviews,
      inAppBanners:
        typeof parsed.inAppBanners === 'boolean'
          ? parsed.inAppBanners
          : DEFAULT_PREFERENCES.inAppBanners,
      sounds:
        typeof parsed.sounds === 'boolean'
          ? parsed.sounds
          : DEFAULT_PREFERENCES.sounds,
      lastSeenVisibility: isVisibility(parsed.lastSeenVisibility)
        ? parsed.lastSeenVisibility
        : DEFAULT_PREFERENCES.lastSeenVisibility,
      profilePhotoVisibility: isVisibility(parsed.profilePhotoVisibility)
        ? parsed.profilePhotoVisibility
        : DEFAULT_PREFERENCES.profilePhotoVisibility,
      typingIndicator:
        typeof parsed.typingIndicator === 'boolean'
          ? parsed.typingIndicator
          : DEFAULT_PREFERENCES.typingIndicator,
    };
    notify();
  } catch {
    // Keep defaults if local storage is unavailable or corrupted.
  }

  return currentPreferences;
}

export async function setSettingsPreference<
  K extends keyof SettingsPreferencesState,
>(key: K, value: SettingsPreferencesState[K]): Promise<void> {
  hydrated = true;
  currentPreferences = {
    ...currentPreferences,
    [key]: value,
  };
  notify();

  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(currentPreferences));
  } catch {
    // Ignore storage write errors.
  }
}
