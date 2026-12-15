import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { ScalePressable } from '@/components/ScalePressable';
import { type ProfileData } from '@/features/profile/types';
import {
  type ThemePreference,
  useThemePreference,
} from '@/theme/themePreference';
import { useTheme } from '@/theme/useTheme';

import { ConfirmModal } from './ConfirmModal';
import { Container, SettingsCard, SettingsRow } from './SettingsList';
import {
  SettingsAvatar,
  SettingsLink,
  SettingsScreenContainer,
  SettingsTitle,
} from './SettingsUI';

export interface SettingsScreenProps {
  user: ProfileData;
  onOpenProfile: () => void;
  onOpenAppearance: () => void;
  onOpenNotifications: () => void;
  onOpenPrivacy: () => void;
  onOpenAccount: () => void;
  onLogout: () => Promise<void>;
}

const THEME_LABELS: Record<ThemePreference, string> = {
  light: 'Light',
  white: 'White',
  dark: 'Dark',
  blackElegant: 'Black Elegant',
  glassmorphism: 'Glassmorphism',
  system: 'System',
};

export function SettingsScreen({
  user,
  onOpenProfile,
  onOpenAppearance,
  onOpenNotifications,
  onOpenPrivacy,
  onOpenAccount,
  onLogout,
}: SettingsScreenProps) {
  const { colors, glass, isDark, isGlassTheme, fonts, radius } = useTheme();
  const themePreference = useThemePreference();

  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleConfirmLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await onLogout();
      setLogoutModalOpen(false);
    } catch (err) {
      Alert.alert(
        'Log out failed',
        err instanceof Error && err.message
          ? err.message
          : 'Could not log out. Please try again.'
      );
    } finally {
      setLoggingOut(false);
    }
  };

  const letter = (user.name.trim()[0] || '?').toUpperCase();
  const avatarBg = isDark ? colors.surfaceStrong : '#F9D5DF';
  const profileSub = user.isAuthenticated
    ? user.about || user.phone || user.email || 'Hey there!'
    : 'Not signed in';

  return (
    <SettingsScreenContainer edges={['top']}>
      <Container>
        <SettingsTitle>Settings</SettingsTitle>

        <ScalePressable
          scaleTo={0.985}
          style={[
            st.profileCard,
            {
              borderRadius: radius.card,
              backgroundColor: isGlassTheme ? glass.cardBg : colors.surface,
              borderColor: isGlassTheme ? glass.border : colors.line,
            },
          ]}
          onPress={onOpenProfile}
          accessibilityRole="button"
          accessibilityLabel="Open profile"
        >
          <SettingsAvatar
            letter={letter}
            size={56}
            bg={avatarBg}
            color={colors.text}
            uri={user.photoUri}
          />
          <View style={st.profileTextWrap}>
            <Text
              style={[
                st.profileName,
                { color: colors.text, fontFamily: fonts.bold },
              ]}
              numberOfLines={1}
            >
              {user.name}
            </Text>
            <Text
              style={[
                st.profileAbout,
                { color: colors.muted, fontFamily: fonts.regular },
              ]}
              numberOfLines={1}
            >
              {profileSub}
            </Text>
          </View>
          <SettingsLink onPress={onOpenProfile}>Profile</SettingsLink>
        </ScalePressable>

        <View style={st.groupGap} />

        <SettingsCard>
          <SettingsRow
            label="Appearance"
            value={THEME_LABELS[themePreference]}
            onPress={onOpenAppearance}
          />
          <SettingsRow
            label="Notifications"
            onPress={onOpenNotifications}
          />
          <SettingsRow
            label="Notification SMS & Ringtones"
            subtitle="Pop-up SMS style, alert tones & sounds"
            onPress={onOpenNotifications}
          />
          <SettingsRow
            label="Privacy"
            onPress={onOpenPrivacy}
          />
        </SettingsCard>

        <View style={st.groupGap} />

        <SettingsCard>
          <SettingsRow
            label="Account"
            onPress={onOpenAccount}
          />
        </SettingsCard>

        <View style={st.groupGap} />

        <SettingsCard>
          <SettingsRow
            label="Log out"
            destructive
            disabled={!user.isAuthenticated}
            onPress={() => setLogoutModalOpen(true)}
          />
        </SettingsCard>
      </Container>

      <ConfirmModal
        visible={logoutModalOpen}
        title="Log out"
        message="Are you sure you want to log out of Textlio on this device?"
        confirmLabel="Log out"
        destructive
        loading={loggingOut}
        onCancel={() => setLogoutModalOpen(false)}
        onConfirm={() => {
          void handleConfirmLogout();
        }}
      />
    </SettingsScreenContainer>
  );
}

const st = StyleSheet.create({
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
  },
  profileTextWrap: {
    flex: 1,
    marginHorizontal: 14,
  },
  profileName: {
    fontSize: 18,
    fontWeight: '800',
  },
  profileAbout: {
    fontSize: 14,
    marginTop: 2,
  },
  groupGap: {
    height: 16,
  },
});
