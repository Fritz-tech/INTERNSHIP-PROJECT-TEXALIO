import { setAudioModeAsync } from 'expo-audio';
import { Platform } from 'react-native';

let callAudioActive = false;

/** True from the moment a call is placed or answered until it ends. */
export function isCallAudioActive(): boolean {
  return callAudioActive;
}

/**
 * Puts the phone in call mode before the microphone opens.
 *
 * On Android every `setAudioModeAsync` call also sets the system audio mode and
 * the speakerphone, so once Stream owns the call nothing else may call it. Doing
 * so mid-call drops echo and noise control and makes voices break up.
 * `mixWithOthers` lets the ringback play without taking audio focus.
 */
export async function beginCallAudio(speaker: boolean): Promise<void> {
  callAudioActive = true;
  await setAudioModeAsync({
    allowsRecording: true,
    playsInSilentMode: true,
    interruptionMode: 'mixWithOthers',
    shouldRouteThroughEarpiece: !speaker,
  }).catch(() => {});
}

/** Returns the phone to normal playback after a call. Safe to call twice. */
export function endCallAudio(): void {
  if (!callAudioActive) return;
  callAudioActive = false;
  void setAudioModeAsync({
    allowsRecording: false,
    playsInSilentMode: true,
    interruptionMode: Platform.OS === 'android' ? 'doNotMix' : 'mixWithOthers',
    shouldRouteThroughEarpiece: false,
  }).catch(() => {});
}
