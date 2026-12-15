import AsyncStorage from '@react-native-async-storage/async-storage';
import { type AudioSource } from 'expo-audio';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import {
  fetchMyMusicLibrary,
  uploadAudioToLibrary,
} from '@/features/music/musicService';

export type SmsNotificationMode = 'in-app-popup' | 'phone-system';

export interface BuiltinSoundItem {
  id: string;
  label: string;
  description: string;
  category: 'ringtone' | 'sms' | 'system';
  source: AudioSource;
}

export interface CustomPhoneSound {
  id: string;
  label: string;
  uri: string;
  addedAt: string;
}

export interface SoundPreferencesState {
  ringtoneId: string;
  smsToneId: string;
  smsMode: SmsNotificationMode;
  customSounds: CustomPhoneSound[];
}

export const BUILTIN_SOUNDS: BuiltinSoundItem[] = [
  {
    id: 'iphone-17-pro-max',
    label: 'iPhone 17 Pro Max Ringtone',
    description: 'Included audio · Classic modern incoming ring',
    category: 'ringtone',
    source: require('../../../assets/audio/iphone-17-pro-max-ringtone.mp3'),
  },
  {
    id: 'iphone-17-pro-original',
    label: 'iPhone 17 Pro Original',
    description: 'Included audio · Crisp Apple-style chime',
    category: 'ringtone',
    source: require('../../../assets/audio/iphone-17-pro-original-ringtone.mp3'),
  },
  {
    id: 'cute-pop-sms',
    label: 'Cute Pop (SMS Alert)',
    description: 'Included audio · Short notification pop',
    category: 'sms',
    source: require('../../../assets/audio/cute-pop-sms.mp3'),
  },
  {
    id: 'phone-default',
    label: 'Phone / System Default',
    description: 'Use your device built-in vibration & default tone',
    category: 'system',
    source: null,
  },
];

const STORAGE_KEY = 'textlio.sound_preferences.v1';

const DEFAULT_STATE: SoundPreferencesState = {
  ringtoneId: 'iphone-17-pro-max',
  smsToneId: 'cute-pop-sms',
  smsMode: 'in-app-popup',
  customSounds: [],
};

let currentState: SoundPreferencesState = { ...DEFAULT_STATE };
let hydrated = false;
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

function getSnapshot(): SoundPreferencesState {
  return currentState;
}

async function persist(next: SoundPreferencesState): Promise<void> {
  currentState = next;
  notify();
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Keep in-memory state if AsyncStorage write fails.
  }
}

export function useSoundPreferences(): SoundPreferencesState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function getSoundPreferencesSnapshot(): SoundPreferencesState {
  return currentState;
}

export async function hydrateSoundPreferences(): Promise<SoundPreferencesState> {
  if (hydrated) return currentState;
  hydrated = true;

  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return currentState;

    const parsed = JSON.parse(raw) as Partial<SoundPreferencesState>;
    currentState = {
      ringtoneId:
        typeof parsed.ringtoneId === 'string' && parsed.ringtoneId
          ? parsed.ringtoneId
          : DEFAULT_STATE.ringtoneId,
      smsToneId:
        typeof parsed.smsToneId === 'string' && parsed.smsToneId
          ? parsed.smsToneId
          : DEFAULT_STATE.smsToneId,
      smsMode:
        parsed.smsMode === 'phone-system' ? 'phone-system' : 'in-app-popup',
      customSounds: Array.isArray(parsed.customSounds)
        ? parsed.customSounds.filter(
            (item): item is CustomPhoneSound =>
              Boolean(item && typeof item.id === 'string' && typeof item.uri === 'string')
          )
        : [],
    };
    notify();
  } catch {
    // Ignore storage read failure.
  }

  return currentState;
}

export async function setRingtoneSelection(id: string): Promise<void> {
  hydrated = true;
  await persist({ ...currentState, ringtoneId: id });
}

export async function setSmsToneSelection(id: string): Promise<void> {
  hydrated = true;
  await persist({ ...currentState, smsToneId: id });
}

export async function setSmsNotificationMode(
  smsMode: SmsNotificationMode
): Promise<void> {
  hydrated = true;
  await persist({ ...currentState, smsMode });
}

export async function addCustomPhoneSound(
  sound: Omit<CustomPhoneSound, 'id' | 'addedAt'>
): Promise<CustomPhoneSound> {
  hydrated = true;
  const entry: CustomPhoneSound = {
    id: `custom-${Date.now().toString(36)}`,
    label: sound.label.trim() || 'Phone Audio',
    uri: sound.uri,
    addedAt: new Date().toISOString(),
  };

  await persist({
    ...currentState,
    customSounds: [entry, ...currentState.customSounds],
  });
  return entry;
}

export async function removeCustomPhoneSound(id: string): Promise<void> {
  hydrated = true;
  const nextCustom = currentState.customSounds.filter((s) => s.id !== id);
  await persist({
    ...currentState,
    customSounds: nextCustom,
    ringtoneId:
      currentState.ringtoneId === id
        ? DEFAULT_STATE.ringtoneId
        : currentState.ringtoneId,
    smsToneId:
      currentState.smsToneId === id
        ? DEFAULT_STATE.smsToneId
        : currentState.smsToneId,
  });
}

export function resolveSoundLabel(
  id: string,
  customSounds: CustomPhoneSound[]
): string {
  const builtin = BUILTIN_SOUNDS.find((item) => item.id === id);
  if (builtin) return builtin.label;
  const custom = customSounds.find((item) => item.id === id);
  if (custom) return custom.label;
  return 'Phone / System Default';
}

export function resolveAudioSourceById(
  id: string,
  customSounds: CustomPhoneSound[]
): AudioSource {
  const builtin = BUILTIN_SOUNDS.find((item) => item.id === id);
  if (builtin) return builtin.source;
  const custom = customSounds.find((item) => item.id === id);
  if (custom?.uri) return { uri: custom.uri };
  return null;
}

export async function importSoundFileFromPhone(
  target: 'ringtone' | 'sms'
): Promise<CustomPhoneSound | null> {
  const hasNativePicker =
    Platform.OS === 'web' || Boolean(requireOptionalNativeModule('ExpoDocumentPicker'));

  if (!hasNativePicker) {
    // Check if user already saved/recorded tracks in their personal Music Library on the backend
    const library = await fetchMyMusicLibrary().catch(() => []);
    if (library.length > 0) {
      const latest = library[0];
      const added = await addCustomPhoneSound({
        label: latest.title,
        uri: latest.audioUrl,
      });
      if (target === 'ringtone') {
        await setRingtoneSelection(added.id);
      } else {
        await setSmsToneSelection(added.id);
      }
      return added;
    }

    throw new Error(
      'Direct phone file browsing requires rebuilding your Android dev client once (npx expo run:android). Alternatively, record an audio clip in Music -> My Library and it can be imported here immediately.'
    );
  }

  const DocumentPicker = await import('expo-document-picker');
  const result = await DocumentPicker.getDocumentAsync({
    type: 'audio/*',
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets?.[0]) {
    return null;
  }

  const asset = result.assets[0];
  const fileName = asset.name?.trim() || `phone-audio-${Date.now()}.mp3`;
  const label = fileName.replace(/\.[^.]+$/, '');

  // Persist audio to backend library if authenticated so URI works reliably long-term,
  // falling back cleanly to local cached file URI if offline.
  let finalUri = asset.uri;
  try {
    const uploaded = await uploadAudioToLibrary({
      uri: asset.uri,
      fileName,
      mimeType: asset.mimeType || 'audio/mpeg',
      title: label,
      artist: 'Phone Audio',
    });
    if (uploaded?.audioUrl) {
      finalUri = uploaded.audioUrl;
    }
  } catch {
    // Keep local cached file URI if offline.
  }

  const added = await addCustomPhoneSound({ label, uri: finalUri });
  if (target === 'ringtone') {
    await setRingtoneSelection(added.id);
  } else {
    await setSmsToneSelection(added.id);
  }
  return added;
}
