import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

/**
 * Native splash is managed by `expo-splash-screen` in `_layout.tsx`.
 * Keeps export compatibility without rendering an Expo starter logo overlay.
 */
export function AnimatedSplashOverlay() {
  return null;
}

export function AnimatedIcon() {
  return (
    <View style={styles.iconContainer}>
      <Image
        style={styles.image}
        source={require('@/assets/images/splash-icon.png')}
        contentFit="contain"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  iconContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    width: 128,
    height: 128,
  },
  image: {
    width: 128,
    height: 128,
  },
});
