import type {
  CameraType,
  CameraView as CameraViewClass,
} from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { SymbolView } from 'expo-symbols';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { formatAudioDuration } from '../AudioRecording/audioTypes';
import { fonts as tf } from '@/theme/tokens';

export interface RecordedVideoNote {
  uri: string;
  fileName: string;
  mimeType: string;
  durationMs: number;
}

export interface VideoNoteRecorderModalProps {
  visible: boolean;
  onClose: () => void;
  onRecorded: (note: RecordedVideoNote) => void;
}

const MAX_VIDEO_NOTE_SECONDS = 60;
const RECORDER_CIRCLE_SIZE = 248;

function isExpoCameraNativeAvailable(): boolean {
  if (Platform.OS === 'web') return false;
  return requireOptionalNativeModule('ExpoCamera') !== null;
}

function loadExpoCamera() {
  if (!isExpoCameraNativeAvailable()) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-camera') as typeof import('expo-camera');
  } catch {
    return null;
  }
}

function NativeCircularCameraRecorder({
  cameraMod,
  onClose,
  onRecorded,
}: {
  cameraMod: typeof import('expo-camera');
  onClose: () => void;
  onRecorded: (note: RecordedVideoNote) => void;
}) {
  const [camPerm, requestCamPerm] = cameraMod.useCameraPermissions();
  const [micPerm, requestMicPerm] = cameraMod.useMicrophonePermissions();
  const [facing, setFacing] = useState<CameraType>('front');
  const [cameraReady, setCameraReady] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [errorText, setErrorText] = useState<string | null>(null);

  const cameraRef = useRef<CameraViewClass | null>(null);
  const cancelledRef = useRef(false);
  const startedAtRef = useRef<number | null>(null);

  useEffect(() => {
    void (async () => {
      if (!camPerm?.granted) {
        await requestCamPerm();
      }
      if (!micPerm?.granted) {
        await requestMicPerm();
      }
    })();
  }, [camPerm?.granted, micPerm?.granted, requestCamPerm, requestMicPerm]);

  useEffect(() => {
    if (!isRecording) {
      startedAtRef.current = null;
      return undefined;
    }
    startedAtRef.current = Date.now();
    const id = setInterval(() => {
      if (startedAtRef.current !== null) {
        setElapsedMs(Date.now() - startedAtRef.current);
      }
    }, 200);
    return () => {
      clearInterval(id);
    };
  }, [isRecording]);

  const handleCancel = useCallback(() => {
    cancelledRef.current = true;
    if (isRecording && cameraRef.current) {
      try {
        void cameraRef.current.stopRecording();
      } catch {
        // Ignore stop errors while closing.
      }
    }
    onClose();
  }, [isRecording, onClose]);

  const handleToggleRecord = useCallback(async () => {
    if (!cameraRef.current || !cameraReady) return;

    if (isRecording) {
      try {
        await cameraRef.current.stopRecording();
      } catch {
        setErrorText('Could not finish video note.');
      }
      return;
    }

    cancelledRef.current = false;
    setErrorText(null);
    setElapsedMs(0);
    setIsRecording(true);

    try {
      const result = await cameraRef.current.recordAsync({
        maxDuration: MAX_VIDEO_NOTE_SECONDS,
      });

      const finalDurationMs = startedAtRef.current
        ? Math.max(1000, Date.now() - startedAtRef.current)
        : 1000;

      setIsRecording(false);

      if (cancelledRef.current || !result?.uri) {
        return;
      }

      const fileName =
        result.uri.split('/').pop()?.split('?')[0] ||
        `videonote-${Date.now()}.mp4`;

      onRecorded({
        uri: result.uri,
        fileName,
        mimeType: 'video/mp4',
        durationMs: finalDurationMs,
      });
    } catch (err) {
      setIsRecording(false);
      if (!cancelledRef.current) {
        setErrorText(
          err instanceof Error && err.message
            ? err.message
            : 'Unable to record video note.'
        );
      }
    }
  }, [cameraReady, isRecording, onRecorded]);

  const permissionsGranted = Boolean(camPerm?.granted && micPerm?.granted);

  return (
    <View style={styles.backdrop}>
      <Text style={styles.title}>Video note</Text>
      <Text style={styles.subtitle}>
        {isRecording
          ? `Recording · ${formatAudioDuration(elapsedMs)}`
          : 'Tap record for a circular video message'}
      </Text>

      <View
        style={[
          styles.recorderCircle,
          isRecording && styles.recorderCircleActive,
        ]}
      >
        {permissionsGranted ? (
          <cameraMod.CameraView
            ref={cameraRef}
            style={styles.cameraPreview}
            mode="video"
            facing={facing}
            onCameraReady={() => setCameraReady(true)}
          />
        ) : (
          <View style={styles.permissionFallback}>
            <Text style={styles.permissionText}>
              Camera and microphone permissions are needed to record a video note.
            </Text>
          </View>
        )}
      </View>

      {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}

      <View style={styles.controlsRow}>
        <Pressable onPress={handleCancel} style={styles.secondaryBtn}>
          <SymbolView
            name={{ ios: 'xmark', android: 'close', web: 'close' }}
            size={22}
            tintColor="#FFFFFF"
          />
        </Pressable>

        <Pressable
          onPress={() => {
            void handleToggleRecord();
          }}
          disabled={!permissionsGranted || !cameraReady}
          style={[
            styles.recordBtn,
            (!permissionsGranted || !cameraReady) && { opacity: 0.45 },
          ]}
          accessibilityRole="button"
          accessibilityLabel={
            isRecording ? 'Stop and send video note' : 'Record video note'
          }
        >
          <View
            style={isRecording ? styles.stopSquare : styles.recordDot}
          />
        </Pressable>

        <Pressable
          onPress={() =>
            setFacing((prev) => (prev === 'front' ? 'back' : 'front'))
          }
          disabled={isRecording}
          style={[styles.secondaryBtn, isRecording && { opacity: 0.4 }]}
          accessibilityRole="button"
          accessibilityLabel="Flip camera"
        >
          <SymbolView
            name={{
              ios: 'arrow.triangle.2.circlepath.camera',
              android: 'flip_camera_android',
              web: 'flip_camera_android',
            }}
            size={22}
            tintColor="#FFFFFF"
          />
        </Pressable>
      </View>
    </View>
  );
}

/**
 * Fallback recorder for binaries where `expo-camera` native module is not
 * yet compiled: opens the OS video camera via `expo-image-picker`.
 */
function FallbackPickerCameraRecorder({
  onClose,
  onRecorded,
}: {
  onClose: () => void;
  onRecorded: (note: RecordedVideoNote) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const launchNativeRecorder = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setErrorText(null);

    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        setErrorText('Camera permission is required to record a video note.');
        setBusy(false);
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['videos'],
        videoMaxDuration: MAX_VIDEO_NOTE_SECONDS,
        cameraType: ImagePicker.CameraType.front,
        quality: 0.7,
      });

      if (result.canceled || !result.assets?.[0]?.uri) {
        setBusy(false);
        return;
      }

      const asset = result.assets[0];
      const fileName =
        asset.fileName ||
        asset.uri.split('/').pop()?.split('?')[0] ||
        `videonote-${Date.now()}.mp4`;

      onRecorded({
        uri: asset.uri,
        fileName,
        mimeType: asset.mimeType || 'video/mp4',
        durationMs: asset.duration ?? 3000,
      });
    } catch (err) {
      setErrorText(
        err instanceof Error && err.message
          ? err.message
          : 'Could not open device camera.'
      );
      setBusy(false);
    }
  }, [busy, onRecorded]);

  return (
    <View style={styles.backdrop}>
      <Text style={styles.title}>Circular video note</Text>
      <Text style={styles.subtitle}>
        Record a short video clip to send as a circle
      </Text>

      <View style={styles.recorderCircle}>
        <View style={styles.permissionFallback}>
          {busy ? (
            <ActivityIndicator size="large" color="#A99BFF" />
          ) : (
            <SymbolView
              name={{ ios: 'video.circle', android: 'videocam', web: 'videocam' }}
              size={52}
              tintColor="#A99BFF"
            />
          )}
        </View>
      </View>

      {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}

      <View style={styles.controlsRow}>
        <Pressable onPress={onClose} style={styles.secondaryBtn}>
          <SymbolView
            name={{ ios: 'xmark', android: 'close', web: 'close' }}
            size={22}
            tintColor="#FFFFFF"
          />
        </Pressable>

        <Pressable
          onPress={() => {
            void launchNativeRecorder();
          }}
          disabled={busy}
          style={styles.recordBtn}
        >
          <View style={styles.recordDot} />
        </Pressable>

        <View style={{ width: 52 }} />
      </View>
    </View>
  );
}

export function VideoNoteRecorderModal({
  visible,
  onClose,
  onRecorded,
}: VideoNoteRecorderModalProps) {
  if (!visible) return null;

  const cameraMod = loadExpoCamera();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      {cameraMod ? (
        <NativeCircularCameraRecorder
          cameraMod={cameraMod}
          onClose={onClose}
          onRecorded={onRecorded}
        />
      ) : (
        <FallbackPickerCameraRecorder
          onClose={onClose}
          onRecorded={onRecorded}
        />
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(18, 17, 29, 0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 22,
    fontFamily: tf.display,
  },
  subtitle: {
    color: '#BDB6E8',
    fontSize: 14,
    marginTop: 6,
    marginBottom: 28,
    textAlign: 'center',
    fontFamily: tf.regular,
  },
  recorderCircle: {
    width: RECORDER_CIRCLE_SIZE,
    height: RECORDER_CIRCLE_SIZE,
    borderRadius: RECORDER_CIRCLE_SIZE / 2,
    borderWidth: 4,
    borderColor: '#A99BFF',
    overflow: 'hidden',
    backgroundColor: '#27243F',
  },
  recorderCircleActive: {
    borderColor: '#DC3F47',
  },
  cameraPreview: {
    width: '100%',
    height: '100%',
  },
  permissionFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  permissionText: {
    color: '#F4F2FF',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    fontFamily: tf.regular,
  },
  errorText: {
    color: '#FF6B73',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 14,
    fontFamily: tf.regular,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 32,
    marginTop: 34,
  },
  secondaryBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordDot: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#DC3F47',
  },
  stopSquare: {
    width: 26,
    height: 26,
    borderRadius: 6,
    backgroundColor: '#DC3F47',
  },
});
