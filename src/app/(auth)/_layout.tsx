import { DarkTheme, DefaultTheme, Redirect, Stack, ThemeProvider } from 'expo-router';

import { authClient } from '@/services/auth-client';
import { useTheme } from '@/theme/useTheme';

export const unstable_settings = {
  anchor: 'welcome',
};

export default function AuthLayout() {
  const { data: sessionData, isPending } = authClient.useSession();
  const { colors, isDark } = useTheme();

  if (!isPending && sessionData?.session && sessionData?.user?.id) {
    return <Redirect href="/(tabs)/chats" />;
  }

  return (
    <ThemeProvider value={isDark ? DarkTheme : DefaultTheme}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      />
    </ThemeProvider>
  );
}
