import * as Linking from 'expo-linking';
import { Platform } from 'react-native';

/**
 * Resolves a Better Auth `callbackURL`. `@better-auth/expo` converts relative
 * native paths starting with `/` via `Linking.createURL`, whereas web requires
 * the frontend's full origin so redirects leave the Express backend port.
 */
export function resolveAuthCallbackUrl(path: string): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.origin}${path}`;
  }
  return path;
}

/**
 * Resolves a Better Auth `redirectTo` URL (not rewritten by `@better-auth/expo`).
 */
export function resolveAuthRedirectUrl(path: string): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.origin}${path}`;
  }
  return Linking.createURL(path);
}
