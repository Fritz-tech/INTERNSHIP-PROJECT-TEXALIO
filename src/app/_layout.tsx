import {
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    useFonts,
} from '@expo-google-fonts/inter';
import {
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useMemo, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { CallCoordinatorProvider } from '@/features/calls/CallContext';
import { SmsPopupBannerHost } from '@/features/notifications/SmsPopupBannerHost';
import { useStreamChatAuthSync } from '@/services/useStreamChatSession';
import { useStreamVideoAuthSync } from '@/services/useStreamVideoSession';
import {
  hydrateThemePreference,
  isThemePreferenceHydrated,
} from '@/theme/themePreference';
import { useTheme } from '@/theme/useTheme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export const unstable_settings = {
  anchor: 'index',
};

export default function RootLayout() {
  const { colors, isDark } = useTheme();
  const [themeHydrated, setThemeHydrated] = useState(() =>
    isThemePreferenceHydrated()
  );
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
  });

  useStreamChatAuthSync();
  useStreamVideoAuthSync();

  useEffect(() => {
    let active = true;
    void hydrateThemePreference().finally(() => {
      if (active) setThemeHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!themeHydrated) return;
    if (process.env.EXPO_OS !== 'web') {
      void SystemUI.setBackgroundColorAsync(colors.background).catch(() => {});
    }
  }, [colors.background, themeHydrated]);

  useEffect(() => {
    if ((fontsLoaded || fontError) && themeHydrated) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError, themeHydrated]);

  const navigationTheme = useMemo(
    () => ({
      ...(isDark ? DarkTheme : DefaultTheme),
      colors: {
        ...(isDark ? DarkTheme.colors : DefaultTheme.colors),
        primary: colors.accent,
        background: colors.background,
        card: colors.surface,
        text: colors.text,
        border: colors.line,
        notification: colors.accent,
      },
    }),
    [colors, isDark]
  );

  if ((!fontsLoaded && !fontError) || !themeHydrated) {
    return null;
  }

  return (
    <GestureHandlerRootView
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <SafeAreaProvider>
        <ThemeProvider value={navigationTheme}>
          <StatusBar style={isDark ? 'light' : 'dark'} animated />
          <CallCoordinatorProvider>
            <Stack>
              <Stack.Screen name="index" options={{ headerShown: false }} />
              <Stack.Screen name="onboarding" options={{ headerShown: false, animation: 'fade' }} />
              <Stack.Screen name="(auth)" options={{ headerShown: false }} />
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen
                name="chat/[id]"
                options={{ headerShown: false }}
              />
              <Stack.Screen name="ai/index" options={{ headerShown: false }} />
              <Stack.Screen name="chats/archived" options={{ headerShown: false }} />
              <Stack.Screen name="chat/info" options={{ headerShown: false }} />
              <Stack.Screen name="contacts/add" options={{ title: 'Add Contact' }} />
              <Stack.Screen name="contacts/[id]" options={{ headerShown: false }} />
              <Stack.Screen name="groups/create" options={{ title: 'New Group' }} />
              <Stack.Screen name="groups/info" options={{ title: 'Group Info' }} />
              <Stack.Screen name="calls/index" options={{ title: 'Calls' }} />
              <Stack.Screen
                name="calls/[id]"
                options={{
                  headerShown: false,
                  gestureEnabled: false,
                  presentation: 'fullScreenModal',
                }}
              />
              <Stack.Screen name="profile/edit" options={{ title: 'Edit Profile' }} />
              <Stack.Screen name="settings/appearance" options={{ title: 'Appearance' }} />
              <Stack.Screen name="settings/notifications" options={{ title: 'Notifications' }} />
              <Stack.Screen name="settings/privacy" options={{ title: 'Privacy & Security' }} />
              <Stack.Screen name="settings/blocked-users" options={{ title: 'Blocked Users' }} />
              <Stack.Screen name="settings/account" options={{ title: 'Account' }} />
            </Stack>
            <SmsPopupBannerHost />
          </CallCoordinatorProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
