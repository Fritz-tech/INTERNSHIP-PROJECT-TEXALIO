import { useRouter } from 'expo-router';

import { WelcomeScreen } from '@/features/auth/components/WelcomeScreen';

export default function WelcomeRoute() {
  const router = useRouter();

  return (
    <WelcomeScreen
      onRegister={() => router.push('/(auth)/register')}
      onLogin={() => router.push('/(auth)/login')}
    />
  );
}
