import { useLocalSearchParams, useRouter } from 'expo-router';

import { ResetPasswordScreen } from '@/features/auth/components/ResetPasswordScreen';

export default function ResetPasswordRoute() {
  const router = useRouter();
  const { token, error } = useLocalSearchParams<{
    token?: string | string[];
    error?: string | string[];
  }>();

  const resolvedToken = Array.isArray(token) ? token[0] : token;
  const resolvedError = Array.isArray(error) ? error[0] : error;

  return (
    <ResetPasswordScreen
      token={resolvedToken}
      linkError={resolvedError}
      onRequestNewLink={() => router.replace('/(auth)/forgot')}
      onBackToLogin={() => router.replace('/(auth)/login')}
    />
  );
}
