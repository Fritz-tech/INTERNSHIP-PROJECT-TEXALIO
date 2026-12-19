import { Stack, useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  Container,
  SettingsCard,
  SettingsRow,
} from '@/features/settings/components/SettingsList';
import {
  SettingsScreenContainer,
  SettingsTitle,
} from '@/features/settings/components/SettingsUI';
import {
  type ThemePreference,
  setThemePreference,
  useThemePreference,
} from '@/theme/themePreference';
import { useTheme } from '@/theme/useTheme';
import { fonts as tf } from '@/theme/tokens';

const APPEARANCE_OPTIONS: { value: ThemePreference; label: string; subtitle?: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'white', label: 'White (Glass)' },
  { value: 'dark', label: 'Dark' },
  {
    value: 'blackElegant',
    label: 'Black Elegant',
    subtitle: 'Obsidian glass & glowing gradient accents',
  },
  {
    value: 'glassmorphism',
    label: 'Glassmorphism',
    subtitle: 'Translucent frosted glass & rounded liquid surfaces',
  },
  { value: 'system', label: 'System' },
];

function RadioIndicator({ selected }: { selected: boolean }) {
  const { colors } = useTheme();

  if (selected) {
    return (
      <View
        style={[
          styles.radioSelectedOuter,
          { backgroundColor: colors.accent },
        ]}
      >
        <View style={styles.radioSelectedInner} />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.radioUnselected,
        { borderColor: colors.muted },
      ]}
    />
  );
}

export default function AppearanceSettingsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const themePreference = useThemePreference();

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
          <SettingsTitle>Appearance</SettingsTitle>

          <SettingsCard>
            {APPEARANCE_OPTIONS.map((opt) => {
              const selected = themePreference === opt.value;
              return (
                <SettingsRow
                  key={opt.value}
                  label={opt.label}
                  subtitle={opt.subtitle}
                  showChevron={false}
                  rightElement={<RadioIndicator selected={selected} />}
                  onPress={() => {
                    void setThemePreference(opt.value);
                  }}
                />
              );
            })}
          </SettingsCard>

          <Text style={[styles.caption, { color: colors.muted }]}>
            System follows your phone setting.
          </Text>
        </Container>
      </SettingsScreenContainer>
    </>
  );
}

const styles = StyleSheet.create({
  radioUnselected: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.8,
  },
  radioSelectedOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelectedInner: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: '#FFFFFF',
  },
  caption: {
    fontSize: 13.5,
    marginTop: 12,
    marginLeft: 4,
    lineHeight: 20,
    fontFamily: tf.regular,
  },
});
