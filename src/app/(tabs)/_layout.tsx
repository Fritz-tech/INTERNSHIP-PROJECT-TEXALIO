import { Redirect, Tabs } from 'expo-router';
import {
  Bell,
  MessageCircle,
  Phone,
  SlidersHorizontal,
  Users,
} from 'lucide-react-native';

import { FloatingTabBar } from '@/components/FloatingTabBar';
import { authClient } from '@/services/auth-client';
import { useTheme } from '@/theme/useTheme';

export const unstable_settings = {
  anchor: 'chats',
};

export default function TabsLayout() {
  const { data: sessionData, isPending, error } = authClient.useSession();
  const { colors } = useTheme();

  if (!isPending && !error && !sessionData?.session) {
    return <Redirect href="/(auth)/welcome" />;
  }

  return (
    <Tabs
      backBehavior="initialRoute"
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen
        name="chats"
        options={{
          title: 'Chats',
          tabBarIcon: ({ color, size }) => (
            <MessageCircle size={size} color={color} strokeWidth={2} />
          ),
        }}
      />
      <Tabs.Screen
        name="contacts"
        options={{
          title: 'Contacts',
          tabBarIcon: ({ color, size }) => <Users size={size} color={color} strokeWidth={2} />,
        }}
      />
      <Tabs.Screen
        name="calls"
        options={{
          title: 'Calls',
          tabBarIcon: ({ color, size }) => <Phone size={size} color={color} strokeWidth={2} />,
        }}
      />
      <Tabs.Screen
        name="alerts"
        options={{
          title: 'Alerts',
          tabBarIcon: ({ color, size }) => <Bell size={size} color={color} strokeWidth={2} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, size }) => (
            <SlidersHorizontal size={size} color={color} strokeWidth={2} />
          ),
        }}
      />
    </Tabs>
  );
}
