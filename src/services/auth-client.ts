import { expoClient } from '@better-auth/expo/client';
import { createAuthClient } from 'better-auth/react';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const DEFAULT_BACKEND_PORT = '5000';
const AUTH_REQUEST_TIMEOUT_MS = 15000;

function isPrivateLanIpv4(host: string): boolean {
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  const match172 = /^172\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(host);
  if (match172) {
    const second = Number.parseInt(match172[1], 10);
    return second >= 16 && second <= 31;
  }
  return false;
}

function isLoopbackHost(host: string): boolean {
  return host === 'localhost' || host === '127.0.0.1' || host === '::1';
}

function getExpoMetroHost(): string | null {
  const manifestHost =
    Constants.expoConfig?.hostUri ??
    (
      Constants.manifest2 as
        | { extra?: { expoClient?: { hostUri?: string } } }
        | null
        | undefined
    )?.extra?.expoClient?.hostUri ??
    null;

  if (!manifestHost || typeof manifestHost !== 'string') {
    return null;
  }

  const host = manifestHost.split(':')[0]?.trim();
  if (!host || host.endsWith('.exp.direct') || host.endsWith('.expo.dev')) {
    return null;
  }
  return host;
}

/**
 * Resolves the Express backend root URL for the mobile/web app.
 * Automatically tracks the active Metro LAN host in dev so Wi-Fi IP changes
 * do not leave clients pointing at a stale IP address in `.env`.
 */
export function resolveBackendBaseUrl(): string {
  const rawEnv = process.env.EXPO_PUBLIC_API_URL?.trim() || '';
  const cleanEnv = rawEnv.replace(/\/+$/, '').replace(/\/api\/auth$/i, '');

  let parsedEnv: URL | null = null;
  if (cleanEnv) {
    try {
      parsedEnv = new URL(cleanEnv);
    } catch {
      parsedEnv = null;
    }
  }

  const targetPort = parsedEnv?.port || DEFAULT_BACKEND_PORT;
  const isRemoteHttps =
    parsedEnv?.protocol === 'https:' &&
    !isPrivateLanIpv4(parsedEnv.hostname) &&
    !isLoopbackHost(parsedEnv.hostname);

  if (isRemoteHttps) {
    return cleanEnv;
  }

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const webHost = window.location.hostname;
    if (
      webHost &&
      (!parsedEnv ||
        (parsedEnv.hostname !== webHost &&
          (isPrivateLanIpv4(parsedEnv.hostname) ||
            isLoopbackHost(parsedEnv.hostname))))
    ) {
      return `http://${webHost}:${targetPort}`;
    }
  }

  if (__DEV__) {
    const metroHost = getExpoMetroHost();
    if (metroHost) {
      if (isPrivateLanIpv4(metroHost)) {
        if (
          !parsedEnv ||
          isPrivateLanIpv4(parsedEnv.hostname) ||
          isLoopbackHost(parsedEnv.hostname)
        ) {
          return `http://${metroHost}:${targetPort}`;
        }
      } else if (!cleanEnv) {
        return `http://${metroHost}:${targetPort}`;
      }
    }
  }

  if (cleanEnv) {
    return cleanEnv;
  }

  return Platform.OS === 'android'
    ? `http://10.0.2.2:${DEFAULT_BACKEND_PORT}`
    : `http://localhost:${DEFAULT_BACKEND_PORT}`;
}

export const authClient = createAuthClient({
  baseURL: resolveBackendBaseUrl(),
  fetchOptions: {
    timeout: AUTH_REQUEST_TIMEOUT_MS,
  },
  plugins: [
    expoClient({
      scheme: 'telegram',
      storagePrefix: 'textlio',
      storage: SecureStore,
    }),
  ],
});
