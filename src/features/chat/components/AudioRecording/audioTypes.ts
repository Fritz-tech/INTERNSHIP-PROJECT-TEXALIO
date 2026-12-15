/**
 * Audio recording types, formatting helpers, validation, and Stream Chat adapter.
 */

export interface RecordedAudioAttachment {
  id: string;
  uri: string;
  fileName: string;
  mimeType: string;
  /** Recorded length in milliseconds. */
  durationMs: number;
}

export interface ChatAudioAttachment {
  id: string;
  uri: string;
  fileName: string;
  mimeType: string;
  durationMs: number;
  /** Remote CDN URL once uploaded via `channel.sendFile(...)`. */
  remoteUrl?: string;
}

export interface StreamAudioAttachment {
  type: 'audio';
  asset_url: string;
  title: string;
  mime_type: string;
  duration: number;
}

export const MIN_AUDIO_DURATION_MS = 400;

/** Formats milliseconds as `m:ss` (e.g. `0:00`, `0:14`, `1:05`). */
export function formatAudioDuration(durationMs?: number): string {
  if (typeof durationMs !== 'number' || !Number.isFinite(durationMs) || durationMs <= 0) {
    return '0:00';
  }
  const totalSeconds = Math.floor(durationMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

/**
 * Validates that a stopped recording produced a usable file URI and non-trivial audio.
 */
export function validateAudioRecording(
  uri?: string | null,
  durationMs?: number
): string | null {
  if (!uri || !uri.trim()) {
    return 'No audio file was captured. Please try recording again.';
  }
  if (typeof durationMs === 'number' && durationMs < MIN_AUDIO_DURATION_MS) {
    return 'Recording was too short. Hold or record for at least a second.';
  }
  return null;
}

/**
 * Maps a local or uploaded audio recording to Stream Chat's `audio` attachment format.
 */
export function toStreamAudioAttachment(
  audio: ChatAudioAttachment
): StreamAudioAttachment {
  return {
    type: 'audio',
    asset_url: audio.remoteUrl ?? audio.uri,
    title: audio.fileName,
    mime_type: audio.mimeType,
    duration: Math.max(1, Math.round(audio.durationMs / 1000)),
  };
}
