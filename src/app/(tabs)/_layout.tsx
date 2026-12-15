import { Redirect, Tabs } from 'expo-router';
import {
  Bell,
  MessageSquare,
  Phone,
  Settings,
  Users,
} from 'lucide-react-native';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { authClient } from '@/services/auth-client';
import { useTheme } from '@/theme/useTheme';

export const unstable_settings = {
  anchor: 'chats',
};

export default function TabsLayout() {
  const { data: sessionData, isPending, error } = authClient.useSession();
  const { colors, glass, isGlassTheme, fonts } = useTheme();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 8);

  if (!isPending && !error && !sessionData?.session) {
    return <Redirect href="/(auth)/welcome" />;
  }

  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
        tabBarActiveTintColor: colors.accentText,
        tabBarInactiveTintColor: colors.muted,
        tabBarActiveBackgroundColor: 'transparent',
        tabBarStyle: {
          height: 58 + bottomInset,
          paddingTop: 6,
          paddingBottom: bottomInset,
          backgroundColor: isGlassTheme ? glass.barBg : colors.surface,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: isGlassTheme ? glass.border : colors.line,
          elevation: 0,
        },
        tabBarItemStyle: {
          paddingVertical: 2,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontFamily: fonts.medium,
          fontWeight: '600',
        },
        headerStyle: {
          backgroundColor: colors.surface,
        },
        headerTintColor: colors.text,
      }}
    >
      <Tabs.Screen
        name="chats"
        options={{
          title: 'Chats',
          tabBarIcon: ({ color, size, focused }) => (
            <MessageSquare
              size={size ? Math.min(size, 22) : 22}
              color={color}
              strokeWidth={focused ? 2.1 : 1.75}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="contacts"
        options={{
          title: 'Contacts',
          tabBarIcon: ({ color, size, focused }) => (
            <Users
              size={size ? Math.min(size, 22) : 22}
              color={color}
              strokeWidth={focused ? 2.1 : 1.75}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="calls"
        options={{
          title: 'Calls',
          tabBarIcon: ({ color, size, focused }) => (
            <Phone
              size={size ? Math.min(size, 22) : 22}
              color={color}
              strokeWidth={focused ? 2.1 : 1.75}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="alerts"
        options={{
          title: 'Alerts',
          tabBarIcon: ({ color, size, focused }) => (
            <Bell
              size={size ? Math.min(size, 22) : 22}
              color={color}
              strokeWidth={focused ? 2.1 : 1.75}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, size, focused }) => (
            <Settings
              size={size ? Math.min(size, 22) : 22}
              color={color}
              strokeWidth={focused ? 2.1 : 1.75}
            />
          ),
        }}
      />
    </Tabs>
  );
}
