import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useTheme } from '../../../../theme/useTheme';
import {
  formatFileSize,
  formatVideoDuration,
  type SelectedVideoAttachment,
} from './videoTypes';

export interface VideoPreviewProps {
  /** Currently staged video waiting to be sent. */
  video: SelectedVideoAttachment | null;
  /** True while picking or uploading the video. */
  isLoading?: boolean;
  /** Permission, validation, or upload error message. */
  errorMessage?: string | null;
  /** Removes the staged video and closes the preview. */
  onRemove: () => void;
  /** Sends the staged video. */
  onSend: () => void;
  /** Dismisses the error banner. */
  onDismissError?: () => void;
}

/**
 * Pre-send video preview panel rendered directly above the message composer.
 */
export function VideoPreview({
  video,
  isLoading = false,
  errorMessage = null,
  onRemove,
  onSend,
  onDismissError,
}: VideoPreviewProps) {
  const { colors, spacing, radius, typography } = useTheme();

  if (!video && !isLoading && !errorMessage) {
    return null;
  }

  const sizeLabel = formatFileSize(video?.fileSize);
  const durationLabel = video?.durationMs
    ? formatVideoDuration(video.durationMs)
    : null;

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
      {/* Graceful permission / unsupported file / upload error banner */}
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
              accessibilityLabel="Dismiss video error"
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

      {/* Loading state while selecting or sending */}
      {isLoading && !video && (
        <View style={[styles.loadingRow, { paddingVertical: spacing.xs }]}>
          <ActivityIndicator size="small" color={colors.accent} />
          <Text style={[typography.label, { color: colors.muted, fontSize: 12 }]}>
            LOADING VIDEO...
          </Text>
        </View>
      )}

      {/* Selected video thumbnail, metadata, remove, Cancel & Send */}
      {video && (
        <View style={{ gap: spacing.sm }}>
          <View
            style={[
              styles.previewCard,
              {
                backgroundColor: colors.background,
                borderColor: colors.line,
                borderRadius: radius.bubble,
                padding: spacing.sm,
                gap: spacing.md,
              },
            ]}
          >
            <View
              style={[
                styles.thumbBox,
                {
                  borderRadius: 12,
                  backgroundColor: colors.accentSoft,
                },
              ]}
            >
              {video.thumbnail || video.thumbnailUri ? (
                <Image
                  source={video.thumbnail ?? { uri: video.thumbnailUri! }}
                  style={styles.thumbImage}
                  contentFit="cover"
                />
              ) : (
                <SymbolView
                  name={{ ios: 'video.fill', android: 'videocam', web: 'videocam' }}
                  size={28}
                  tintColor={colors.accentText}
                />
              )}

              <View style={styles.playBadge}>
                <SymbolView
                  name={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }}
                  size={14}
                  tintColor="#FFFFFF"
                />
              </View>

              <Pressable
                onPress={onRemove}
                disabled={isLoading}
                accessibilityRole="button"
                accessibilityLabel="Remove selected video"
                style={({ pressed }) => [
                  styles.removeCorner,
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

            <View style={styles.metaColumn}>
              <Text
                style={[typography.title, { fontSize: 15, color: colors.text }]}
                numberOfLines={1}
              >
                {video.fileName}
              </Text>
              <Text style={[typography.meta, { fontSize: 13, color: colors.muted }]}>
                {[
                  'Video',
                  durationLabel,
                  sizeLabel,
                  `${video.width}×${video.height}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              {isLoading && (
                <View style={styles.uploadingInline}>
                  <ActivityIndicator size="small" color={colors.accent} />
                  <Text style={[typography.meta, { fontSize: 12, color: colors.accentText }]}>
                    Preparing video...
                  </Text>
                </View>
              )}
            </View>
          </View>

          <View style={[styles.actionsRow, { gap: spacing.sm }]}>
            <Pressable
              onPress={onRemove}
              disabled={isLoading}
              accessibilityRole="button"
              accessibilityLabel="Cancel video attachment"
              style={({ pressed }) => [
                styles.actionButton,
                {
                  backgroundColor: colors.accentSoft,
                  borderRadius: radius.button,
                  opacity: pressed || isLoading ? 0.7 : 1,
                },
              ]}
            >
              <Text style={[typography.title, { fontSize: 14, color: colors.accentText }]}>
                Cancel
              </Text>
            </Pressable>

            <Pressable
              onPress={onSend}
              disabled={isLoading}
              accessibilityRole="button"
              accessibilityLabel="Send video"
              style={({ pressed }) => [
                styles.actionButton,
                {
                  backgroundColor: colors.accent,
                  borderRadius: radius.button,
                  opacity: pressed || isLoading ? 0.75 : 1,
                },
              ]}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color={colors.onAccent} />
              ) : (
                <>
                  <SymbolView
                    name={{ ios: 'paperplane.fill', android: 'send', web: 'send' }}
                    size={15}
                    tintColor={colors.onAccent}
                  />
                  <Text style={[typography.title, { fontSize: 14, color: colors.onAccent }]}>
                    Send Video
                  </Text>
                </>
              )}
            </Pressable>
          </View>
        </View>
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
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  previewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  thumbBox: {
    width: 84,
    height: 70,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  playBadge: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(18, 17, 29, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeCorner: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(18, 17, 29, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaColumn: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  uploadingInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionsRow: {
    flexDirection: 'row',
  },
  actionButton: {
    flex: 1,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
});
