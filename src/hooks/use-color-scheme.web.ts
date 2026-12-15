import { useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

import {
  resolveEffectiveScheme,
  useThemePreference,
} from '@/theme/themePreference';

const emptySubscribe = () => () => {};

/**
 * To support static rendering, this value needs to be re-calculated on the client side for web
 */
export function useColorScheme() {
  const hasHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const systemScheme = useRNColorScheme();
  const preference = useThemePreference();

  if (hasHydrated) {
    return resolveEffectiveScheme(preference, systemScheme);
  }

  return 'light';
}
