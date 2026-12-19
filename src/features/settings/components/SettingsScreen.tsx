import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { ScalePressable } from '@/components/ScalePressable';
import { type ProfileData } from '@/features/profile/types';
import {
  setThemePreference,
  type ThemePreference,
  useThemePreference,
} from '@/theme/themePreference';
import {
  blackElegantColors,
  darkColors,
  glassmorphismColors,
  lightColors,
  whiteColors,
  type ThemeColors,
  fonts as tf,
} from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { ConfirmModal } from './ConfirmModal';
import { Container, SettingsCard, SettingsRow } from './SettingsList';
import {
  SettingsAvatar,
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

const THEME_SWATCHES: { pref: ThemePreference; label: string; palette: ThemeColors }[] = [
  { pref: 'light', label: 'Light', palette: lightColors },
  { pref: 'white', label: 'White', palette: whiteColors },
  { pref: 'dark', label: 'Dark', palette: darkColors },
  { pref: 'blackElegant', label: 'Black', palette: blackElegantColors },
  { pref: 'glassmorphism', label: 'Glass', palette: glassmorphismColors },
];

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
  const { colors, glass, isGlassTheme, fonts, radius } = useTheme();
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
  const cardSurface = isGlassTheme ? glass.cardBg : colors.surface;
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
            { borderRadius: radius.card + 4, backgroundColor: colors.tabBar },
          ]}
          onPress={onOpenProfile}
          accessibilityRole="button"
          accessibilityLabel="Open profile"
        >
          <SettingsAvatar
            letter={letter}
            size={56}
            bg={colors.spark}
            color={colors.onSpark}
            uri={user.photoUri}
          />
          <View style={st.profileTextWrap}>
            <Text
              style={[
                st.profileName,
                { color: '#FFFFFF', fontFamily: fonts.semibold },
              ]}
              numberOfLines={1}
            >
              {user.name}
            </Text>
            <Text
              style={[
                st.profileAbout,
                { color: '#B8B8C4', fontFamily: fonts.regular },
              ]}
              numberOfLines={1}
            >
              {profileSub}
            </Text>
          </View>
          <View style={[st.editPill, { backgroundColor: colors.tabActiveBg }]}>
            <Text style={[st.editPillText, { color: colors.tabActiveFg, fontFamily: fonts.semibold }]}>
              Edit
            </Text>
          </View>
        </ScalePressable>

        <View style={st.groupGap} />

        <View style={[st.themeCard, { borderRadius: radius.card, backgroundColor: cardSurface }]}>
          <View style={st.themeHead}>
            <Text style={[st.themeTitle, { color: colors.text, fontFamily: fonts.semibold }]}>
              Appearance
            </Text>
            <ScalePressable
              onPress={() => {
                void setThemePreference('system');
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: themePreference === 'system' }}
              style={st.systemBtn}
            >
              <Text
                style={{
                  color: themePreference === 'system' ? colors.accentText : colors.muted,
                  fontFamily: fonts.medium,
                  fontSize: 13,
                }}
              >
                {themePreference === 'system' ? 'Following system' : 'Follow system'}
              </Text>
            </ScalePressable>
          </View>
          <View style={st.swatchRow}>
            {THEME_SWATCHES.map(({ pref, label, palette }) => {
              const selected = themePreference === pref;
              return (
                <ScalePressable
                  key={pref}
                  scaleTo={0.95}
                  onPress={() => {
                    void setThemePreference(pref);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`${label} theme`}
                  accessibilityState={{ selected }}
                  style={st.swatchItem}
                >
                  <View
                    style={[
                      st.swatch,
                      {
                        backgroundColor: palette.background,
                        borderColor: selected ? colors.accent : colors.line,
                        borderWidth: selected ? 2.5 : 1,
                      },
                    ]}
                  >
                    <View style={[st.swatchLine, { width: '70%', backgroundColor: palette.bubbleIn === palette.background ? palette.surfaceStrong : palette.bubbleIn }]} />
                    <View style={[st.swatchLine, { width: '58%', alignSelf: 'flex-end', backgroundColor: palette.accent }]} />
                    <View style={[st.swatchLine, { width: '48%', backgroundColor: palette.bubbleIn === palette.background ? palette.surfaceStrong : palette.bubbleIn }]} />
                  </View>
                  <Text
                    maxFontSizeMultiplier={1.2}
                    style={{
                      color: selected ? colors.accentText : colors.muted,
                      fontFamily: selected ? fonts.semibold : fonts.medium,
                      fontSize: 11,
                    }}
                  >
                    {label}
                  </Text>
                </ScalePressable>
              );
            })}
          </View>
        </View>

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
    padding: 16,
  },
  editPill: {
    minHeight: 38,
    paddingHorizontal: 16,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editPillText: {
    fontSize: 13,
    fontFamily: tf.regular,
  },
  themeCard: {
    padding: 14,
    paddingBottom: 12,
  },
  themeHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  themeTitle: {
    fontSize: 15,
    fontFamily: tf.regular,
  },
  systemBtn: {
    minHeight: 44,
    justifyContent: 'center',
  },
  swatchRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  swatchItem: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  swatch: {
    width: '100%',
    height: 76,
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 6,
    gap: 5,
  },
  swatchLine: {
    height: 8,
    borderRadius: 4,
  },
  profileTextWrap: {
    flex: 1,
    marginHorizontal: 14,
  },
  profileName: {
    fontSize: 17,
    fontFamily: tf.regular,
  },
  profileAbout: {
    fontSize: 14,
    marginTop: 2,
    fontFamily: tf.regular,
  },
  groupGap: {
    height: 16,
  },
});
