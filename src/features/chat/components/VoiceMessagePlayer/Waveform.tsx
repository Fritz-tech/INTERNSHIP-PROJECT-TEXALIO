import { useState } from 'react';
import {
  type GestureResponderEvent,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';

export interface WaveformProps {
  /** Normalized bar heights (0..1). */
  bars: number[];
  /** Current playback progress ratio (0..1). */
  progress: number;
  activeColor: string;
  inactiveColor: string;
  disabled?: boolean;
  /** Called with a normalized ratio (0..1) when the user taps to seek. */
  onSeek: (ratio: number) => void;
}

const MAX_BAR_HEIGHT = 24;

/**
 * Interactive waveform + linear progress bar that supports tap-to-seek
 * across the full width of the voice message.
 */
export function Waveform({
  bars,
  progress,
  activeColor,
  inactiveColor,
  disabled = false,
  onSeek,
}: WaveformProps) {
  const [trackWidth, setTrackWidth] = useState(0);
  const clampedProgress = Math.max(0, Math.min(1, progress));

  function handlePress(event: GestureResponderEvent) {
    if (disabled || trackWidth <= 0) return;
    const ratio = Math.max(
      0,
      Math.min(1, event.nativeEvent.locationX / trackWidth)
    );
    onSeek(ratio);
  }

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled}
      onLayout={(event) => {
        setTrackWidth(event.nativeEvent.layout.width);
      }}
      accessibilityRole="adjustable"
      accessibilityLabel="Audio playback progress"
      style={styles.container}
    >
      <View style={styles.barsRow}>
        {bars.map((heightRatio, index) => {
          const threshold = (index + 1) / bars.length;
          const isPlayed = clampedProgress >= threshold;
          return (
            <View
              key={index}
              style={[
                styles.bar,
                {
                  height: Math.max(5, Math.round(heightRatio * MAX_BAR_HEIGHT)),
                  backgroundColor: isPlayed ? activeColor : inactiveColor,
                },
              ]}
            />
          );
        })}
      </View>

      <View style={[styles.progressTrack, { backgroundColor: inactiveColor }]}>
        <View
          style={[
            styles.progressFill,
            {
              width: `${Math.round(clampedProgress * 100)}%`,
              backgroundColor: activeColor,
            },
          ]}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 5,
    paddingVertical: 2,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: MAX_BAR_HEIGHT,
    gap: 2,
  },
  bar: {
    flex: 1,
    maxWidth: 4,
    minWidth: 2,
    borderRadius: 2,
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
});
