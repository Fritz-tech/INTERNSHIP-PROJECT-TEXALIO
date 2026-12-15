import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { Appearance, Platform } from 'react-native';

export type ThemePreference =
  | 'light'
  | 'white'
  | 'dark'
  | 'blackElegant'
  | 'glassmorphism'
  | 'system';

export type ThemeVariant =
  | 'light'
  | 'white'
  | 'dark'
  | 'blackElegant'
  | 'glassmorphism';

const THEME_STORAGE_KEY = '@textlio/theme_preference';

let currentPreference: ThemePreference = 'system';
let hydrated = false;
let hydratingPromise: Promise<void> | null = null;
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

function getSnapshot(): ThemePreference {
  return currentPreference;
}

function applyNativeColorScheme(pref: ThemePreference) {
  if (Platform.OS !== 'web' && typeof Appearance.setColorScheme === 'function') {
    if (pref === 'system') {
      Appearance.setColorScheme('unspecified');
    } else if (pref === 'dark' || pref === 'blackElegant') {
      Appearance.setColorScheme('dark');
    } else {
      Appearance.setColorScheme('light');
    }
  }
}

export function isThemePreferenceHydrated(): boolean {
  return hydrated;
}

export async function hydrateThemePreference(): Promise<void> {
  if (hydrated) return;
  if (hydratingPromise) return hydratingPromise;

  hydratingPromise = (async () => {
    try {
      const saved = await AsyncStorage.getItem(THEME_STORAGE_KEY);
      if (
        saved === 'light' ||
        saved === 'white' ||
        saved === 'dark' ||
        saved === 'blackElegant' ||
        saved === 'glassmorphism' ||
        saved === 'system'
      ) {
        currentPreference = saved;
        applyNativeColorScheme(saved);
        notify();
      }
    } catch {
      // Ignore storage read failures and stay on system theme.
    } finally {
      hydrated = true;
      hydratingPromise = null;
    }
  })();

  return hydratingPromise;
}

export async function setThemePreference(pref: ThemePreference): Promise<void> {
  currentPreference = pref;
  applyNativeColorScheme(pref);
  notify();

  try {
    await AsyncStorage.setItem(THEME_STORAGE_KEY, pref);
  } catch {
    // Preference still applies for this session if storage write fails.
  }
}

export function useThemePreference(): ThemePreference {
  return useSyncExternalStore(subscribe, getSnapshot, () => 'system');
}

export function resolveEffectiveScheme(
  preference: ThemePreference,
  systemScheme: 'light' | 'dark' | null | undefined
): 'light' | 'dark' {
  if (preference === 'dark' || preference === 'blackElegant') return 'dark';
  if (
    preference === 'light' ||
    preference === 'white' ||
    preference === 'glassmorphism'
  ) {
    return 'light';
  }
  return systemScheme === 'dark' ? 'dark' : 'light';
}

export function resolveThemeVariant(
  preference: ThemePreference,
  systemScheme: 'light' | 'dark' | null | undefined
): ThemeVariant {
  if (preference === 'white') return 'white';
  if (preference === 'light') return 'light';
  if (preference === 'dark') return 'dark';
  if (preference === 'blackElegant') return 'blackElegant';
  if (preference === 'glassmorphism') return 'glassmorphism';
  return systemScheme === 'dark' ? 'dark' : 'light';
}
