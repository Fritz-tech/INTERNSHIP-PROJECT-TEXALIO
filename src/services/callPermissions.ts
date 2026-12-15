import { PermissionsAndroid, Platform } from 'react-native';

export type MissingCallPermission = 'both' | 'camera' | 'microphone';

export interface CallPermissionCheckResult {
  granted: boolean;
  missing: MissingCallPermission | null;
}

/**
 * Checks whether required native call permissions (microphone and optionally
 * camera) are granted on the device.
 */
export async function checkCallPermissions(
  requireVideo: boolean
): Promise<CallPermissionCheckResult> {
  if (Platform.OS !== 'android') {
    const nativePerms = globalThis.streamRNVideoSDK?.permissions;
    if (!nativePerms) {
      return { granted: true, missing: null };
    }

    const micGranted = await nativePerms.check('microphone').catch(() => true);
    const camGranted = requireVideo
      ? await nativePerms.check('camera').catch(() => true)
      : true;

    if (micGranted && camGranted) {
      return { granted: true, missing: null };
    }

    if (!micGranted && !camGranted) {
      return { granted: false, missing: 'both' };
    }
    return {
      granted: false,
      missing: camGranted ? 'microphone' : 'camera',
    };
  }

  const micGranted = await PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO
  );
  const camGranted = requireVideo
    ? await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CAMERA)
    : true;

  if (micGranted && camGranted) {
    return { granted: true, missing: null };
  }

  if (!micGranted && !camGranted) {
    return { granted: false, missing: 'both' };
  }

  return {
    granted: false,
    missing: camGranted ? 'microphone' : 'camera',
  };
}

/**
 * Requests Android runtime permissions needed for a real audio or video call.
 * Uses Android's official runtime permission prompt before falling back to Settings UI.
 */
export async function requestCallPermissions(
  requireVideo: boolean
): Promise<CallPermissionCheckResult> {
  if (Platform.OS !== 'android') {
    return checkCallPermissions(requireVideo);
  }

  const permissionsToRequest: (
    | typeof PermissionsAndroid.PERMISSIONS.RECORD_AUDIO
    | typeof PermissionsAndroid.PERMISSIONS.CAMERA
    | typeof PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT
  )[] = [PermissionsAndroid.PERMISSIONS.RECORD_AUDIO];

  if (requireVideo) {
    permissionsToRequest.push(PermissionsAndroid.PERMISSIONS.CAMERA);
  }

  // Android 12+ (API 31) Bluetooth headset routing permission.
  if (
    typeof Platform.Version === 'number' &&
    Platform.Version >= 31 &&
    PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT
  ) {
    permissionsToRequest.push(PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT);
  }

  const results = await PermissionsAndroid.requestMultiple(permissionsToRequest);

  const micGranted =
    results[PermissionsAndroid.PERMISSIONS.RECORD_AUDIO] ===
    PermissionsAndroid.RESULTS.GRANTED;
  const camGranted = requireVideo
    ? results[PermissionsAndroid.PERMISSIONS.CAMERA] ===
      PermissionsAndroid.RESULTS.GRANTED
    : true;

  if (micGranted && camGranted) {
    return { granted: true, missing: null };
  }

  if (!micGranted && !camGranted) {
    return { granted: false, missing: 'both' };
  }

  return {
    granted: false,
    missing: camGranted ? 'microphone' : 'camera',
  };
}
