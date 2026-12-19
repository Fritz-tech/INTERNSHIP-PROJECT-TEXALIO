import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  SettingsAvatar,
  SettingsButton,
  SettingsField,
  SettingsLink,
} from '@/features/settings/components/SettingsUI';
import { useTheme } from '@/theme/useTheme';

import type { EditProfileValues, ProfileData } from '../types';
import { fonts as tf } from '@/theme/tokens';

export type ProfileFocusField =
  | 'name'
  | 'username'
  | 'phone'
  | 'about'
  | 'photo'
  | null;

export interface EditProfileModalProps {
  visible: boolean;
  user: ProfileData;
  focusField: ProfileFocusField;
  onClose: () => void;
  onSave: (values: EditProfileValues) => Promise<void>;
  onPhotoAction: (action: 'change' | 'remove') => Promise<void>;
}

interface FormErrors {
  name?: string;
  username?: string;
  phone?: string;
}

function EditProfileForm({
  user,
  focusField,
  onClose,
  onSave,
  onPhotoAction,
}: Omit<EditProfileModalProps, 'visible'>) {
  const { colors, isDark } = useTheme();
  const initialName = user.isAuthenticated ? user.name : '';

  const [name, setName] = useState(initialName);
  const [username, setUsername] = useState(user.username);
  const [phone, setPhone] = useState(user.phone);
  const [about, setAbout] = useState(user.about);
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const lockRef = useRef(false);

  const submit = async () => {
    if (lockRef.current || photoBusy) return;

    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    const normalizedUsername = username.trim().replace(/^@/, '').toLowerCase();
    const nextErrors: FormErrors = {};

    if (!trimmedName) {
      nextErrors.name = 'Enter your name';
    }
    if (
      normalizedUsername.length > 0 &&
      !/^[a-z0-9_]{3,20}$/.test(normalizedUsername)
    ) {
      nextErrors.username =
        '3 to 20 characters: lowercase letters, numbers or underscores';
    }
    if (
      trimmedPhone.length > 0 &&
      !/^\+?[0-9\s\-().]{6,22}$/.test(trimmedPhone)
    ) {
      nextErrors.phone = 'Enter a valid phone number (e.g. +234 801 234 5678)';
    }

    setErrors(nextErrors);
    setFormError('');
    if (Object.keys(nextErrors).length > 0) return;

    lockRef.current = true;
    setSaving(true);
    try {
      await onSave({
        name: trimmedName,
        username: normalizedUsername,
        about: about.trim(),
        phone: trimmedPhone,
      });
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not save your profile. Try again.'
      );
    } finally {
      lockRef.current = false;
      setSaving(false);
    }
  };

  const triggerPhoto = async (action: 'change' | 'remove') => {
    if (saving || photoBusy) return;
    setFormError('');
    setPhotoBusy(true);
    try {
      await onPhotoAction(action);
    } catch (err) {
      setFormError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not update profile photo.'
      );
    } finally {
      setPhotoBusy(false);
    }
  };

  const letter = (name.trim()[0] || user.name.trim()[0] || '?').toUpperCase();
  const avatarBg = isDark ? colors.surfaceStrong : '#F9D5DF';

  return (
    <SafeAreaView
      style={[st.safe, { backgroundColor: colors.background }]}
      edges={['top', 'bottom']}
    >
      <KeyboardAvoidingView
        style={st.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={st.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={st.header}>
            <Text style={[st.title, { color: colors.text }]}>Edit profile</Text>
            <SettingsLink onPress={saving || photoBusy ? undefined : onClose}>
              Cancel
            </SettingsLink>
          </View>

          <View style={st.avatarBlock}>
            <SettingsAvatar
              letter={letter}
              size={96}
              bg={avatarBg}
              color={colors.text}
              uri={user.photoUri}
            />
            <View style={st.photoActions}>
              <TouchableOpacity
                style={[st.pillPrimary, { backgroundColor: colors.accentSoft }]}
                onPress={() => void triggerPhoto('change')}
                disabled={saving || photoBusy}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Change photo"
              >
                <Text
                  style={[st.pillPrimaryText, { color: colors.accentText }]}
                >
                  {photoBusy ? 'Uploading…' : 'Change photo'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  st.pillOutline,
                  { borderColor: colors.line },
                  (!user.photoUri || saving || photoBusy) && st.pillDisabled,
                ]}
                disabled={!user.photoUri || saving || photoBusy}
                onPress={() => void triggerPhoto('remove')}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Remove photo"
              >
                <Text style={[st.pillOutlineText, { color: colors.text }]}>
                  Remove
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <SettingsField
            label="Display name"
            value={name}
            onChangeText={(value) => {
              setName(value);
              if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
              if (formError) setFormError('');
            }}
            maxLength={50}
            autoCapitalize="words"
            counter={`${name.length}/50`}
            autoFocus={focusField === 'name'}
            editable={!saving}
            error={errors.name}
          />

          <SettingsField
            label="Username"
            value={username}
            onChangeText={(value) => {
              setUsername(value.replace(/^@/, '').toLowerCase());
              if (errors.username) {
                setErrors((prev) => ({ ...prev, username: undefined }));
              }
              if (formError) setFormError('');
            }}
            maxLength={20}
            autoCorrect={false}
            placeholder="username (optional)"
            autoFocus={focusField === 'username'}
            editable={!saving}
            error={errors.username}
          />

          <SettingsField
            label="Phone number"
            value={phone}
            onChangeText={(value) => {
              setPhone(value);
              if (errors.phone) {
                setErrors((prev) => ({ ...prev, phone: undefined }));
              }
              if (formError) setFormError('');
            }}
            maxLength={22}
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            placeholder="+1 555 123 4567"
            autoFocus={focusField === 'phone'}
            editable={!saving}
            error={errors.phone}
          />

          <SettingsField
            label="About"
            value={about}
            onChangeText={(value) => {
              setAbout(value);
              if (formError) setFormError('');
            }}
            maxLength={140}
            multiline
            autoCapitalize="sentences"
            textAlignVertical="top"
            placeholder="Add a short bio"
            counter={`${about.length}/140`}
            autoFocus={focusField === 'about'}
            editable={!saving}
          />

          <Text style={[st.syncNote, { color: colors.muted }]}>
            Display name, username, phone number, bio, and profile photo save
            to your account and appear for other Textlio users.
          </Text>

          {formError ? (
            <Text style={[st.formError, { color: colors.danger }]}>
              {formError}
            </Text>
          ) : null}

          <SettingsButton
            title={saving ? 'Saving…' : 'Save'}
            onPress={() => void submit()}
            loading={saving}
            disabled={photoBusy}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function EditProfileModal({
  visible,
  onClose,
  ...rest
}: EditProfileModalProps) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      {visible ? <EditProfileForm onClose={onClose} {...rest} /> : null}
    </Modal>
  );
}

const st = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safe: {
    flex: 1,
  },
  scroll: {
    padding: 24,
    paddingBottom: 48,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  title: {
    fontSize: 28,
    fontFamily: tf.display,
  },
  avatarBlock: {
    alignItems: 'center',
    marginBottom: 24,
  },
  photoActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  pillPrimary: {
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 999,
  },
  pillPrimaryText: {
    fontFamily: tf.bold,
  },
  pillOutline: {
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 999,
  },
  pillOutlineText: {
    fontFamily: tf.bold,
  },
  pillDisabled: {
    opacity: 0.4,
  },
  syncNote: {
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 16,
    fontFamily: tf.regular,
  },
  formError: {
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 12,
    fontFamily: tf.regular,
  },
});
