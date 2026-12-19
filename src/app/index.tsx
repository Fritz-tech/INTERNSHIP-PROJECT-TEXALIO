import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';

import { BrandSplash, splashVariantForTheme } from '@/components/BrandSplash';
import { hasSeenOnboarding } from '@/features/onboarding/onboardingStorage';
import { authClient } from '@/services/auth-client';
import { useTheme } from '@/theme/useTheme';

export default function Index() {
  const { data: sessionData, isPending } = authClient.useSession();
  const { variant } = useTheme();
  const [seenIntro, setSeenIntro] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    void hasSeenOnboarding().then((seen) => {
      if (active) setSeenIntro(seen);
    });
    return () => {
      active = false;
    };
  }, []);

  if (isPending || seenIntro === null) {
    return <BrandSplash variant={splashVariantForTheme(variant)} />;
  }

  if (sessionData?.session && sessionData?.user?.id) {
    return <Redirect href="/(tabs)/chats" />;
  }

  if (!seenIntro) {
    return <Redirect href="/onboarding" />;
  }

  return <Redirect href="/(auth)/welcome" />;
}
