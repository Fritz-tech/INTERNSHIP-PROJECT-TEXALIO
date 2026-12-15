import * as ImagePicker from 'expo-image-picker';
import { SymbolView } from 'expo-symbols';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '../../../../theme/useTheme';
import { compressImageForChat } from '../../../../utils/imageCompression';
import {
  MAX_IMAGE_SELECTION,
  type ChatImageAttachment,
  type SelectedImageAttachment,
  validateImageAsset,
} from './imageTypes';

export interface UseImageAttachmentsOptions {
  /** Called right before opening the gallery (e.g. close Emoji/Sticker/GIF pickers). */
  onBeforeOpen?: () => void;
}

/**
 * Encapsulates device gallery permission handling, multi-image selection,
 * file validation, individual removal, and Stream-ready upload preparation.
 */
export function useImageAttachments(options?: UseImageAttachmentsOptions) {
  const onBeforeOpen = options?.onBeforeOpen;

  const [selectedImages, setSelectedImages] = useState<SelectedImageAttachment[]>([]);
  const [isSelecting, setIsSelecting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const clearError = useCallback(() => {
    setErrorMessage(null);
  }, []);

  const removeImage = useCallback((id: string) => {
    setSelectedImages((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearImages = useCallback(() => {
    setSelectedImages([]);
    setErrorMessage(null);
  }, []);

  const pickImages = useCallback(async () => {
    onBeforeOpen?.();
    setErrorMessage(null);

    const remainingSlots = MAX_IMAGE_SELECTION - selectedImages.length;
    if (remainingSlots <= 0) {
      setErrorMessage(`You can attach up to ${MAX_IMAGE_SELECTION} images at once.`);
      return;
    }

    setIsSelecting(true);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        const message =
          'Photo library permission is required to attach images.';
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
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: remainingSlots,
        quality: 0.85,
      });

      if (result.canceled || !Array.isArray(result.assets)) {
        return;
      }

      const validAdditions: SelectedImageAttachment[] = [];
      const validationErrors: string[] = [];

      result.assets.forEach((asset, index) => {
        const validationError = validateImageAsset(asset);
        if (validationError) {
          validationErrors.push(validationError);
          return;
        }

        const uri = asset.uri;
        const derivedName =
          asset.fileName?.trim() ||
          uri.split('/').pop()?.split('?')[0] ||
          `image-${Date.now()}-${index}.jpg`;

        validAdditions.push({
          id: `${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
          uri,
          fileName: derivedName,
          mimeType: asset.mimeType || 'image/jpeg',
          width: asset.width > 0 ? asset.width : 800,
          height: asset.height > 0 ? asset.height : 600,
          fileSize: asset.fileSize ?? undefined,
        });
      });

      if (validAdditions.length > 0) {
        setSelectedImages((prev) => {
          const existingUris = new Set(prev.map((item) => item.uri));
          const deduped = validAdditions.filter(
            (item) => !existingUris.has(item.uri)
          );
          return [...prev, ...deduped].slice(0, MAX_IMAGE_SELECTION);
        });
      }

      if (validationErrors.length > 0) {
        setErrorMessage(validationErrors[0]);
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Could not open your photo library. Please try again.';
      setErrorMessage(message);
    } finally {
      setIsSelecting(false);
    }
  }, [onBeforeOpen, selectedImages.length]);

  /**
   * Validates staged images and prepares ChatImageAttachment objects.
   * When a live Stream Chat `channel` is connected later, replace the
   * mapping below with `await channel.sendImage(img.uri, img.fileName, img.mimeType)`.
   */
  const sendStagedImages = useCallback(
    async (onReady: (attachments: ChatImageAttachment[]) => void): Promise<boolean> => {
      if (selectedImages.length === 0 || isUploading) return false;

      setIsUploading(true);
      setErrorMessage(null);
      try {
        const prepared: ChatImageAttachment[] = await Promise.all(
          selectedImages.map(async (img) => {
            const invalid = validateImageAsset(img);
            if (invalid) {
              throw new Error(invalid);
            }

            const optimized = await compressImageForChat({
              uri: img.uri,
              fileName: img.fileName,
              mimeType: img.mimeType,
              width: img.width,
              height: img.height,
            });

            return {
              id: img.id,
              uri: optimized.uri,
              fileName: optimized.fileName,
              mimeType: optimized.mimeType,
              width: optimized.width,
              height: optimized.height,
            };
          })
        );

        onReady(prepared);
        setSelectedImages([]);
        return true;
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Failed to prepare image attachments. Please try again.'
        );
        return false;
      } finally {
        setIsUploading(false);
      }
    },
    [isUploading, selectedImages]
  );

  return {
    selectedImages,
    isSelecting,
    isUploading,
    isBusy: isSelecting || isUploading,
    errorMessage,
    pickImages,
    removeImage,
    clearImages,
    clearError,
    sendStagedImages,
  };
}

export interface ImageAttachmentButtonProps {
  onPress: () => void;
  hasSelection?: boolean;
  isLoading?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Composer button that matches existing icon buttons and launches gallery selection.
 */
export function ImageAttachmentButton({
  onPress,
  hasSelection = false,
  isLoading = false,
  style,
}: ImageAttachmentButtonProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      style={style}
      onPress={onPress}
      disabled={isLoading}
      accessibilityRole="button"
      accessibilityLabel="Attach images from gallery"
    >
      {isLoading ? (
        <ActivityIndicator size="small" color={colors.accent} />
      ) : (
        <SymbolView
          name={{
            ios: 'photo',
            android: 'image',
            web: 'image',
          }}
          size={22}
          tintColor={hasSelection ? colors.accent : '#6E6A85'}
        />
      )}
    </Pressable>
  );
}
