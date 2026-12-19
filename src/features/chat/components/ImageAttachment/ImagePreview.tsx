import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useTheme } from '../../../../theme/useTheme';
import type { SelectedImageAttachment } from './imageTypes';
import { fonts as tf } from '@/theme/tokens';

export interface ImagePreviewProps {
  /** Currently staged images waiting to be sent. */
  images: SelectedImageAttachment[];
  /** True while the gallery picker or upload step is running. */
  isLoading?: boolean;
  /** Non-fatal permission, validation, or upload error message. */
  errorMessage?: string | null;
  /** Removes a single staged image by its ID. */
  onRemoveImage: (id: string) => void;
  /** Clears all staged images. */
  onClearAll: () => void;
  /** Opens the gallery again to add more images. */
  onAddMore: () => void;
  /** Sends all staged images. */
  onSendImages: () => void;
  /** Dismisses the current error banner. */
  onDismissError?: () => void;
}

/**
 * Preview panel shown directly above the chat composer whenever images are
 * selected, loading, or reporting a permission/validation/upload error.
 */
export function ImagePreview({
  images,
  isLoading = false,
  errorMessage = null,
  onRemoveImage,
  onClearAll,
  onAddMore,
  onSendImages,
  onDismissError,
}: ImagePreviewProps) {
  const { colors, spacing, radius, typography } = useTheme();

  if (images.length === 0 && !isLoading && !errorMessage) {
    return null;
  }

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
          gap: spacing.sm,
        },
      ]}
    >
      {/* Graceful permission / invalid-file / upload error banner */}
      {errorMessage ? (
        <View
          style={[
            styles.errorBanner,
            {
              backgroundColor: colors.background,
              borderColor: colors.danger,
              borderRadius: radius.bubble,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.sm,
            },
          ]}
        >
          <Text
            style={[
              typography.meta,
              { flex: 1, color: colors.danger, fontSize: 13 },
            ]}
          >
            {errorMessage}
          </Text>
          {onDismissError && (
            <Pressable
              onPress={onDismissError}
              accessibilityRole="button"
              accessibilityLabel="Dismiss image error"
              hitSlop={8}
            >
              <SymbolView
                name={{ ios: 'xmark', android: 'close', web: 'close' }}
                size={16}
                tintColor={colors.danger}
              />
            </Pressable>
          )}
        </View>
      ) : null}

      {/* Header bar with selection count + Clear / Send actions */}
      {(images.length > 0 || isLoading) && (
        <View style={styles.headerRow}>
          <View style={styles.statusGroup}>
            {isLoading && (
              <ActivityIndicator size="small" color={colors.accent} />
            )}
            <Text style={[typography.label, { color: colors.muted, fontSize: 12 }]}>
              {isLoading
                ? 'PROCESSING IMAGES...'
                : `${images.length} ${images.length === 1 ? 'IMAGE' : 'IMAGES'} SELECTED`}
            </Text>
          </View>

          {images.length > 0 && !isLoading && (
            <View style={[styles.headerActions, { gap: spacing.sm }]}>
              <Pressable
                onPress={onClearAll}
                accessibilityRole="button"
                accessibilityLabel="Remove all selected images"
                hitSlop={6}
              >
                <Text style={[typography.meta, { color: colors.danger, fontFamily: tf.semibold }]}>
                  Clear
                </Text>
              </Pressable>

              <Pressable
                onPress={onSendImages}
                accessibilityRole="button"
                accessibilityLabel={`Send ${images.length} selected images`}
                style={({ pressed }) => [
                  styles.sendPill,
                  {
                    backgroundColor: colors.accent,
                    borderRadius: radius.button,
                    paddingHorizontal: spacing.md,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <SymbolView
                  name={{ ios: 'paperplane.fill', android: 'send', web: 'send' }}
                  size={13}
                  tintColor={colors.onAccent}
                />
                <Text
                  style={{
                    color: colors.onAccent,
                    fontSize: 13,
                    fontFamily: tf.bold,
                  }}
                >
                  Send ({images.length})
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      )}

      {/* Horizontal thumbnail strip with per-image remove buttons */}
      {images.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="always"
          contentContainerStyle={{ gap: spacing.sm, paddingVertical: 2 }}
        >
          {images.map((item) => (
            <View
              key={item.id}
              style={[
                styles.thumbWrapper,
                {
                  borderRadius: radius.bubble,
                  borderColor: colors.line,
                  backgroundColor: colors.background,
                },
              ]}
            >
              <Image
                source={{ uri: item.uri }}
                style={styles.thumbImage}
                contentFit="cover"
              />
              <Pressable
                onPress={() => onRemoveImage(item.id)}
                disabled={isLoading}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${item.fileName}`}
                style={({ pressed }) => [
                  styles.removeButton,
                  { opacity: pressed ? 0.75 : 1 },
                ]}
              >
                <SymbolView
                  name={{ ios: 'xmark', android: 'close', web: 'close' }}
                  size={12}
                  tintColor="#FFFFFF"
                />
              </Pressable>
            </View>
          ))}

          <Pressable
            onPress={onAddMore}
            disabled={isLoading}
            accessibilityRole="button"
            accessibilityLabel="Add more images"
            style={({ pressed }) => [
              styles.addMoreTile,
              {
                borderRadius: radius.bubble,
                borderColor: colors.line,
                backgroundColor: colors.accentSoft,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <SymbolView
              name={{ ios: 'plus', android: 'add', web: 'add' }}
              size={22}
              tintColor={colors.accentText}
            />
            <Text style={{ fontSize: 12, fontFamily: tf.semibold, color: colors.accentText }}>
              Add
            </Text>
          </Pressable>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sendPill: {
    height: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  thumbWrapper: {
    width: 78,
    height: 78,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  removeButton: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(18, 17, 29, 0.76)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addMoreTile: {
    width: 78,
    height: 78,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
});
