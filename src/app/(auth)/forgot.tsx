import { useRouter } from 'expo-router';

import { ForgotPasswordScreen } from '@/features/auth/components/ForgotPasswordScreen';

export default function ForgotPasswordRoute() {
  const router = useRouter();

  return (
    <ForgotPasswordScreen
      onBack={() =>
        router.canGoBack() ? router.back() : router.replace('/(auth)/login')
      }
      onBackToLogin={() => router.replace('/(auth)/login')}
    />
  );
}
