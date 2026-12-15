/**
 * Image attachment types, validation helpers, and Stream Chat upload adapter.
 */

export interface SelectedImageAttachment {
  id: string;
  uri: string;
  fileName: string;
  mimeType: string;
  width: number;
  height: number;
  fileSize?: number;
}

/**
 * Attachment shape stored on chat messages and ready for Stream Chat's
 * `attachments` array (`type: 'image'`).
 */
export interface ChatImageAttachment {
  id: string;
  uri: string;
  fileName: string;
  mimeType: string;
  width: number;
  height: number;
  /** Remote CDN URL once uploaded via `channel.sendImage(...)`. */
  remoteUrl?: string;
}

export interface StreamImageAttachment {
  type: 'image';
  image_url: string;
  thumb_url: string;
  fallback: string;
  original_width: number;
  original_height: number;
  mime_type: string;
}

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
]);

const ALLOWED_IMAGE_EXTENSIONS = /\.(jpe?g|png|webp|gif|heic|heif)$/i;
export const MAX_IMAGE_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB
export const MAX_IMAGE_SELECTION = 10;

/**
 * Validates that a picked asset is a supported, non-empty image file within
 * size limits. Returns an error string if invalid, or null if valid.
 */
export function validateImageAsset(asset: {
  uri?: string | null;
  mimeType?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
}): string | null {
  if (!asset.uri || !asset.uri.trim()) {
    return 'Selected file has no valid image URI.';
  }

  const mime = asset.mimeType?.toLowerCase().trim();
  const fileName = asset.fileName ?? asset.uri.split('?')[0] ?? '';

  if (mime) {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(mime) && !mime.startsWith('image/')) {
      return `"${fileName || 'File'}" is not a supported image format.`;
    }
  } else if (fileName && !ALLOWED_IMAGE_EXTENSIONS.test(fileName) && !asset.uri.startsWith('data:image/')) {
    // Allow content:// / ph:// URIs without extensions, but reject explicit non-image extensions.
    const hasExtension = /\.[a-z0-9]{2,5}$/i.test(fileName);
    if (hasExtension) {
      return `"${fileName}" is not a supported image format.`;
    }
  }

  if (
    typeof asset.fileSize === 'number' &&
    asset.fileSize > MAX_IMAGE_FILE_SIZE_BYTES
  ) {
    return `"${fileName || 'Image'}" exceeds the 25 MB limit.`;
  }

  return null;
}

/**
 * Maps a local or uploaded image attachment to Stream Chat's `image` attachment format.
 */
export function toStreamImageAttachment(
  image: ChatImageAttachment
): StreamImageAttachment {
  const url = image.remoteUrl ?? image.uri;
  return {
    type: 'image',
    image_url: url,
    thumb_url: url,
    fallback: image.fileName,
    original_width: image.width,
    original_height: image.height,
    mime_type: image.mimeType,
  };
}
