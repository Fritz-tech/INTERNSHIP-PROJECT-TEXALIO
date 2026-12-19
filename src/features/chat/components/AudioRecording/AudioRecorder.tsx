import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
  type RecordingStatus,
} from 'expo-audio';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useTheme } from '../../../../theme/useTheme';
import { claimVoicePlayback } from '../VoiceMessagePlayer/voiceMessageTypes';
import {
  formatAudioDuration,
  validateAudioRecording,
  type ChatAudioAttachment,
  type RecordedAudioAttachment,
} from './audioTypes';
import { fonts as tf } from '@/theme/tokens';

export interface UseChatAudioRecorderOptions {
  /** Called right before requesting mic / starting recording (close pickers & keyboard). */
  onBeforeStart?: () => void;
}

/**
 * Manages microphone permission, single-session audio recording, duration tracking,
 * resource cleanup, and Stream-ready upload preparation.
 */
export function useChatAudioRecorder(options?: UseChatAudioRecorderOptions) {
  const onBeforeStart = options?.onBeforeStart;

  const [recordedAudio, setRecordedAudio] =
    useState<RecordedAudioAttachment | null>(null);
  const [isPreparing, setIsPreparing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fallbackElapsedMs, setFallbackElapsedMs] = useState(0);

  const startedAtRef = useRef<number | null>(null);
  const activeLockRef = useRef(false);

  const handleStatusUpdate = useCallback((status: RecordingStatus) => {
    if (status.hasError && status.error) {
      setErrorMessage(status.error);
    } else if (status.mediaServicesDidReset) {
      setErrorMessage('Audio recording was interrupted by the system.');
    }
  }, []);

  const recorder = useAudioRecorder(
    RecordingPresets.HIGH_QUALITY,
    handleStatusUpdate
  );
  const recorderState = useAudioRecorderState(recorder, 200);

  // Keep a smooth local elapsed timer while recording in case native status lags.
  useEffect(() => {
    if (!recorderState.isRecording) {
      startedAtRef.current = null;
      return;
    }
    if (startedAtRef.current === null) {
      startedAtRef.current = Date.now();
    }
    const interval = setInterval(() => {
      if (startedAtRef.current !== null) {
        setFallbackElapsedMs(Date.now() - startedAtRef.current);
      }
    }, 250);
    return () => clearInterval(interval);
  }, [recorderState.isRecording]);

  // Ensure any active recording session is stopped and audio mode restored on unmount.
  useEffect(() => {
    return () => {
      if (recorder.isRecording) {
        recorder.stop().catch(() => {});
        setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        }).catch(() => {});
      }
    };
  }, [recorder]);

  const recordingDurationMs = Math.max(
    recorderState.durationMillis,
    recorderState.isRecording ? fallbackElapsedMs : 0
  );

  const clearError = useCallback(() => {
    setErrorMessage(null);
  }, []);

  const deleteRecordedAudio = useCallback(() => {
    setRecordedAudio(null);
    setErrorMessage(null);
  }, []);

  const startRecording = useCallback(async () => {
    // Prevent simultaneous or duplicate recording sessions.
    if (
      activeLockRef.current ||
      recorderState.isRecording ||
      isPreparing ||
      recordedAudio !== null
    ) {
      return;
    }

    onBeforeStart?.();
    // Pause any voice message currently playing before starting the mic.
    claimVoicePlayback('active-recorder', () => {});
    activeLockRef.current = true;
    setIsPreparing(true);
    setErrorMessage(null);
    setFallbackElapsedMs(0);

    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        const message =
          'Microphone permission is required to record voice messages.';
        setErrorMessage(message);

        if (!permission.canAskAgain) {
          Alert.alert('Permission Required', message, [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Open Settings',
              onPress: () => {
                Linking.openSettings().catch(() => {});
              },
            },
          ]);
        }
        return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      await recorder.prepareToRecordAsync();
      startedAtRef.current = Date.now();
      recorder.record();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Could not start audio recording. Please try again.'
      );
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      }).catch(() => {});
    } finally {
      setIsPreparing(false);
      activeLockRef.current = false;
    }
  }, [
    isPreparing,
    onBeforeStart,
    recordedAudio,
    recorder,
    recorderState.isRecording,
  ]);

  const stopRecording = useCallback(async () => {
    if (!recorderState.isRecording && !recorder.isRecording) return;

    const capturedDurationMs = Math.max(
      recorderState.durationMillis,
      startedAtRef.current ? Date.now() - startedAtRef.current : 0
    );

    try {
      await recorder.stop();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Failed to stop audio recording cleanly.'
      );
      return;
    } finally {
      startedAtRef.current = null;
      setFallbackElapsedMs(0);
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      }).catch(() => {});
    }

    const uri = recorder.uri;
    const validationError = validateAudioRecording(uri, capturedDurationMs);
    if (validationError || !uri) {
      setErrorMessage(
        validationError ?? 'No audio file was captured. Please try again.'
      );
      return;
    }

    const fileName =
      uri.split('/').pop()?.split('?')[0] ||
      `voice-${Date.now()}.m4a`;

    setRecordedAudio({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      uri,
      fileName,
      mimeType: fileName.endsWith('.webm') ? 'audio/webm' : 'audio/m4a',
      durationMs: capturedDurationMs,
    });
  }, [recorder, recorderState.durationMillis, recorderState.isRecording]);

  const cancelRecording = useCallback(async () => {
    startedAtRef.current = null;
    setFallbackElapsedMs(0);
    setErrorMessage(null);

    try {
      if (recorderState.isRecording || recorder.isRecording) {
        await recorder.stop();
      }
    } catch {
      // Discard errors when cancelling intentionally.
    } finally {
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      }).catch(() => {});
      setRecordedAudio(null);
    }
  }, [recorder, recorderState.isRecording]);

  /**
   * Validates the recorded clip and prepares a ChatAudioAttachment.
   * When a live Stream Chat `channel` is connected later, upload via:
   * `const uploaded = await channel.sendFile(recordedAudio.uri, recordedAudio.fileName, recordedAudio.mimeType);`
   * and assign `remoteUrl: uploaded.file`.
   */
  const sendRecordedAudio = useCallback(
    async (
      onReady: (audio: ChatAudioAttachment) => void
    ): Promise<boolean> => {
      if (!recordedAudio || isUploading) return false;

      setIsUploading(true);
      setErrorMessage(null);
      try {
        const validationError = validateAudioRecording(
          recordedAudio.uri,
          recordedAudio.durationMs
        );
        if (validationError) {
          throw new Error(validationError);
        }

        // Stream Chat upload hook-in point:
        // const uploaded = await channel.sendFile(recordedAudio.uri, recordedAudio.fileName, recordedAudio.mimeType);
        // remoteUrl = uploaded.file;
        onReady({
          id: recordedAudio.id,
          uri: recordedAudio.uri,
          fileName: recordedAudio.fileName,
          mimeType: recordedAudio.mimeType,
          durationMs: recordedAudio.durationMs,
        });

        setRecordedAudio(null);
        return true;
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Failed to prepare audio recording. Please try again.'
        );
        return false;
      } finally {
        setIsUploading(false);
      }
    },
    [isUploading, recordedAudio]
  );

  return {
    isRecording: recorderState.isRecording,
    isPreparing,
    isUploading,
    recordingDurationMs,
    recordedAudio,
    errorMessage,
    startRecording,
    stopRecording,
    cancelRecording,
    deleteRecordedAudio,
    clearError,
    sendRecordedAudio,
  };
}

export interface AudioRecorderBarProps {
  isPreparing: boolean;
  durationMs: number;
  onStop: () => void;
  onCancel: () => void;
}

/**
 * In-composer recording bar showing a live recording indicator, `m:ss` timer,
 * Cancel button, and Stop button.
 */
export function AudioRecorderBar({
  isPreparing,
  durationMs,
  onStop,
  onCancel,
}: AudioRecorderBarProps) {
  const { colors, spacing, radius, typography } = useTheme();

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
          paddingHorizontal: spacing.md,
          gap: spacing.sm,
        },
      ]}
    >
      <View style={styles.statusGroup}>
        {isPreparing ? (
          <ActivityIndicator size="small" color={colors.danger} />
        ) : (
          <View style={[styles.liveDot, { backgroundColor: colors.danger }]} />
        )}
        <Text style={[typography.title, { fontSize: 15, color: colors.text }]}>
          {formatAudioDuration(durationMs)}
        </Text>
        <Text style={[typography.meta, { fontSize: 13, color: colors.muted }]}>
          {isPreparing ? 'Starting...' : 'Recording'}
        </Text>
      </View>

      <Pressable
        onPress={onCancel}
        accessibilityRole="button"
        accessibilityLabel="Cancel audio recording"
        style={({ pressed }) => [
          styles.cancelButton,
          {
            backgroundColor: colors.accentSoft,
            borderRadius: radius.button,
            paddingHorizontal: spacing.md,
            opacity: pressed ? 0.75 : 1,
          },
        ]}
      >
        <Text style={{ color: colors.danger, fontSize: 13, fontFamily: tf.bold }}>
          Cancel
        </Text>
      </Pressable>

      <Pressable
        onPress={onStop}
        disabled={isPreparing}
        accessibilityRole="button"
        accessibilityLabel="Stop audio recording"
        style={({ pressed }) => [
          styles.stopButton,
          {
            backgroundColor: colors.danger,
            borderRadius: radius.circle,
            opacity: pressed || isPreparing ? 0.75 : 1,
          },
        ]}
      >
        <SymbolView
          name={{ ios: 'stop.fill', android: 'stop', web: 'stop' }}
          size={18}
          tintColor="#FFFFFF"
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    minHeight: 66,
  },
  statusGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  liveDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  cancelButton: {
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
