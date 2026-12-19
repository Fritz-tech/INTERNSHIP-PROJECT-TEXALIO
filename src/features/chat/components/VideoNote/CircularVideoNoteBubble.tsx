import { SymbolView } from 'expo-symbols';
import { useVideoPlayer, VideoView } from 'expo-video';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../../../../theme/useTheme';
import { formatAudioDuration } from '../AudioRecording/audioTypes';
import { ReadReceiptTicks } from '../ReadReceiptTicks';
import { fonts as tf } from '@/theme/tokens';

export interface CircularVideoNoteBubbleProps {
  uri: string;
  durationMs?: number;
  isOutgoing: boolean;
  time: string;
  status?: string;
  senderName?: string;
}

const CIRCLE_SIZE = 210;

function applyPlayerMuted(target: { muted: boolean }, muted: boolean) {
  target.muted = muted;
}

export function CircularVideoNoteBubble({
  uri,
  durationMs,
  isOutgoing,
  time,
  status,
  senderName,
}: CircularVideoNoteBubbleProps) {
  const { colors } = useTheme();
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = true;
    instance.muted = false;
  });

  useEffect(() => {
    const sub = player.addListener('playingChange', (event) => {
      setIsPlaying(event.isPlaying);
    });
    return () => {
      sub.remove();
    };
  }, [player]);

  const togglePlay = () => {
    if (isPlaying) {
      player.pause();
    } else {
      player.play();
    }
  };

  const durationText = durationMs ? formatAudioDuration(durationMs) : null;

  return (
    <View
      style={[
        styles.wrapper,
        { alignSelf: isOutgoing ? 'flex-end' : 'flex-start' },
      ]}
    >
      {!isOutgoing && senderName ? (
        <Text style={[styles.senderLabel, { color: colors.accentText }]}>
          {senderName}
        </Text>
      ) : null}

      <Pressable
        onPress={togglePlay}
        accessibilityRole="button"
        accessibilityLabel={isPlaying ? 'Pause video note' : 'Play video note'}
        style={[
          styles.circleFrame,
          {
            borderColor: isOutgoing ? colors.accent : colors.line,
            backgroundColor: colors.surfaceStrong,
          },
        ]}
      >
        <VideoView
          player={player}
          style={styles.videoCanvas}
          contentFit="cover"
          nativeControls={false}
        />

        {!isPlaying ? (
          <View style={styles.centerOverlay}>
            <View style={styles.playPill}>
              <SymbolView
                name={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }}
                size={24}
                tintColor="#FFFFFF"
              />
            </View>
          </View>
        ) : null}

        {durationText ? (
          <View style={styles.durationBadge}>
            <Text style={styles.durationText}>{durationText}</Text>
          </View>
        ) : null}

        <Pressable
          onPress={(event) => {
            event.stopPropagation();
            const nextMuted = !isMuted;
            applyPlayerMuted(player, nextMuted);
            setIsMuted(nextMuted);
          }}
          hitSlop={8}
          style={styles.muteBadge}
          accessibilityRole="button"
          accessibilityLabel={isMuted ? 'Unmute video note' : 'Mute video note'}
        >
          <SymbolView
            name={{
              ios: isMuted ? 'speaker.slash.fill' : 'speaker.wave.2.fill',
              android: isMuted ? 'volume_off' : 'volume_up',
              web: isMuted ? 'volume_off' : 'volume_up',
            }}
            size={14}
            tintColor="#FFFFFF"
          />
        </Pressable>
      </Pressable>

      {time || isOutgoing ? (
        <View
          style={[
            styles.metaRow,
            { justifyContent: isOutgoing ? 'flex-end' : 'flex-start' },
          ]}
        >
          {time ? (
            <Text style={[styles.metaText, { color: colors.muted }]}>
              {time}
            </Text>
          ) : null}
          {isOutgoing && status ? <ReadReceiptTicks status={status} /> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 5,
    maxWidth: CIRCLE_SIZE + 8,
  },
  senderLabel: {
    fontSize: 12,
    fontFamily: tf.bold,
    marginLeft: 6,
  },
  circleFrame: {
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
    borderWidth: 3,
    overflow: 'hidden',
    position: 'relative',
  },
  videoCanvas: {
    width: '100%',
    height: '100%',
  },
  centerOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(27, 24, 54, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playPill: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(27, 24, 54, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  durationBadge: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    backgroundColor: 'rgba(27, 24, 54, 0.72)',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  durationText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: tf.bold,
  },
  muteBadge: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(27, 24, 54, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
  },
  metaText: {
    fontSize: 12,
    fontFamily: tf.regular,
  },
});
