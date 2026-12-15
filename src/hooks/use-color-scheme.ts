import { useColorScheme as useRNColorScheme } from 'react-native';

import {
  resolveEffectiveScheme,
  useThemePreference,
} from '@/theme/themePreference';

export function useColorScheme() {
  const systemScheme = useRNColorScheme();
  const preference = useThemePreference();

  return resolveEffectiveScheme(preference, systemScheme);
}
