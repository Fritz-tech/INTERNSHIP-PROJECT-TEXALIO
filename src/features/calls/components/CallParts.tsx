import type { LucideIcon } from 'lucide-react-native';
import { WifiOff } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fonts as tf } from '@/theme/tokens';

export const callColors = {
  bg: '#0C0C10',
  tile: '#1C1C24',
  sheet: '#16161D',
  glass: 'rgba(255,255,255,0.16)',
  accent: '#D7F25A',
  primary: '#5B4EF5',
  danger: '#F2445A',
  success: '#1E8E5A',
  text: '#FFFFFF',
  textMuted: '#A3A3B2',
  warning: 'rgba(176,62,100,0.55)',
  avatarBg: '#E1DDFF',
} as const;

export type CallButtonVariant =
  | 'glass'
  | 'active'
  | 'danger'
  | 'success'
  | 'light';

const BUTTON_VARIANTS: Record<CallButtonVariant, { bg: string; fg: string }> =
  {
    glass: { bg: callColors.glass, fg: '#FFFFFF' },
    active: { bg: '#FFFFFF', fg: callColors.bg },
    danger: { bg: callColors.danger, fg: '#FFFFFF' },
    success: { bg: callColors.success, fg: '#FFFFFF' },
    light: { bg: '#FFFFFF', fg: callColors.primary },
  };

/** Full-screen dark call container with light status bar text. */
export function CallShell({
  children,
  bg = callColors.bg,
}: {
  children: React.ReactNode;
  bg?: string;
}) {
  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <StatusBar barStyle="light-content" />
      {children}
    </View>
  );
}

/** Safe-area wrapper for full-screen call overlays. */
export function CallSafeArea({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <SafeAreaView style={[{ flex: 1 }, style]} edges={['top', 'bottom']}>
      {children}
    </SafeAreaView>
  );
}

/** Round call action button with optional label below. */
export function CallButton({
  icon: Icon,
  label,
  onPress,
  variant = 'glass',
  size = 64,
  disabled = false,
}: {
  icon: LucideIcon;
  label?: string;
  onPress?: () => void;
  variant?: CallButtonVariant;
  size?: number;
  disabled?: boolean;
}) {
  const palette = BUTTON_VARIANTS[variant];
  return (
    <View style={{ alignItems: 'center', minWidth: size }}>
      <TouchableOpacity
        onPress={onPress}
        disabled={disabled}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: palette.bg,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled ? 0.45 : 1,
        }}
      >
        <Icon size={size * 0.4} color={palette.fg} strokeWidth={2.2} />
      </TouchableOpacity>
      {label ? <Text style={styles.buttonLabel}>{label}</Text> : null}
    </View>
  );
}

/** Evenly spaced row of CallButtons pinned to the bottom of a call screen. */
export function ControlsRow({ children }: { children: React.ReactNode }) {
  return <View style={styles.controls}>{children}</View>;
}

function PulseRing({ delay, size }: { delay: number; size: number }) {
  const [anim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.sequence([
      Animated.delay(delay),
      Animated.loop(
        Animated.timing(anim, {
          toValue: 1,
          duration: 2400,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        })
      ),
    ]);
    loop.start();
    return () => {
      loop.stop();
    };
  }, [anim, delay]);

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 1.5,
        borderColor: callColors.accent,
        opacity: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [0.5, 0],
        }),
        transform: [
          {
            scale: anim.interpolate({
              inputRange: [0, 1],
              outputRange: [1, 1.9],
            }),
          },
        ],
      }}
    />
  );
}

/** Large circular contact avatar with optional expanding pulse rings while ringing. */
export function CallAvatar({
  name,
  photoUri,
  size = 150,
  pulse = false,
}: {
  name: string;
  photoUri?: string | null;
  size?: number;
  pulse?: boolean;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const initial = (name?.trim()?.[0] || '?').toUpperCase();
  const showImage = Boolean(photoUri) && !imageFailed;

  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {pulse ? (
        <>
          <PulseRing size={size} delay={0} />
          <PulseRing size={size} delay={1200} />
        </>
      ) : null}

      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: callColors.avatarBg,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        {showImage && photoUri ? (
          <Image
            source={{ uri: photoUri }}
            style={{ width: size, height: size, borderRadius: size / 2 }}
            onError={() => setImageFailed(true)}
          />
        ) : (
          <Text
            style={{
              fontSize: Math.round(size * 0.42),
              fontFamily: tf.bold,
              color: callColors.bg,
            }}
          >
            {initial}
          </Text>
        )}
      </View>
    </View>
  );
}

export function PoorConnectionPill() {
  return (
    <View style={styles.pill}>
      <WifiOff size={14} color="#FFFFFF" />
      <Text style={styles.pillText}>Poor connection</Text>
    </View>
  );
}

export function formatDuration(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Ticks every second while `running` is true and returns MM:SS (or H:MM:SS). */
export function useCallTimer(running: boolean, initialSeconds = 0): string {
  const [seconds, setSeconds] = useState(initialSeconds);

  useEffect(() => {
    if (!running) {
      return undefined;
    }

    const id = setInterval(() => {
      setSeconds((prev) => prev + 1);
    }, 1000);

    return () => {
      clearInterval(id);
    };
  }, [running]);

  return formatDuration(running ? seconds : initialSeconds);
}

const styles = StyleSheet.create({
  buttonLabel: {
    color: callColors.text,
    fontSize: 13,
    marginTop: 8,
    fontFamily: tf.regular,
  },
  controls: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-start',
    width: '100%',
    maxWidth: 540,
    alignSelf: 'center',
    paddingHorizontal: 10,
    paddingTop: 12,
    paddingBottom: 28,
  },
  pill: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: callColors.warning,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    marginTop: 12,
  },
  pillText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: tf.semibold,
  },
});
