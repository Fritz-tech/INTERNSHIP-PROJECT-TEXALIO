import type { ChatAudioAttachment } from '../AudioRecording/audioTypes';

/**
 * Types, Stream Chat attachment extractors, and single-playback coordinator
 * for VoiceMessagePlayer.
 */

export type PlaybackSpeed = 1 | 1.5 | 2;
export const PLAYBACK_SPEEDS: readonly PlaybackSpeed[] = [1, 1.5, 2];

export interface VoiceMessageAttachment {
  id: string;
  /** Real local file URI or remote HTTPS audio URL from Stream Chat. */
  url: string;
  fileName?: string;
  mimeType?: string;
  /** Duration in milliseconds. */
  durationMs: number;
  /** Optional normalized waveform bars (values 0.15..1.0). */
  waveform?: number[];
}

export interface StreamMessageAttachmentLike {
  type?: string;
  asset_url?: string;
  url?: string;
  title?: string;
  mime_type?: string;
  duration?: number;
  waveform_data?: number[];
}

export interface StreamMessageLike {
  id?: string;
  attachments?: StreamMessageAttachmentLike[];
}

const DEFAULT_WAVEFORM = [
  0.38, 0.65, 0.45, 0.82, 0.58, 0.95, 0.5, 0.74, 0.42, 0.88, 0.48, 0.68, 0.36,
  0.76, 0.54, 0.4,
];

/**
 * Returns deterministic normalized bar heights for messages that do not carry
 * `waveform_data` from Stream Chat.
 */
export function buildWaveformBars(
  seedId: string,
  rawWaveform?: number[]
): number[] {
  if (Array.isArray(rawWaveform) && rawWaveform.length > 0) {
    const maxVal = Math.max(...rawWaveform, 1);
    return rawWaveform.slice(0, 20).map((val) => {
      const normalized = Math.abs(val) / maxVal;
      return Math.max(0.2, Math.min(1, normalized));
    });
  }

  let hash = 0;
  for (let i = 0; i < seedId.length; i++) {
    hash = (hash * 31 + seedId.charCodeAt(i)) | 0;
  }

  return DEFAULT_WAVEFORM.map((base, idx) => {
    const offset = (((hash >> (idx % 16)) & 0x7) - 3) * 0.06;
    return Math.max(0.22, Math.min(1, base + offset));
  });
}

/** Validates that a URI or remote URL has a usable audio scheme. */
export function isValidAudioUrl(url?: string | null): boolean {
  if (!url || !url.trim()) return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('file://') ||
    trimmed.startsWith('content://') ||
    trimmed.startsWith('ph://') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('data:audio/')
  );
}

/** Converts a local or uploaded ChatAudioAttachment into VoiceMessageAttachment. */
export function fromChatAudioAttachment(
  audio: ChatAudioAttachment
): VoiceMessageAttachment {
  return {
    id: audio.id,
    url: audio.remoteUrl ?? audio.uri,
    fileName: audio.fileName,
    mimeType: audio.mimeType,
    durationMs: audio.durationMs,
  };
}

/**
 * Extracts real audio/voiceRecording attachments from a Stream Chat message
 * without inventing fallback URLs.
 */
export function extractVoiceAttachmentsFromStreamMessage(
  message: StreamMessageLike
): VoiceMessageAttachment[] {
  if (!Array.isArray(message.attachments)) return [];

  return message.attachments
    .filter(
      (att) => att.type === 'audio' || att.type === 'voiceRecording'
    )
    .map((att, index) => {
      const resolvedUrl = (att.asset_url ?? att.url ?? '').trim();
      const durationMs =
        typeof att.duration === 'number' && Number.isFinite(att.duration)
          ? Math.max(0, att.duration * 1000)
          : 0;

      return {
        id: `${message.id ?? 'stream'}-audio-${index}`,
        url: resolvedUrl,
        fileName: att.title,
        mimeType: att.mime_type,
        durationMs,
        waveform: Array.isArray(att.waveform_data)
          ? att.waveform_data
          : undefined,
      };
    });
}

// ======================================================
// SINGLE-ACTIVE-PLAYER COORDINATOR
//
// Ensures only one voice message plays at a time across the chat list.
// ======================================================

type ActivePlaybackEntry = {
  id: string;
  pause: () => void;
};

let activePlayback: ActivePlaybackEntry | null = null;

export function claimVoicePlayback(id: string, pause: () => void): void {
  if (activePlayback && activePlayback.id !== id) {
    try {
      activePlayback.pause();
    } catch {
      // Ignore pause errors on a stale or already-unmounted player.
    }
  }
  activePlayback = { id, pause };
}

export function releaseVoicePlayback(id: string): void {
  if (activePlayback?.id === id) {
    activePlayback = null;
  }
}
