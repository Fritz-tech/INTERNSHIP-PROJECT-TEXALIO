import { Stack, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';

import {
  hydrateReadReceiptsPreference,
  setReadReceiptsPreference,
  useReadReceiptsPreference,
} from '@/features/chat/readReceiptsPreference';
import {
  Container,
  SettingsCard,
  SettingsRow,
} from '@/features/settings/components/SettingsList';
import {
  SettingsScreenContainer,
  SettingsTitle,
} from '@/features/settings/components/SettingsUI';
import { type OptionItem, OptionSheet } from '@/features/settings/components/Sheet';
import {
  hydrateSettingsPreferences,
  setSettingsPreference,
  type VisibilityOption,
  useSettingsPreferences,
} from '@/features/settings/preferences';
import { refreshBlockingState, useBlockingState } from '@/services/blocking';

const VISIBILITY_OPTIONS: OptionItem<VisibilityOption>[] = [
  { value: 'everyone', label: 'Everyone' },
  { value: 'contacts', label: 'Contacts' },
  { value: 'nobody', label: 'Nobody' },
];

function labelOf(value: VisibilityOption): string {
  return (
    VISIBILITY_OPTIONS.find((item) => item.value === value)?.label ?? 'Contacts'
  );
}

export default function PrivacySettingsScreen() {
  const router = useRouter();
  const prefs = useSettingsPreferences();
  const readReceiptsEnabled = useReadReceiptsPreference();
  const { blockedUsers } = useBlockingState();

  const [picker, setPicker] = useState<'lastSeen' | 'profilePhoto' | null>(null);

  useEffect(() => {
    void hydrateSettingsPreferences();
    void hydrateReadReceiptsPreference();
    void refreshBlockingState();
  }, []);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/settings');
    }
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SettingsScreenContainer onBack={handleBack}>
        <Container>
          <SettingsTitle>Privacy</SettingsTitle>

          <SettingsCard>
            <SettingsRow
              label="Last seen and online"
              subtitle="Who can see it"
              value={labelOf(prefs.lastSeenVisibility)}
              showChevron={false}
              onPress={() => setPicker('lastSeen')}
            />
            <SettingsRow
              label="Profile photo"
              value={labelOf(prefs.profilePhotoVisibility)}
              showChevron={false}
              onPress={() => setPicker('profilePhoto')}
            />
            <SettingsRow
              label="Read receipts"
              subtitle="Off hides yours and theirs"
              switchValue={readReceiptsEnabled}
              onSwitchChange={(value) => {
                void setReadReceiptsPreference(value);
              }}
            />
            <SettingsRow
              label="Typing indicator"
              switchValue={prefs.typingIndicator}
              onSwitchChange={(value) => {
                void setSettingsPreference('typingIndicator', value);
              }}
            />
            <SettingsRow
              label="Blocked users"
              subtitle="Manage people you blocked from their profile"
              value={String(blockedUsers.length)}
              onPress={() => router.push('/settings/blocked-users')}
            />
          </SettingsCard>
        </Container>
      </SettingsScreenContainer>

      <OptionSheet
        visible={picker === 'lastSeen'}
        title="Last seen and online"
        options={VISIBILITY_OPTIONS}
        value={prefs.lastSeenVisibility}
        onSelect={(value) => {
          void setSettingsPreference('lastSeenVisibility', value);
        }}
        onClose={() => setPicker(null)}
      />

      <OptionSheet
        visible={picker === 'profilePhoto'}
        title="Profile photo"
        options={VISIBILITY_OPTIONS}
        value={prefs.profilePhotoVisibility}
        onSelect={(value) => {
          void setSettingsPreference('profilePhotoVisibility', value);
        }}
        onClose={() => setPicker(null)}
      />
    </>
  );
}
