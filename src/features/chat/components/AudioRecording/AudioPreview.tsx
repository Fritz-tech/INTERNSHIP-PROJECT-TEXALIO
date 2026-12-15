import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { SymbolView } from 'expo-symbols';
import { useEffect } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useTheme } from '../../../../theme/useTheme';
import {
  claimVoicePlayback,
  releaseVoicePlayback,
} from '../VoiceMessagePlayer/voiceMessageTypes';
import { formatAudioDuration, type RecordedAudioAttachment } from './audioTypes';

export interface AudioPreviewProps {
  /** Completed recording waiting for review before sending. */
  audio: RecordedAudioAttachment | null;
  /** True while preparing/uploading the recorded audio. */
  isUploading?: boolean;
  /** Permission, recording, playback, or upload error message. */
  errorMessage?: string | null;
  /** Deletes the staged recording. */
  onDelete: () => void;
  /** Sends the staged recording. */
  onSend: () => void;
  /** Dismisses the error banner. */
  onDismissError?: () => void;
}

function AudioPreviewPlayer({
  audio,
  isUploading,
  onDelete,
  onSend,
}: {
  audio: RecordedAudioAttachment;
  isUploading: boolean;
  onDelete: () => void;
  onSend: () => void;
}) {
  const { colors, spacing, radius, typography } = useTheme();
  const player = useAudioPlayer({ uri: audio.uri }, { updateInterval: 100 });
  const status = useAudioPlayerStatus(player);

  // Reset playhead cleanly when playback finishes.
  useEffect(() => {
    if (status.didJustFinish) {
      player.seekTo(0).catch(() => {});
    }
  }, [player, status.didJustFinish]);

  const totalDurationMs =
    status.duration > 0 ? status.duration * 1000 : audio.durationMs;
  const currentPositionMs = Math.min(
    status.currentTime * 1000,
    totalDurationMs
  );
  const progressRatio =
    totalDurationMs > 0 ? Math.min(1, currentPositionMs / totalDurationMs) : 0;

  function handleTogglePlayback() {
    if (status.playing) {
      player.pause();
      releaseVoicePlayback(`preview-${audio.id}`);
      return;
    }
    claimVoicePlayback(`preview-${audio.id}`, () => {
      player.pause();
    });
    if (status.didJustFinish || currentPositionMs >= totalDurationMs) {
      player.seekTo(0).catch(() => {});
    }
    player.play();
  }

  function handleDelete() {
    if (status.playing) {
      player.pause();
    }
    releaseVoicePlayback(`preview-${audio.id}`);
    onDelete();
  }

  function handleSend() {
    if (status.playing) {
      player.pause();
    }
    releaseVoicePlayback(`preview-${audio.id}`);
    onSend();
  }

  return (
    <View style={{ gap: spacing.xs }}>
      <View
        style={[
          styles.previewRow,
          {
            backgroundColor: colors.background,
            borderColor: colors.line,
            borderRadius: radius.bubble,
            paddingHorizontal: spacing.sm,
            paddingVertical: spacing.sm,
            gap: spacing.sm,
          },
        ]}
      >
        <Pressable
          onPress={handleTogglePlayback}
          disabled={isUploading}
          accessibilityRole="button"
          accessibilityLabel={
            status.playing ? 'Pause voice preview' : 'Play voice preview'
          }
          style={({ pressed }) => [
            styles.playButton,
            {
              backgroundColor: colors.accent,
              borderRadius: radius.circle,
              opacity: pressed || isUploading ? 0.75 : 1,
            },
          ]}
        >
          <SymbolView
            name={{
              ios: status.playing ? 'pause.fill' : 'play.fill',
              android: status.playing ? 'pause' : 'play_arrow',
              web: status.playing ? 'pause' : 'play_arrow',
            }}
            size={18}
            tintColor={colors.onAccent}
          />
        </Pressable>

        <View style={styles.progressColumn}>
          <View
            style={[
              styles.progressTrack,
              { backgroundColor: colors.accentSoft, borderRadius: radius.circle },
            ]}
          >
            <View
              style={[
                styles.progressFill,
                {
                  width: `${Math.round(progressRatio * 100)}%`,
                  backgroundColor: colors.accent,
                  borderRadius: radius.circle,
                },
              ]}
            />
          </View>
          <View style={styles.timeRow}>
            <Text style={[typography.meta, { fontSize: 12, color: colors.muted }]}>
              {formatAudioDuration(currentPositionMs)}
            </Text>
            <Text style={[typography.meta, { fontSize: 12, color: colors.muted }]}>
              {formatAudioDuration(totalDurationMs)}
            </Text>
          </View>
        </View>

        <Pressable
          onPress={handleDelete}
          disabled={isUploading}
          accessibilityRole="button"
          accessibilityLabel="Delete recorded audio"
          style={({ pressed }) => [
            styles.iconButton,
            {
              backgroundColor: colors.accentSoft,
              borderRadius: radius.circle,
              opacity: pressed || isUploading ? 0.7 : 1,
            },
          ]}
        >
          <SymbolView
            name={{ ios: 'trash', android: 'delete', web: 'delete' }}
            size={18}
            tintColor={colors.danger}
          />
        </Pressable>

        <Pressable
          onPress={handleSend}
          disabled={isUploading}
          accessibilityRole="button"
          accessibilityLabel="Send recorded audio"
          style={({ pressed }) => [
            styles.sendButton,
            {
              backgroundColor: colors.accent,
              borderRadius: radius.button,
              paddingHorizontal: spacing.md,
              opacity: pressed || isUploading ? 0.75 : 1,
            },
          ]}
        >
          {isUploading ? (
            <ActivityIndicator size="small" color={colors.onAccent} />
          ) : (
            <SymbolView
              name={{ ios: 'paperplane.fill', android: 'send', web: 'send' }}
              size={16}
              tintColor={colors.onAccent}
            />
          )}
        </Pressable>
      </View>

      {status.error ? (
        <Text style={[typography.meta, { fontSize: 12, color: colors.danger }]}>
          Playback error: {status.error}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * Audio preview panel shown above the composer after stopping a recording
 * or when a recording/upload error occurs.
 */
export function AudioPreview({
  audio,
  isUploading = false,
  errorMessage = null,
  onDelete,
  onSend,
  onDismissError,
}: AudioPreviewProps) {
  const { colors, spacing, radius, typography } = useTheme();

  if (!audio && !errorMessage) {
    return null;
  }

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
          gap: spacing.sm,
        },
      ]}
    >
      {errorMessage ? (
        <View
          style={[
            styles.errorBanner,
            {
              backgroundColor: colors.background,
              borderColor: colors.danger,
              borderRadius: radius.bubble,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.sm,
            },
          ]}
        >
          <Text
            style={[
              typography.meta,
              { flex: 1, color: colors.danger, fontSize: 13 },
            ]}
          >
            {errorMessage}
          </Text>
          {onDismissError && (
            <Pressable
              onPress={onDismissError}
              accessibilityRole="button"
              accessibilityLabel="Dismiss audio error"
              hitSlop={8}
            >
              <SymbolView
                name={{ ios: 'xmark', android: 'close', web: 'close' }}
                size={16}
                tintColor={colors.danger}
              />
            </Pressable>
          )}
        </View>
      ) : null}

      {audio && (
        <AudioPreviewPlayer
          key={audio.id}
          audio={audio}
          isUploading={isUploading}
          onDelete={onDelete}
          onSend={onSend}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  playButton: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressColumn: {
    flex: 1,
    gap: 4,
  },
  progressTrack: {
    height: 6,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  iconButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButton: {
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
