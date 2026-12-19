import { Platform } from 'react-native';

import { authClient, getWebAuthToken, resolveBackendBaseUrl } from './auth-client';

export interface StreamTokenUser {
  id: string;
  name?: string;
  image?: string;
}

export interface StreamTokenResponse {
  apiKey: string;
  token: string;
  user: StreamTokenUser;
}

interface RawStreamTokenResponse {
  apiKey?: unknown;
  token?: unknown;
  user?: {
    id?: unknown;
    name?: unknown;
    image?: unknown;
  };
  error?: unknown;
}

/**
 * Resolves a stored avatar/upload asset URL against the active backend origin
 * so `/uploads/...` or stale dev LAN IPs always load across all devices.
 */
export function resolveBackendAssetUrl(rawUrl?: string | null): string | null {
  const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!trimmed) return null;

  const base = resolveBackendBaseUrl();
  if (trimmed.startsWith('/uploads/')) {
    return `${base}${trimmed}`;
  }

  const uploadsIdx = trimmed.indexOf('/uploads/');
  if (uploadsIdx !== -1 && /^https?:\/\//i.test(trimmed)) {
    return `${base}${trimmed.slice(uploadsIdx)}`;
  }

  return trimmed;
}

/**
 * Issues an authenticated JSON request to the Textlio backend using the current
 * Better Auth session cookie on native or the signed bearer token on web.
 */
export async function fetchAuthenticatedBackend<T extends { error?: unknown }>(
  path: string,
  options?: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
    fallbackError: string;
    timeoutMs?: number;
  }
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (Platform.OS !== 'web') {
    const cookie = await authClient.getCookie();
    if (cookie) {
      headers.cookie = cookie;
    }
  } else {
    const token = getWebAuthToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const controller = new AbortController();
  const timeoutMs = options?.timeoutMs ?? 20000;
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  const baseUrl = resolveBackendBaseUrl();

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method: options?.method ?? 'GET',
      headers,
      ...(options?.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(
        `Server request timed out (${baseUrl}). Ensure the backend server is running and reachable.`
      );
    }
    throw new Error(
      `Could not connect to server (${baseUrl}). Ensure your device and server are on the same network.`
    );
  } finally {
    clearTimeout(timeoutId);
  }

  const payload = (await response.json().catch(() => null)) as T | null;

  if (!response.ok) {
    const message =
      typeof payload?.error === 'string' && payload.error.trim().length > 0
        ? payload.error
        : `${options?.fallbackError ?? 'Request failed'} (HTTP ${response.status})`;
    throw new Error(message);
  }

  if (!payload) {
    throw new Error(options?.fallbackError ?? 'Empty response from server');
  }

  return payload;
}

/**
 * Fetches a verified Stream token from `/token` or `/chat-token`.
 */
export async function uploadBinaryMedia(params: {
  uri: string;
  fileName: string;
  mimeType: string;
  onProgress?: (fraction: number) => void;
}): Promise<{
  url: string;
  filename: string;
  mimeType: string;
  size: number;
  storage?: 'r2' | 'local';
}> {
  const baseUrl = resolveBackendBaseUrl();
  const cookie = Platform.OS !== 'web' ? await authClient.getCookie() : null;
  const safeName = params.fileName || 'upload.bin';
  const safeMime = params.mimeType || 'application/octet-stream';

  const formData = new FormData();
  if (Platform.OS === 'web') {
    const fileRes = await fetch(params.uri);
    const blob = await fileRes.blob();
    formData.append('file', blob, safeName);
  } else {
    formData.append(
      'file',
      {
        uri: params.uri,
        name: safeName,
        type: safeMime,
      } as unknown as Blob
    );
  }

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${baseUrl}/uploads/media`);
    xhr.timeout = 120_000;
    if (Platform.OS === 'web') {
      const token = getWebAuthToken();
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    } else if (cookie) {
      xhr.setRequestHeader('cookie', cookie);
    }
    xhr.setRequestHeader('x-mime-type', safeMime);
    xhr.setRequestHeader('x-filename', safeName);

    if (xhr.upload && params.onProgress) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          params.onProgress?.(Math.min(0.98, Math.max(0.02, event.loaded / event.total)));
        }
      };
    }

    xhr.onload = () => {
      let payload: {
        url?: string;
        filename?: string;
        mimeType?: string;
        size?: number;
        storage?: 'r2' | 'local';
        error?: string;
      } | null = null;

      try {
        payload = JSON.parse(xhr.responseText || 'null');
      } catch {
        payload = null;
      }

      if (xhr.status < 200 || xhr.status >= 300 || !payload?.url) {
        reject(
          new Error(
            payload?.error || `Could not upload media file (HTTP ${xhr.status}).`
          )
        );
        return;
      }

      params.onProgress?.(1);
      resolve({
        url: resolveBackendAssetUrl(payload.url) || payload.url,
        filename: payload.filename || safeName,
        mimeType: payload.mimeType || safeMime,
        size: payload.size || 0,
        storage: payload.storage,
      });
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading media. Check your connection and try again.'));
    };

    xhr.ontimeout = () => {
      reject(new Error('Media upload timed out. Try a smaller file or faster connection.'));
    };

    xhr.send(formData);
  });
}

export async function fetchAuthenticatedStreamToken(
  endpoint: '/token' | '/chat-token',
  label: string
): Promise<StreamTokenResponse> {
  const payload = await fetchAuthenticatedBackend<RawStreamTokenResponse>(
    endpoint,
    {
      method: 'POST',
      fallbackError: `Failed to obtain Stream ${label} token`,
    }
  );

  const apiKey =
    typeof payload?.apiKey === 'string' ? payload.apiKey.trim() : '';
  const token =
    typeof payload?.token === 'string' ? payload.token.trim() : '';
  const userId =
    typeof payload?.user?.id === 'string' ? payload.user.id.trim() : '';

  if (!apiKey || !token || !userId) {
    throw new Error(`Invalid Stream ${label} token response from server`);
  }

  const userName =
    typeof payload?.user?.name === 'string' && payload.user.name.trim()
      ? payload.user.name.trim()
      : undefined;
  const userImage =
    typeof payload?.user?.image === 'string' && payload.user.image.trim()
      ? payload.user.image.trim()
      : undefined;

  return {
    apiKey,
    token,
    user: {
      id: userId,
      ...(userName ? { name: userName } : {}),
      ...(userImage ? { image: userImage } : {}),
    },
  };
}
