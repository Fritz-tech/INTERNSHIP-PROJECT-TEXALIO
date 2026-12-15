import React from 'react';
import {
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface ScalePressableProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
}

/**
 * UI-thread tactile spring pressable respecting OS reduced-motion preferences.
 */
export function ScalePressable({
  children,
  style,
  scaleTo = 0.97,
  disabled,
  onPressIn,
  onPressOut,
  hitSlop,
  ...rest
}: ScalePressableProps) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      hitSlop={hitSlop ?? 6}
      onPressIn={(event) => {
        if (!disabled && !reducedMotion) {
          scale.set(withSpring(scaleTo, { damping: 18, stiffness: 320 }));
        }
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        if (!reducedMotion) {
          scale.set(withSpring(1, { damping: 16, stiffness: 280 }));
        }
        onPressOut?.(event);
      }}
      style={[
        style,
        animatedStyle,
        disabled ? { opacity: 0.5 } : undefined,
      ]}
    >
      {children}
    </AnimatedPressable>
  );
}
