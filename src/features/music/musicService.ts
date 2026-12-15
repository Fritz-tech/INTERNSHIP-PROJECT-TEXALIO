import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

import {
  fetchAuthenticatedBackend,
  resolveBackendAssetUrl,
  uploadBinaryMedia,
} from '@/services/backend-api';

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  sourceType: 'library' | 'online';
  audioUrl: string;
  coverUrl: string | null;
  durationSec: number | null;
}

export async function searchOnlineMusic(query = ''): Promise<MusicTrack[]> {
  const qs = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
  const data = await fetchAuthenticatedBackend<{
    tracks?: MusicTrack[];
    error?: string;
  }>(`/music/search${qs}`, {
    method: 'GET',
    fallbackError: 'Could not search online music',
  });

  return Array.isArray(data.tracks) ? data.tracks : [];
}

export async function fetchMyMusicLibrary(): Promise<MusicTrack[]> {
  const data = await fetchAuthenticatedBackend<{
    tracks?: MusicTrack[];
    error?: string;
  }>('/music/library', {
    method: 'GET',
    fallbackError: 'Could not load music library',
  });

  const tracks = Array.isArray(data.tracks) ? data.tracks : [];
  return tracks.map((track) => ({
    ...track,
    audioUrl: resolveBackendAssetUrl(track.audioUrl) || track.audioUrl,
    coverUrl: resolveBackendAssetUrl(track.coverUrl),
  }));
}

export async function saveTrackToLibrary(track: {
  title: string;
  artist: string;
  sourceType: 'library' | 'online';
  audioUrl: string;
  coverUrl?: string | null;
  durationSec?: number | null;
}): Promise<MusicTrack> {
  const data = await fetchAuthenticatedBackend<{
    track?: MusicTrack;
    error?: string;
  }>('/music/library', {
    method: 'POST',
    body: track,
    fallbackError: 'Could not save track to library',
  });

  if (!data.track) {
    throw new Error('Could not save track to library');
  }

  return {
    ...data.track,
    audioUrl: resolveBackendAssetUrl(data.track.audioUrl) || data.track.audioUrl,
    coverUrl: resolveBackendAssetUrl(data.track.coverUrl),
  };
}

export async function deleteLibraryTrack(id: string): Promise<void> {
  await fetchAuthenticatedBackend<{ deleted?: boolean; error?: string }>(
    `/music/library/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
      fallbackError: 'Could not remove track',
    }
  );
}

export async function uploadAudioToLibrary(params: {
  uri: string;
  fileName: string;
  mimeType: string;
  title: string;
  artist?: string;
  durationSec?: number | null;
}): Promise<MusicTrack> {
  const uploaded = await uploadBinaryMedia({
    uri: params.uri,
    fileName: params.fileName,
    mimeType: params.mimeType,
  });

  return saveTrackToLibrary({
    title: params.title.trim() || params.fileName.replace(/\.[^.]+$/, ''),
    artist: params.artist?.trim() || 'My Library',
    sourceType: 'library',
    audioUrl: uploaded.url,
    durationSec: params.durationSec ?? null,
  });
}

export function isLocalDocumentPickerAvailable(): boolean {
  if (Platform.OS === 'web') return true;
  return Boolean(requireOptionalNativeModule('ExpoDocumentPicker'));
}

export async function pickAndUploadLocalAudioFile(): Promise<MusicTrack | null> {
  if (!isLocalDocumentPickerAvailable()) {
    throw new Error(
      'Local audio file picker requires rebuilding your dev app once (npx expo run:android). You can record custom audio or save songs from Online Search right now.'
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
  const fileName = asset.name?.trim() || `track-${Date.now()}.mp3`;
  const cleanTitle = fileName.replace(/\.[^.]+$/, '');

  return uploadAudioToLibrary({
    uri: asset.uri,
    fileName,
    mimeType: asset.mimeType || 'audio/mpeg',
    title: cleanTitle,
    artist: 'Device Library',
  });
}
