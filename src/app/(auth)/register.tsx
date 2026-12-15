import { useRouter } from 'expo-router';

import { RegisterScreen } from '@/features/auth/components/RegisterScreen';

export default function RegisterRoute() {
  const router = useRouter();

  return (
    <RegisterScreen
      onBack={() => router.replace('/(auth)/welcome')}
      onLogin={() => router.push('/(auth)/login')}
      onSuccess={() => router.replace('/(tabs)/chats')}
    />
  );
}
