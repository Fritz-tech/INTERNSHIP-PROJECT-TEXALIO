import type { BottomTabBarProps } from 'expo-router/tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TAB_BAR_GAP, TAB_BAR_HEIGHT, fonts as tf } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

/**
 * Floating pill tab bar from the redesign: an ink pill that sits above the
 * home indicator. The active tab expands into a light pill with its label.
 * It is laid out in normal flow (not absolute), so screens need no extra
 * bottom padding.
 */
export function FloatingTabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { colors, fonts, elevation, glass } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.wrap,
        {
          backgroundColor: colors.background,
          paddingBottom: Math.max(insets.bottom, 8) + TAB_BAR_GAP - 8,
        },
      ]}
    >
      <View
        style={[
          styles.bar,
          elevation.floating,
          { backgroundColor: colors.tabBar, shadowColor: glass.shadowColor },
        ]}
      >
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          if ((options as { href?: unknown }).href === null) return null;
          const focused = state.index === index;
          const label =
            typeof options.tabBarLabel === 'string'
              ? options.tabBarLabel
              : (options.title ?? route.name);
          const color = focused ? colors.tabActiveFg : colors.tabInactive;
          const icon = options.tabBarIcon?.({ focused, color, size: focused ? 20 : 22 });
          const hasBadge = options.tabBarBadge != null && options.tabBarBadge !== '';

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };
          const onLongPress = () => {
            emitter.emit({ type: 'tabLongPress', target: route.key });
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              onLongPress={onLongPress}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
              hitSlop={4}
              style={focused ? styles.itemFocused : styles.item}
            >
              <Animated.View
                layout={LinearTransition.springify().damping(18)}
                style={[
                  styles.pill,
                  focused && { backgroundColor: colors.tabActiveBg, paddingHorizontal: 16 },
                ]}
              >
                {icon}
                {focused ? (
                  <Text
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.2}
                    style={[styles.label, { color, fontFamily: fonts.semibold }]}
                  >
                    {label}
                  </Text>
                ) : null}
                {hasBadge && !focused ? (
                  <View style={[styles.badge, { backgroundColor: colors.spark, borderColor: colors.tabBar }]} />
                ) : null}
              </Animated.View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 20,
    paddingTop: 6,
  },
  bar: {
    height: TAB_BAR_HEIGHT,
    borderRadius: TAB_BAR_HEIGHT / 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 9,
  },
  item: {
    minWidth: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemFocused: {
    flexShrink: 1,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    height: 48,
    minWidth: 48,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  label: {
    fontSize: 14,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  badge: {
    position: 'absolute',
    top: 11,
    right: 11,
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1.5,
  },
});
