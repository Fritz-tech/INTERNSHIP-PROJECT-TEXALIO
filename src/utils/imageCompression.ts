import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';

export interface CompressedImageResult {
  uri: string;
  width: number;
  height: number;
  mimeType: string;
  fileName: string;
  base64?: string;
}

function buildResizeAction(width: number, height: number, maxDimension: number) {
  if (width <= 0 || height <= 0) {
    return [{ resize: { width: maxDimension } }];
  }
  if (width <= maxDimension && height <= maxDimension) {
    return [];
  }
  if (width >= height) {
    return [{ resize: { width: maxDimension } }];
  }
  return [{ resize: { height: maxDimension } }];
}

function toJpegFileName(originalName: string): string {
  const base = originalName.replace(/\.[^.]+$/, '') || 'photo';
  return `${base}.jpg`;
}

/**
 * Downscales and JPEG-compresses chat images before uploading so high-MP
 * mobile camera shots upload many times faster without losing visual clarity.
 */
export async function compressImageForChat(params: {
  uri: string;
  fileName: string;
  mimeType: string;
  width: number;
  height: number;
  maxDimension?: number;
  compress?: number;
}): Promise<CompressedImageResult> {
  const lowerMime = params.mimeType.toLowerCase();
  if (lowerMime === 'image/gif') {
    return {
      uri: params.uri,
      width: params.width,
      height: params.height,
      mimeType: params.mimeType,
      fileName: params.fileName,
    };
  }

  const maxDimension = params.maxDimension ?? 1600;
  const compress = params.compress ?? 0.72;
  const actions = buildResizeAction(params.width, params.height, maxDimension);

  try {
    const result = await manipulateAsync(params.uri, actions, {
      compress,
      format: SaveFormat.JPEG,
    });
    return {
      uri: result.uri,
      width: result.width || params.width,
      height: result.height || params.height,
      mimeType: 'image/jpeg',
      fileName: toJpegFileName(params.fileName),
    };
  } catch {
    return {
      uri: params.uri,
      width: params.width,
      height: params.height,
      mimeType: params.mimeType,
      fileName: params.fileName,
    };
  }
}

/**
 * Downscales and compresses a picked profile avatar to <= 512px JPEG (~40 KB)
 * for near-instant backend upload.
 */
export async function compressAvatarForUpload(params: {
  uri: string;
  width?: number;
  height?: number;
  fallbackBase64?: string | null;
}): Promise<{ uri: string; base64: string; mimeType: string }> {
  try {
    const actions = buildResizeAction(
      params.width ?? 1024,
      params.height ?? 1024,
      512
    );
    const result = await manipulateAsync(params.uri, actions, {
      compress: 0.8,
      format: SaveFormat.JPEG,
      base64: true,
    });
    if (result.base64) {
      return {
        uri: result.uri,
        base64: result.base64,
        mimeType: 'image/jpeg',
      };
    }
  } catch {
    // Fall back cleanly to ImagePicker's base64 below if manipulation fails.
  }

  if (params.fallbackBase64) {
    return {
      uri: params.uri,
      base64: params.fallbackBase64,
      mimeType: 'image/jpeg',
    };
  }

  throw new Error('Could not prepare profile photo data.');
}
