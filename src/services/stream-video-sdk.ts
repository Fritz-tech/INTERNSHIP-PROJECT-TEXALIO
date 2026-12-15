import type * as StreamVideoSDKType from '@stream-io/video-react-native-sdk';
import { NativeModules, Platform } from 'react-native';

export type StreamVideoSDKModule = typeof StreamVideoSDKType;

let cachedSDK: StreamVideoSDKModule | null = null;
let loadAttempted = false;

/**
 * Checks whether the native `@stream-io/react-native-webrtc` module is compiled
 * into the running Android/iOS binary before importing `@stream-io/video-react-native-sdk`
 * (which invokes `registerGlobals()` immediately at module evaluation time).
 */
export function isWebRTCNativeModuleAvailable(): boolean {
  if (Platform.OS === 'web') {
    return false;
  }
  return NativeModules.WebRTCModule != null;
}

/**
 * Lazily loads `@stream-io/video-react-native-sdk` only when the native
 * `WebRTCModule` is present, preventing top-level startup crashes in Expo Go
 * or stale development binaries.
 */
export function loadStreamVideoSDK(): StreamVideoSDKModule | null {
  if (cachedSDK) {
    return cachedSDK;
  }

  if (!isWebRTCNativeModuleAvailable()) {
    return null;
  }

  if (loadAttempted) {
    return null;
  }

  loadAttempted = true;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedSDK = require('@stream-io/video-react-native-sdk') as StreamVideoSDKModule;
    return cachedSDK;
  } catch {
    return null;
  }
}
