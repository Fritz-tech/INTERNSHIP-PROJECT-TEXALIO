import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { SymbolView } from 'expo-symbols';
import { useEffect, useId, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useTheme } from '../../../../theme/useTheme';
import { formatAudioDuration } from '../AudioRecording/audioTypes';
import { ReadReceiptTicks } from '../ReadReceiptTicks';
import { Waveform } from './Waveform';
import {
  PLAYBACK_SPEEDS,
  buildWaveformBars,
  claimVoicePlayback,
  isValidAudioUrl,
  releaseVoicePlayback,
  type PlaybackSpeed,
  type VoiceMessageAttachment,
} from './voiceMessageTypes';
import { fonts as tf } from '@/theme/tokens';

export interface VoiceMessagePlayerProps {
  attachment: VoiceMessageAttachment;
  isOutgoing: boolean;
  time: string;
  status?: string;
}

/**
 * Reusable voice message player supporting real audio URLs/files, play/pause,
 * tap-to-seek waveform & progress bar, 1x/1.5x/2x playback speeds, single
 * active playback enforcement, and light/dark themes.
 */
export function VoiceMessagePlayer({
  attachment,
  isOutgoing,
  time,
  status: messageStatus,
}: VoiceMessagePlayerProps) {
  const { colors, radius } = useTheme();
  const instanceId = useId();
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [hasRequestedPlay, setHasRequestedPlay] = useState(false);

  const hasValidUrl = isValidAudioUrl(attachment.url);
  const player = useAudioPlayer(
    hasValidUrl ? { uri: attachment.url } : null,
    { updateInterval: 100 }
  );
  const playback = useAudioPlayerStatus(player);

  const bars = useMemo(
    () => buildWaveformBars(attachment.id, attachment.waveform),
    [attachment.id, attachment.waveform]
  );

  // Stop cleanly and reset playhead when audio finishes.
  useEffect(() => {
    if (playback.didJustFinish) {
      releaseVoicePlayback(instanceId);
      player.pause();
      player.seekTo(0).catch(() => {});
    }
  }, [instanceId, playback.didJustFinish, player]);

  // Release active playback lock and pause if this bubble unmounts.
  useEffect(() => {
    return () => {
      releaseVoicePlayback(instanceId);
      try {
        player.pause();
      } catch {
        // Player may already be disposed during unmount.
      }
    };
  }, [instanceId, player]);

  // Sync selected playback speed whenever speed changes or audio loads.
  useEffect(() => {
    if (!hasValidUrl || !playback.isLoaded) return;
    try {
      player.setPlaybackRate(speed, 'medium');
    } catch {
      // Ignore platforms that reject rate updates before playback starts.
    }
  }, [hasValidUrl, playback.isLoaded, player, speed]);

  const totalDurationMs =
    playback.duration > 0 ? playback.duration * 1000 : attachment.durationMs;
  const currentPositionMs = Math.min(
    playback.currentTime * 1000,
    totalDurationMs
  );
  const progressRatio =
    totalDurationMs > 0 ? Math.min(1, currentPositionMs / totalDurationMs) : 0;

  const isLoadingAudio =
    hasValidUrl &&
    hasRequestedPlay &&
    !playback.isLoaded &&
    !playback.error;

  function handleTogglePlayback() {
    if (!hasValidUrl) return;

    if (playback.playing) {
      player.pause();
      releaseVoicePlayback(instanceId);
      return;
    }

    setHasRequestedPlay(true);
    claimVoicePlayback(instanceId, () => {
      player.pause();
    });

    if (playback.didJustFinish || (totalDurationMs > 0 && currentPositionMs >= totalDurationMs)) {
      player.seekTo(0).catch(() => {});
    }

    try {
      player.setPlaybackRate(speed, 'medium');
    } catch {
      // Keep playing at default rate if rate assignment fails pre-load.
    }
    player.play();
  }

  function handleSeek(ratio: number) {
    if (!hasValidUrl || totalDurationMs <= 0) return;
    const targetSeconds = (ratio * totalDurationMs) / 1000;
    player.seekTo(targetSeconds).catch(() => {});
  }

  function handleCycleSpeed() {
    const currentIndex = PLAYBACK_SPEEDS.indexOf(speed);
    const nextSpeed =
      PLAYBACK_SPEEDS[(currentIndex + 1) % PLAYBACK_SPEEDS.length];
    setSpeed(nextSpeed);
  }

  const bubbleBg = isOutgoing ? colors.accent : colors.bubbleIn;
  const primaryFg = isOutgoing ? colors.onAccent : colors.text;
  const secondaryFg = isOutgoing ? colors.onAccent : colors.muted;
  const playBtnBg = isOutgoing ? colors.onAccent : colors.accent;
  const playIconTint = isOutgoing ? colors.accent : colors.onAccent;
  const inactiveBarColor = isOutgoing
    ? 'rgba(255, 255, 255, 0.38)'
    : colors.line;
  const activeBarColor = isOutgoing ? colors.onAccent : colors.accent;
  const speedPillBg = isOutgoing
    ? 'rgba(255, 255, 255, 0.2)'
    : colors.accentSoft;
  const speedTextColor = isOutgoing ? colors.onAccent : colors.accentText;

  return (
    <View
      style={[
        styles.bubble,
        {
          alignSelf: isOutgoing ? 'flex-end' : 'flex-start',
          backgroundColor: bubbleBg,
          borderRadius: radius.bubble,
          borderBottomRightRadius: isOutgoing ? 5 : radius.bubble,
          borderBottomLeftRadius: isOutgoing ? radius.bubble : 5,
        },
      ]}
    >
      <View style={styles.mainRow}>
        <Pressable
          onPress={handleTogglePlayback}
          disabled={!hasValidUrl}
          accessibilityRole="button"
          accessibilityLabel={
            !hasValidUrl
              ? 'Audio unavailable'
              : playback.playing
                ? 'Pause voice message'
                : 'Play voice message'
          }
          style={({ pressed }) => [
            styles.playButton,
            {
              backgroundColor: playBtnBg,
              opacity: !hasValidUrl ? 0.45 : pressed ? 0.78 : 1,
            },
          ]}
        >
          {isLoadingAudio ? (
            <ActivityIndicator size="small" color={playIconTint} />
          ) : (
            <SymbolView
              name={{
                ios: playback.playing ? 'pause.fill' : 'play.fill',
                android: playback.playing ? 'pause' : 'play_arrow',
                web: playback.playing ? 'pause' : 'play_arrow',
              }}
              size={20}
              tintColor={playIconTint}
            />
          )}
        </Pressable>

        <View style={styles.trackArea}>
          <Waveform
            bars={bars}
            progress={progressRatio}
            activeColor={activeBarColor}
            inactiveColor={inactiveBarColor}
            disabled={!hasValidUrl || totalDurationMs <= 0}
            onSeek={handleSeek}
          />

          <View style={styles.metaRow}>
            <Text style={[styles.durationText, { color: primaryFg }]}>
              {formatAudioDuration(currentPositionMs)} /{' '}
              {formatAudioDuration(totalDurationMs)}
            </Text>

            <View style={styles.rightMeta}>
              <Pressable
                onPress={handleCycleSpeed}
                disabled={!hasValidUrl}
                accessibilityRole="button"
                accessibilityLabel={`Playback speed ${speed}x`}
                hitSlop={6}
                style={({ pressed }) => [
                  styles.speedPill,
                  {
                    backgroundColor: speedPillBg,
                    opacity: !hasValidUrl ? 0.45 : pressed ? 0.75 : 1,
                  },
                ]}
              >
                <Text style={[styles.speedText, { color: speedTextColor }]}>
                  {speed}x
                </Text>
              </Pressable>

              <View style={styles.timeMetaRow}>
                {time ? (
                  <Text style={[styles.timeText, { color: secondaryFg }]}>
                    {time}
                  </Text>
                ) : null}
                {isOutgoing && messageStatus ? (
                  <ReadReceiptTicks
                    status={messageStatus}
                    onAccentSurface={isOutgoing}
                    size={13}
                  />
                ) : null}
              </View>
            </View>
          </View>
        </View>
      </View>

      {!hasValidUrl ? (
        <Text style={[styles.errorText, { color: isOutgoing ? '#FFE4E6' : colors.danger }]}>
          Audio file is unavailable or has an invalid URL.
        </Text>
      ) : playback.error ? (
        <Text style={[styles.errorText, { color: isOutgoing ? '#FFE4E6' : colors.danger }]}>
          Playback error: {playback.error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    minWidth: 250,
    maxWidth: '84%',
    padding: 10,
    paddingRight: 13,
    gap: 6,
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  playButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackArea: {
    flex: 1,
    gap: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  durationText: {
    fontSize: 12,
    fontFamily: tf.semibold,
  },
  rightMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  timeMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  speedPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  speedText: {
    fontSize: 12,
    fontFamily: tf.bold,
  },
  timeText: {
    fontSize: 12,
    opacity: 0.9,
    fontFamily: tf.regular,
  },
  errorText: {
    fontSize: 12,
    fontFamily: tf.regular,
  },
});
