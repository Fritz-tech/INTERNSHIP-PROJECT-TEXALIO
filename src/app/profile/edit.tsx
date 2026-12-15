import { Stack, useRouter } from 'expo-router';

import { ProfileScreen } from '@/features/profile/components/ProfileScreen';
import { useProfileData } from '@/features/profile/useProfileData';

export default function EditProfileRoute() {
  const router = useRouter();
  const { profile, saveProfile, handlePhotoAction } = useProfileData();

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <ProfileScreen
        user={profile}
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/(tabs)/settings')
        }
        onSave={async (values) => {
          await saveProfile(values);
        }}
        onPhotoAction={handlePhotoAction}
      />
    </>
  );
}
