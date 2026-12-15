import * as ImagePicker from 'expo-image-picker';
import { useSyncExternalStore } from 'react';
import { Alert, Linking } from 'react-native';

import { getAuthErrorMessage } from '@/features/auth/utils/auth-errors';
import { authClient } from '@/services/auth-client';
import {
  fetchAuthenticatedBackend,
  resolveBackendAssetUrl,
} from '@/services/backend-api';
import { compressAvatarForUpload } from '@/utils/imageCompression';

import type { EditProfileValues, ProfileData } from './types';

interface LocalProfileDraft {
  localPhotoUri: string | null;
  photoRemoved: boolean;
}

interface ProfileApiResponse {
  image?: string | null;
  user?: {
    id?: string;
    name?: string;
    email?: string;
    image?: string | null;
    phone?: string | null;
    username?: string | null;
    about?: string | null;
  };
  error?: unknown;
}

let draft: LocalProfileDraft = {
  localPhotoUri: null,
  photoRemoved: false,
};

const draftListeners = new Set<() => void>();

function notifyDraft() {
  draftListeners.forEach((listener) => listener());
}

function subscribeDraft(listener: () => void) {
  draftListeners.add(listener);
  return () => {
    draftListeners.delete(listener);
  };
}

function getDraftSnapshot(): LocalProfileDraft {
  return draft;
}

export function clearLocalProfileDraft(): void {
  draft = {
    localPhotoUri: null,
    photoRemoved: false,
  };
  notifyDraft();
}

export function useProfileData() {
  const session = authClient.useSession();
  const localDraft = useSyncExternalStore(
    subscribeDraft,
    getDraftSnapshot,
    getDraftSnapshot
  );

  const rawUser = session.data?.user;
  const userWithExtras = rawUser as
    | ({
        id: string;
        name?: string | null;
        email?: string | null;
        emailVerified?: boolean;
        image?: string | null;
        createdAt?: string | Date | null;
        phone?: string | null;
        username?: string | null;
        about?: string | null;
      })
    | undefined;
  const remoteImage = resolveBackendAssetUrl(
    typeof userWithExtras?.image === 'string' && userWithExtras.image
      ? userWithExtras.image
      : null
  );
  const photoUri = localDraft.photoRemoved
    ? null
    : localDraft.localPhotoUri ?? remoteImage;

  const profile: ProfileData = {
    id: userWithExtras?.id ?? null,
    name:
      userWithExtras?.name?.trim() ||
      (userWithExtras ? 'Textlio user' : 'Not signed in'),
    username:
      typeof userWithExtras?.username === 'string'
        ? userWithExtras.username.trim()
        : '',
    about:
      typeof userWithExtras?.about === 'string'
        ? userWithExtras.about.trim()
        : '',
    phone:
      typeof userWithExtras?.phone === 'string'
        ? userWithExtras.phone.trim()
        : '',
    email: userWithExtras?.email ?? '',
    emailVerified: Boolean(userWithExtras?.emailVerified),
    joinedAt: userWithExtras?.createdAt
      ? new Date(userWithExtras.createdAt).toISOString()
      : null,
    photoUri,
    hasLocalPhotoPreview: Boolean(localDraft.localPhotoUri),
    isAuthenticated: Boolean(userWithExtras),
  };

  const saveProfile = async (values: EditProfileValues): Promise<{
    hasUnpersistedFields: boolean;
  }> => {
    if (!userWithExtras) {
      throw new Error('Log in to save profile changes.');
    }

    const trimmedName = values.name.trim();
    const trimmedPhone = values.phone.trim();
    const normalizedUsername = values.username.trim().replace(/^@/, '').toLowerCase();
    const trimmedAbout = values.about.trim();

    const existingPhone =
      typeof userWithExtras.phone === 'string'
        ? userWithExtras.phone.trim()
        : '';
    const existingUsername =
      typeof userWithExtras.username === 'string'
        ? userWithExtras.username.trim()
        : '';
    const existingAbout =
      typeof userWithExtras.about === 'string'
        ? userWithExtras.about.trim()
        : '';

    if (
      trimmedName !== (userWithExtras.name ?? '').trim() ||
      trimmedPhone !== existingPhone ||
      normalizedUsername !== existingUsername ||
      trimmedAbout !== existingAbout
    ) {
      await fetchAuthenticatedBackend<ProfileApiResponse>('/profile', {
        method: 'POST',
        body: {
          name: trimmedName,
          phone: trimmedPhone || null,
          username: normalizedUsername || null,
          about: trimmedAbout || null,
        },
        fallbackError: 'Could not save profile changes.',
      });
      await session.refetch();
    }

    return {
      hasUnpersistedFields: false,
    };
  };

  const savePhoneNumber = async (rawPhone: string): Promise<void> => {
    if (!userWithExtras) {
      throw new Error('Log in to update your phone number.');
    }
    const cleaned = rawPhone.trim();
    if (cleaned.length > 0 && !/^\+?[0-9\s\-().]{6,22}$/.test(cleaned)) {
      throw new Error('Enter a valid phone number (e.g. +234 801 234 5678).');
    }

    await fetchAuthenticatedBackend<ProfileApiResponse>('/profile', {
      method: 'POST',
      body: { phone: cleaned || null },
      fallbackError: 'Could not update your phone number.',
    });
    await session.refetch();
  };

  const handlePhotoAction = async (
    action: 'change' | 'remove'
  ): Promise<void> => {
    if (action === 'remove') {
      if (userWithExtras) {
        try {
          await fetchAuthenticatedBackend<ProfileApiResponse>('/profile/photo', {
            method: 'DELETE',
            fallbackError: 'Could not remove profile photo.',
          });
          await session.refetch();
        } catch (err) {
          throw new Error(
            getAuthErrorMessage(err, 'Could not remove profile photo.')
          );
        }
      }

      draft = {
        ...draft,
        localPhotoUri: null,
        photoRemoved: true,
      };
      notifyDraft();
      return;
    }

    if (!userWithExtras) {
      Alert.alert('Sign in required', 'Log in to update your profile photo.');
      return;
    }

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      const message =
        'Photo library permission is required to choose a profile photo.';
      if (!permission.canAskAgain) {
        Alert.alert('Permission required', message, [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Open Settings',
            onPress: () => {
              Linking.openSettings().catch(() => {});
            },
          },
        ]);
      } else {
        Alert.alert('Permission required', message);
      }
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.78,
      base64: true,
    });

    if (result.canceled || !result.assets?.[0]?.uri) {
      return;
    }

    const asset = result.assets[0];
    const compressed = await compressAvatarForUpload({
      uri: asset.uri,
      width: asset.width,
      height: asset.height,
      fallbackBase64: asset.base64 ?? null,
    });

    // Optimistic compressed preview while uploading to backend
    draft = {
      ...draft,
      localPhotoUri: compressed.uri,
      photoRemoved: false,
    };
    notifyDraft();

    try {
      await fetchAuthenticatedBackend<ProfileApiResponse>('/profile/photo', {
        method: 'POST',
        body: {
          base64: compressed.base64,
          mimeType: compressed.mimeType,
        },
        fallbackError: 'Could not upload profile photo.',
      });

      draft = {
        ...draft,
        localPhotoUri: null,
        photoRemoved: false,
      };
      notifyDraft();
      await session.refetch();
    } catch (err) {
      draft = {
        ...draft,
        localPhotoUri: null,
        photoRemoved: false,
      };
      notifyDraft();
      throw err;
    }
  };

  return {
    profile,
    isPending: session.isPending,
    refetch: session.refetch,
    saveProfile,
    savePhoneNumber,
    handlePhotoAction,
  };
}
