import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { SymbolView } from 'expo-symbols';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../../../../theme/useTheme';
import { formatAudioDuration, type ChatAudioAttachment } from './audioTypes';
import { fonts as tf } from '@/theme/tokens';

export interface AudioMessageProps {
  audio: ChatAudioAttachment;
  isOutgoing: boolean;
  time: string;
  status?: string;
}

const WAVEFORM_HEIGHTS = [10, 18, 12, 22, 16, 26, 14, 20, 11, 24, 13, 18, 10];

/**
 * Renders an incoming or outgoing voice message bubble with play/pause,
 * progress indicator, current playback position, and total duration.
 */
export function AudioMessage({
  audio,
  isOutgoing,
  time,
  status: messageStatus,
}: AudioMessageProps) {
  const { colors, radius } = useTheme();
  const sourceUri = audio.remoteUrl ?? audio.uri;

  const player = useAudioPlayer({ uri: sourceUri }, { updateInterval: 100 });
  const playback = useAudioPlayerStatus(player);

  useEffect(() => {
    if (playback.didJustFinish) {
      player.seekTo(0).catch(() => {});
    }
  }, [playback.didJustFinish, player]);

  const totalDurationMs =
    playback.duration > 0 ? playback.duration * 1000 : audio.durationMs;
  const currentPositionMs = Math.min(
    playback.currentTime * 1000,
    totalDurationMs
  );
  const progressRatio =
    totalDurationMs > 0 ? Math.min(1, currentPositionMs / totalDurationMs) : 0;

  function handleToggle() {
    if (playback.playing) {
      player.pause();
      return;
    }
    if (playback.didJustFinish || currentPositionMs >= totalDurationMs) {
      player.seekTo(0).catch(() => {});
    }
    player.play();
  }

  const bubbleBg = isOutgoing ? colors.accent : colors.bubbleIn;
  const primaryFg = isOutgoing ? colors.onAccent : colors.text;
  const secondaryFg = isOutgoing ? colors.onAccent : colors.muted;
  const playBtnBg = isOutgoing ? colors.onAccent : colors.accent;
  const playIconTint = isOutgoing ? colors.accent : colors.onAccent;
  const inactiveBarColor = isOutgoing
    ? 'rgba(255, 255, 255, 0.42)'
    : colors.line;
  const activeBarColor = isOutgoing ? colors.onAccent : colors.accent;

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
          onPress={handleToggle}
          accessibilityRole="button"
          accessibilityLabel={
            playback.playing ? 'Pause audio message' : 'Play audio message'
          }
          style={({ pressed }) => [
            styles.playButton,
            {
              backgroundColor: playBtnBg,
              opacity: pressed ? 0.78 : 1,
            },
          ]}
        >
          <SymbolView
            name={{
              ios: playback.playing ? 'pause.fill' : 'play.fill',
              android: playback.playing ? 'pause' : 'play_arrow',
              web: playback.playing ? 'pause' : 'play_arrow',
            }}
            size={20}
            tintColor={playIconTint}
          />
        </Pressable>

        <View style={styles.trackArea}>
          <View style={styles.waveformRow}>
            {WAVEFORM_HEIGHTS.map((barHeight, index) => {
              const barThreshold = (index + 1) / WAVEFORM_HEIGHTS.length;
              const isPlayed = progressRatio >= barThreshold;
              return (
                <View
                  key={index}
                  style={[
                    styles.waveBar,
                    {
                      height: barHeight,
                      backgroundColor: isPlayed
                        ? activeBarColor
                        : inactiveBarColor,
                    },
                  ]}
                />
              );
            })}
          </View>

          <View
            style={[
              styles.progressTrack,
              { backgroundColor: inactiveBarColor },
            ]}
          >
            <View
              style={[
                styles.progressFill,
                {
                  width: `${Math.round(progressRatio * 100)}%`,
                  backgroundColor: activeBarColor,
                },
              ]}
            />
          </View>

          <View style={styles.metaRow}>
            <Text style={[styles.durationText, { color: primaryFg }]}>
              {formatAudioDuration(currentPositionMs)} /{' '}
              {formatAudioDuration(totalDurationMs)}
            </Text>
            <Text style={[styles.timeText, { color: secondaryFg }]}>
              {time}
              {isOutgoing && messageStatus ? ` · ${messageStatus}` : ''}
            </Text>
          </View>
        </View>
      </View>

      {playback.error ? (
        <Text style={[styles.errorText, { color: colors.danger }]}>
          Unable to play audio: {playback.error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    minWidth: 232,
    maxWidth: '82%',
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
    gap: 5,
  },
  waveformRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    height: 26,
  },
  waveBar: {
    width: 3,
    borderRadius: 3,
  },
  progressTrack: {
    height: 3,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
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
