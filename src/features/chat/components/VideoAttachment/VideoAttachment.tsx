import * as ImagePicker from 'expo-image-picker';
import { SymbolView } from 'expo-symbols';
import { createVideoPlayer, type VideoThumbnail } from 'expo-video';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  Pressable,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '../../../../theme/useTheme';
import {
  type ChatVideoAttachment,
  type SelectedVideoAttachment,
  validateVideoAsset,
} from './videoTypes';

export interface UseVideoAttachmentsOptions {
  /** Called right before opening the gallery (e.g. close Emoji/Sticker/GIF pickers). */
  onBeforeOpen?: () => void;
}

/**
 * Generates a first-frame thumbnail on iOS/Android via expo-video without
 * failing the pick if thumbnail extraction isn't supported on the platform.
 */
async function tryGenerateThumbnail(
  uri: string
): Promise<VideoThumbnail | undefined> {
  if (Platform.OS === 'web') return undefined;
  let player: ReturnType<typeof createVideoPlayer> | null = null;
  try {
    player = createVideoPlayer(uri);
    const thumbnails = await player.generateThumbnailsAsync([0]);
    return thumbnails[0];
  } catch {
    return undefined;
  } finally {
    try {
      player?.release();
    } catch {
      // Ignore cleanup errors if player was already released.
    }
  }
}

/**
 * Encapsulates video gallery permission checks, selection, validation,
 * thumbnail extraction, and Stream-ready upload preparation.
 */
export function useVideoAttachments(options?: UseVideoAttachmentsOptions) {
  const onBeforeOpen = options?.onBeforeOpen;

  const [selectedVideo, setSelectedVideo] =
    useState<SelectedVideoAttachment | null>(null);
  const [isSelecting, setIsSelecting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const clearError = useCallback(() => {
    setErrorMessage(null);
  }, []);

  const clearVideo = useCallback(() => {
    setSelectedVideo(null);
    setErrorMessage(null);
  }, []);

  const pickVideo = useCallback(async () => {
    onBeforeOpen?.();
    setErrorMessage(null);
    setIsSelecting(true);

    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        const message =
          'Photo library permission is required to attach videos.';
        setErrorMessage(message);

        if (!permission.canAskAgain) {
          Alert.alert('Permission Required', message, [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Open Settings',
              onPress: () => {
                Linking.openSettings().catch(() => {});
              },
            },
          ]);
        }
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['videos'],
        allowsMultipleSelection: false,
        quality: 1,
        videoExportPreset: ImagePicker.VideoExportPreset.Passthrough,
        preferredAssetRepresentationMode:
          ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Current,
      });

      if (result.canceled || !result.assets?.[0]) {
        return;
      }

      const asset = result.assets[0];
      const validationError = validateVideoAsset(asset);
      if (validationError) {
        setErrorMessage(validationError);
        return;
      }

      const fileName =
        asset.fileName?.trim() ||
        asset.uri.split('/').pop()?.split('?')[0] ||
        `video-${Date.now()}.mp4`;

      const thumbnail = await tryGenerateThumbnail(asset.uri);

      setSelectedVideo({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        uri: asset.uri,
        fileName,
        mimeType: asset.mimeType || 'video/mp4',
        width: asset.width > 0 ? asset.width : 1280,
        height: asset.height > 0 ? asset.height : 720,
        durationMs:
          typeof asset.duration === 'number' ? asset.duration : undefined,
        fileSize: asset.fileSize ?? undefined,
        thumbnail,
      });
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Could not open your video library. Please try again.'
      );
    } finally {
      setIsSelecting(false);
    }
  }, [onBeforeOpen]);

  /**
   * Validates the staged video and prepares a ChatVideoAttachment.
   * When a live Stream Chat `channel` is connected later, upload via:
   * `const uploaded = await channel.sendFile(selectedVideo.uri, selectedVideo.fileName, selectedVideo.mimeType);`
   * and assign `remoteUrl: uploaded.file`.
   */
  const sendStagedVideo = useCallback(
    async (
      onReady: (video: ChatVideoAttachment) => void
    ): Promise<boolean> => {
      if (!selectedVideo || isUploading) return false;

      setIsUploading(true);
      setErrorMessage(null);
      try {
        const invalid = validateVideoAsset(selectedVideo);
        if (invalid) {
          throw new Error(invalid);
        }

        // Stream Chat upload hook-in point:
        // const uploaded = await channel.sendFile(selectedVideo.uri, selectedVideo.fileName, selectedVideo.mimeType);
        // remoteUrl = uploaded.file;
        onReady({
          id: selectedVideo.id,
          uri: selectedVideo.uri,
          fileName: selectedVideo.fileName,
          mimeType: selectedVideo.mimeType,
          width: selectedVideo.width,
          height: selectedVideo.height,
          durationMs: selectedVideo.durationMs,
          fileSize: selectedVideo.fileSize,
          thumbnail: selectedVideo.thumbnail,
          thumbnailUri: selectedVideo.thumbnailUri,
        });

        setSelectedVideo(null);
        return true;
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Failed to prepare video attachment. Please try again.'
        );
        return false;
      } finally {
        setIsUploading(false);
      }
    },
    [isUploading, selectedVideo]
  );

  return {
    selectedVideo,
    isSelecting,
    isUploading,
    isBusy: isSelecting || isUploading,
    errorMessage,
    pickVideo,
    clearVideo,
    clearError,
    sendStagedVideo,
  };
}

export interface VideoAttachmentButtonProps {
  onPress: () => void;
  hasSelection?: boolean;
  isLoading?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Composer button matching existing icon controls to select a video from gallery.
 */
export function VideoAttachmentButton({
  onPress,
  hasSelection = false,
  isLoading = false,
  style,
}: VideoAttachmentButtonProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      style={style}
      onPress={onPress}
      disabled={isLoading}
      accessibilityRole="button"
      accessibilityLabel="Attach video from gallery"
    >
      {isLoading ? (
        <ActivityIndicator size="small" color={colors.accent} />
      ) : (
        <SymbolView
          name={{
            ios: 'video',
            android: 'videocam',
            web: 'videocam',
          }}
          size={22}
          tintColor={hasSelection ? colors.accent : '#6E6A85'}
        />
      )}
    </Pressable>
  );
}
