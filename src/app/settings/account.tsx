import { Stack, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { getAuthErrorMessage } from '@/features/auth/utils/auth-errors';
import { clearLocalProfileDraft, useProfileData } from '@/features/profile/useProfileData';
import {
  ChangePasswordSheet,
  type ChangePasswordPayload,
} from '@/features/settings/components/ChangePasswordSheet';
import {
  Container,
  SettingsCard,
  SettingsRow,
} from '@/features/settings/components/SettingsList';
import {
  SettingsButton,
  SettingsField,
  SettingsScreenContainer,
  SettingsTitle,
} from '@/features/settings/components/SettingsUI';
import { Sheet } from '@/features/settings/components/Sheet';
import { authClient } from '@/services/auth-client';
import { fetchAuthenticatedBackend } from '@/services/backend-api';
import { disconnectFromChat } from '@/services/stream-chat';
import { disconnectFromVideo } from '@/services/stream-video';
import { useTheme } from '@/theme/useTheme';
import { fonts as tf } from '@/theme/tokens';

export default function AccountSettingsScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { profile, savePhoneNumber } = useProfileData();

  const [phoneOpen, setPhoneOpen] = useState(false);
  const [phoneInput, setPhoneInput] = useState(profile.phone);
  const [phoneError, setPhoneError] = useState('');
  const [savingPhone, setSavingPhone] = useState(false);

  const [passwordOpen, setPasswordOpen] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  const handleSavePhone = async (value: string) => {
    if (savingPhone) return;
    setPhoneError('');
    setSavingPhone(true);
    try {
      await savePhoneNumber(value);
      setPhoneOpen(false);
    } catch (err) {
      setPhoneError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not save phone number.'
      );
    } finally {
      setSavingPhone(false);
    }
  };

  const handleChangePassword = async ({
    currentPassword,
    newPassword,
  }: ChangePasswordPayload) => {
    const { error } = await authClient.changePassword({
      currentPassword,
      newPassword,
      revokeOtherSessions: false,
    });

    if (error) {
      throw new Error(
        getAuthErrorMessage(
          error,
          'Could not update your password. Check your current password and try again.'
        )
      );
    }
  };

  const handleConfirmDeleteAccount = async () => {
    if (deletingAccount) return;
    if (deleteConfirmText.trim() !== 'DELETE') {
      setDeleteError('Type DELETE in all caps to confirm.');
      return;
    }
    if (!deletePassword) {
      setDeleteError('Enter your current password to continue.');
      return;
    }

    setDeleteError('');
    setDeletingAccount(true);
    try {
      await fetchAuthenticatedBackend<{ deleted?: boolean; error?: unknown }>(
        '/account',
        {
          method: 'DELETE',
          body: {
            confirmation: 'DELETE',
            password: deletePassword,
          },
          fallbackError: 'Could not delete your account. Please try again.',
        }
      );

      await Promise.allSettled([
        disconnectFromChat(),
        disconnectFromVideo(),
        authClient.signOut().catch(() => {}),
      ]);
      clearLocalProfileDraft();
      setDeleteOpen(false);
      setDeleteConfirmText('');
      setDeletePassword('');
      router.replace('/(auth)/welcome');
    } catch (err) {
      setDeleteError(
        getAuthErrorMessage(
          err,
          'Could not delete your account. Check your password and try again.'
        )
      );
    } finally {
      setDeletingAccount(false);
    }
  };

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
          <SettingsTitle>Account</SettingsTitle>

          <SettingsCard>
            <SettingsRow
              label="Email"
              value={profile.email || 'Not added'}
              showChevron={false}
            />
            <SettingsRow
              label="Phone number"
              value={profile.phone || 'Not added'}
              disabled={!profile.isAuthenticated}
              showChevron={false}
              onPress={() => {
                setPhoneInput(profile.phone);
                setPhoneError('');
                setPhoneOpen(true);
              }}
            />
            <SettingsRow
              label="Sign-in method"
              value="Email"
              showChevron={false}
            />
            <SettingsRow
              label="Change password"
              disabled={!profile.isAuthenticated}
              showChevron={false}
              onPress={() => setPasswordOpen(true)}
            />
          </SettingsCard>

          <View style={styles.dangerSection}>
            <Text style={[styles.deleteHint, { color: colors.muted }]}>
              Permanently deletes your profile, saved media, sessions, and
              statuses. Past messages appear from a deleted user.
            </Text>

            <TouchableOpacity
              activeOpacity={0.78}
              disabled={!profile.isAuthenticated}
              onPress={() => {
                setDeleteConfirmText('');
                setDeletePassword('');
                setDeleteError('');
                setDeleteOpen(true);
              }}
              style={[
                styles.deleteCard,
                {
                  backgroundColor: isDark ? '#201829' : '#FFFFFF',
                  borderColor: colors.line,
                },
                !profile.isAuthenticated && { opacity: 0.55 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Delete account"
            >
              <Text style={[styles.deleteLabel, { color: colors.danger }]}>
                Delete account
              </Text>
            </TouchableOpacity>
          </View>
        </Container>
      </SettingsScreenContainer>

      <Sheet
        visible={phoneOpen}
        title="Phone number"
        onClose={savingPhone ? () => {} : () => setPhoneOpen(false)}
      >
        <SettingsField
          label="Phone number"
          value={phoneInput}
          onChangeText={(v) => {
            setPhoneInput(v);
            if (phoneError) setPhoneError('');
          }}
          keyboardType="phone-pad"
          placeholder="+1 555 123 4567"
          maxLength={22}
          autoFocus
          editable={!savingPhone}
          error={phoneError || undefined}
        />
        <SettingsButton
          title={savingPhone ? 'Saving…' : 'Save number'}
          loading={savingPhone}
          onPress={() => {
            void handleSavePhone(phoneInput);
          }}
        />
        {profile.phone ? (
          <TouchableOpacity
            style={styles.removeWrap}
            disabled={savingPhone}
            onPress={() => {
              void handleSavePhone('');
            }}
          >
            <Text style={[styles.removeText, { color: colors.danger }]}>
              Remove phone number
            </Text>
          </TouchableOpacity>
        ) : null}
      </Sheet>

      <ChangePasswordSheet
        visible={passwordOpen}
        onClose={() => setPasswordOpen(false)}
        onSubmit={handleChangePassword}
      />

      <Sheet
        visible={deleteOpen}
        title="Delete account"
        onClose={
          deletingAccount
            ? () => {}
            : () => {
                setDeleteOpen(false);
                setDeleteConfirmText('');
                setDeletePassword('');
                setDeleteError('');
              }
        }
      >
        <Text style={[styles.sheetDesc, { color: colors.muted }]}>
          This action is permanent. Enter your current password and type DELETE
          to remove your Textlio account.
        </Text>
        <SettingsField
          label="Current password"
          value={deletePassword}
          onChangeText={(value) => {
            setDeletePassword(value);
            if (deleteError) setDeleteError('');
          }}
          placeholder="Enter your password"
          secure
          editable={!deletingAccount}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <SettingsField
          label="Confirmation"
          value={deleteConfirmText}
          onChangeText={(value) => {
            setDeleteConfirmText(value);
            if (deleteError) setDeleteError('');
          }}
          placeholder="Type DELETE"
          autoCapitalize="characters"
          editable={!deletingAccount}
          error={deleteError || undefined}
        />
        <SettingsButton
          variant="destructive"
          title={deletingAccount ? 'Deleting account…' : 'Delete account'}
          loading={deletingAccount}
          disabled={
            deletingAccount ||
            deleteConfirmText.trim() !== 'DELETE' ||
            !deletePassword
          }
          onPress={() => {
            void handleConfirmDeleteAccount();
          }}
        />
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  dangerSection: {
    marginTop: 48,
  },
  deleteHint: {
    fontSize: 13.5,
    lineHeight: 20,
    marginBottom: 12,
    marginLeft: 4,
    fontFamily: tf.regular,
  },
  deleteCard: {
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteLabel: {
    fontSize: 16,
    fontFamily: tf.bold,
  },
  removeWrap: {
    alignItems: 'center',
    paddingVertical: 14,
  },
  removeText: {
    fontSize: 15,
    fontFamily: tf.semibold,
  },
  sheetDesc: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 14,
    fontFamily: tf.regular,
  },
});
