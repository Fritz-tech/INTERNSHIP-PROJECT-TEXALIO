import type { VideoThumbnail } from 'expo-video';

/**
 * Video attachment types, validation, formatting, and Stream Chat upload adapter.
 */

export interface SelectedVideoAttachment {
  id: string;
  uri: string;
  fileName: string;
  mimeType: string;
  width: number;
  height: number;
  /** Video duration in milliseconds when reported by the picker. */
  durationMs?: number;
  /** File size in bytes when reported by the picker. */
  fileSize?: number;
  /** Native VideoThumbnail SharedRef generated via expo-video on iOS/Android. */
  thumbnail?: VideoThumbnail;
  /** Optional remote/string thumbnail URI. */
  thumbnailUri?: string;
}

/**
 * Attachment shape stored on chat messages and ready for Stream Chat's
 * `attachments` array (`type: 'video'`).
 */
export interface ChatVideoAttachment {
  id: string;
  uri: string;
  fileName: string;
  mimeType: string;
  width: number;
  height: number;
  durationMs?: number;
  fileSize?: number;
  thumbnail?: VideoThumbnail;
  thumbnailUri?: string;
  /** Remote CDN URL once uploaded via `channel.sendFile(...)`. */
  remoteUrl?: string;
}

export interface StreamVideoAttachment {
  type: 'video';
  asset_url: string;
  thumb_url?: string;
  title: string;
  mime_type: string;
  file_size?: number;
  duration?: number;
}

const ALLOWED_VIDEO_MIME_TYPES = new Set([
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'video/x-m4v',
  'video/3gpp',
  'video/mpeg',
]);

const ALLOWED_VIDEO_EXTENSIONS = /\.(mp4|mov|m4v|webm|3gp|mpeg|mpg)$/i;
export const MAX_VIDEO_FILE_SIZE_BYTES = 100 * 1024 * 1024; // 100 MB

/**
 * Validates that a picked asset is a supported, non-empty video file within
 * size limits. Returns an error message if invalid, or null if valid.
 */
export function validateVideoAsset(asset: {
  uri?: string | null;
  mimeType?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
}): string | null {
  if (!asset.uri || !asset.uri.trim()) {
    return 'Selected file has no valid video URI.';
  }

  const mime = asset.mimeType?.toLowerCase().trim();
  const fileName = asset.fileName ?? asset.uri.split('?')[0] ?? '';

  if (mime) {
    if (!ALLOWED_VIDEO_MIME_TYPES.has(mime) && !mime.startsWith('video/')) {
      return `"${fileName || 'File'}" is not a supported video format.`;
    }
  } else if (
    fileName &&
    !ALLOWED_VIDEO_EXTENSIONS.test(fileName) &&
    !asset.uri.startsWith('data:video/')
  ) {
    const hasExtension = /\.[a-z0-9]{2,5}$/i.test(fileName);
    if (hasExtension) {
      return `"${fileName}" is not a supported video format.`;
    }
  }

  if (
    typeof asset.fileSize === 'number' &&
    asset.fileSize > MAX_VIDEO_FILE_SIZE_BYTES
  ) {
    return `"${fileName || 'Video'}" exceeds the 100 MB limit.`;
  }

  return null;
}

/** Formats milliseconds into `m:ss` (e.g. `0:14`, `2:05`). */
export function formatVideoDuration(durationMs?: number): string {
  if (typeof durationMs !== 'number' || durationMs <= 0) return '0:00';
  const totalSeconds = Math.max(1, Math.round(durationMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

/** Formats byte counts into readable KB / MB labels. */
export function formatFileSize(bytes?: number): string | null {
  if (typeof bytes !== 'number' || bytes <= 0) return null;
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Maps a local or uploaded video attachment to Stream Chat's `video` attachment format.
 */
export function toStreamVideoAttachment(
  video: ChatVideoAttachment
): StreamVideoAttachment {
  return {
    type: 'video',
    asset_url: video.remoteUrl ?? video.uri,
    thumb_url: video.thumbnailUri,
    title: video.fileName,
    mime_type: video.mimeType,
    file_size: video.fileSize,
    duration:
      typeof video.durationMs === 'number'
        ? Math.round(video.durationMs / 1000)
        : undefined,
  };
}
