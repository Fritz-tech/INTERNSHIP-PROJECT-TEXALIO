import { Redirect } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { authClient } from '@/services/auth-client';
import { useTheme } from '@/theme/useTheme';

export default function Index() {
  const { data: sessionData, isPending } = authClient.useSession();
  const { colors } = useTheme();

  if (isPending) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  if (sessionData?.session && sessionData?.user?.id) {
    return <Redirect href="/(tabs)/chats" />;
  }

  return <Redirect href="/(auth)/welcome" />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
