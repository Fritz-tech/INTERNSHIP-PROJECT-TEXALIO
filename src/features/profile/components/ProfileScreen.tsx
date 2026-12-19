import { Camera, Pencil } from 'lucide-react-native';
import { useState } from 'react';
import {
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { ScalePressable } from '@/components/ScalePressable';

import {
  Container,
  SectionHeader,
  SettingsCard,
  SettingsRow,
} from '@/features/settings/components/SettingsList';
import {
  SettingsAvatar,
  SettingsButton,
  SettingsScreenContainer,
} from '@/features/settings/components/SettingsUI';
import { useTheme } from '@/theme/useTheme';

import { EditProfileModal, type ProfileFocusField } from './EditProfileModal';
import {
  type EditProfileValues,
  formatJoinedDate,
  type ProfileData,
} from '../types';
import { fonts as tf } from '@/theme/tokens';

export interface ProfileScreenProps {
  user: ProfileData;
  onBack: () => void;
  onSave: (values: EditProfileValues) => Promise<void>;
  onPhotoAction: (action: 'change' | 'remove') => Promise<void>;
}

export function ProfileScreen({
  user,
  onBack,
  onSave,
  onPhotoAction,
}: ProfileScreenProps) {
  const { colors, isDark } = useTheme();
  const { width } = useWindowDimensions();
  const avatarSize = Math.round(Math.min(144, Math.max(104, width * 0.3)));

  const [editState, setEditState] = useState<{
    visible: boolean;
    field: ProfileFocusField;
  }>({ visible: false, field: null });

  const openEdit = (field: ProfileFocusField = null) =>
    setEditState({ visible: true, field });
  const closeEdit = () =>
    setEditState((prev) => ({ ...prev, visible: false }));

  const letter = (user.name.trim()[0] || '?').toUpperCase();
  const avatarBg = isDark ? colors.surfaceStrong : '#F9D5DF';

  return (
    <SettingsScreenContainer onBack={onBack} edges={['top', 'bottom']}>
      <Container>
        <View style={st.hero}>
          <View>
            <SettingsAvatar
              letter={letter}
              size={avatarSize}
              bg={avatarBg}
              color={colors.text}
              uri={user.photoUri}
            />
            <ScalePressable
              scaleTo={0.92}
              style={[
                st.cameraBadge,
                {
                  backgroundColor: colors.accent,
                  borderColor: colors.background,
                },
              ]}
              onPress={() => openEdit('photo')}
              accessibilityRole="button"
              accessibilityLabel="Change profile photo"
            >
              <Camera size={17} color={colors.onAccent} strokeWidth={2.2} />
            </ScalePressable>
          </View>

          <Text style={[st.name, { color: colors.text }]} numberOfLines={2}>
            {user.name}
          </Text>
          <Text style={[st.username, { color: colors.muted }]}>
            {user.username ? `@${user.username}` : 'Username not added'}
          </Text>
          {user.about ? (
            <Text style={[st.about, { color: colors.text }]}>{user.about}</Text>
          ) : null}

          <SettingsButton
            title="Edit profile"
            icon={<Pencil size={15} color={colors.onAccent} strokeWidth={2.2} />}
            onPress={() => openEdit(null)}
            disabled={!user.isAuthenticated}
            style={st.editButton}
          />
        </View>

        <SectionHeader title="About" />
        <SettingsCard>
          <SettingsRow
            label="About"
            subtitle={
              user.about || 'Add a short bio so people know who you are'
            }
            onPress={user.isAuthenticated ? () => openEdit('about') : undefined}
          />
        </SettingsCard>

        <SectionHeader title="Personal info" />
        <SettingsCard>
          <SettingsRow
            label="Display name"
            value={user.isAuthenticated ? user.name : 'Not signed in'}
            onPress={user.isAuthenticated ? () => openEdit('name') : undefined}
          />
          <SettingsRow
            label="Username"
            value={user.username ? `@${user.username}` : 'Not added'}
            onPress={
              user.isAuthenticated ? () => openEdit('username') : undefined
            }
          />
          <SettingsRow
            label="Phone number"
            value={user.phone || 'Not added'}
            onPress={user.isAuthenticated ? () => openEdit('phone') : undefined}
          />
          <SettingsRow
            label="Email"
            value={user.email || 'Not added'}
          />
        </SettingsCard>

        <SectionHeader title="Account" />
        <SettingsCard>
          <SettingsRow
            label="Joined"
            value={formatJoinedDate(user.joinedAt)}
          />
        </SettingsCard>

        <Text style={[st.hint, { color: colors.muted }]}>
          Manage password and session actions in Settings, under Account.
        </Text>
      </Container>

      <EditProfileModal
        visible={editState.visible}
        user={user}
        focusField={editState.field}
        onClose={closeEdit}
        onSave={onSave}
        onPhotoAction={onPhotoAction}
      />
    </SettingsScreenContainer>
  );
}

const st = StyleSheet.create({
  hero: {
    alignItems: 'center',
    paddingTop: 4,
  },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    fontSize: 26,
    fontFamily: tf.display,
    marginTop: 16,
    textAlign: 'center',
  },
  username: {
    fontSize: 15,
    marginTop: 4,
    fontFamily: tf.regular,
  },
  about: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 10,
    paddingHorizontal: 8,
    fontFamily: tf.regular,
  },
  editButton: {
    alignSelf: 'stretch',
    marginTop: 20,
  },
  hint: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 16,
    fontFamily: tf.regular,
  },
});
