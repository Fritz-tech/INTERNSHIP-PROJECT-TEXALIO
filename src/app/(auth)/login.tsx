import { useLocalSearchParams, useRouter } from 'expo-router';

import { LoginScreen } from '@/features/auth/components/LoginScreen';

export default function LoginRoute() {
  const router = useRouter();
  const { email } = useLocalSearchParams<{ email?: string | string[] }>();
  const resolvedEmail = Array.isArray(email) ? email[0] : email;

  return (
    <LoginScreen
      initialEmail={resolvedEmail}
      onBack={() => router.replace('/(auth)/welcome')}
      onForgotPassword={() => router.push('/(auth)/forgot')}
      onRegister={() => router.push('/(auth)/register')}
      onSuccess={() => router.replace('/(tabs)/chats')}
    />
  );
}
