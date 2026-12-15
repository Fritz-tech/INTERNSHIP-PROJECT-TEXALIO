import { useNavigation, useRouter } from 'expo-router';
import { useLayoutEffect } from 'react';

import { getAuthErrorMessage } from '@/features/auth/utils/auth-errors';
import {
  clearLocalProfileDraft,
  useProfileData,
} from '@/features/profile/useProfileData';
import { SettingsScreen } from '@/features/settings/components/SettingsScreen';
import { authClient } from '@/services/auth-client';
import { disconnectFromChat } from '@/services/stream-chat';
import { disconnectFromVideo } from '@/services/stream-video';

export default function SettingsTabScreen() {
  const navigation = useNavigation();
  const router = useRouter();
  const { profile } = useProfileData();

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
  }, [navigation]);

  const handleLogout = async () => {
    await Promise.allSettled([disconnectFromChat(), disconnectFromVideo()]);
    const { error } = await authClient.signOut();
    if (error) {
      throw new Error(
        getAuthErrorMessage(error, 'Could not log out. Please try again.')
      );
    }
    clearLocalProfileDraft();
    router.replace('/(auth)/welcome');
  };

  return (
    <SettingsScreen
      user={profile}
      onOpenProfile={() => router.push('/profile/edit')}
      onOpenAppearance={() => router.push('/settings/appearance')}
      onOpenNotifications={() => router.push('/settings/notifications')}
      onOpenPrivacy={() => router.push('/settings/privacy')}
      onOpenAccount={() => router.push('/settings/account')}
      onLogout={handleLogout}
    />
  );
}
