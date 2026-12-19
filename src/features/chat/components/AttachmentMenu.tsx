import {
  CalendarClock,
  Image as ImageIcon,
  Smile,
  Sparkles,
  Sticker,
  Video,
  X,
} from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../../../theme/useTheme';
import { fonts as tf } from '@/theme/tokens';

export interface AttachmentMenuProps {
  onSelectEmoji: () => void;
  onSelectSticker: () => void;
  onSelectGif: () => void;
  onSelectPhoto: () => void;
  onSelectVideo: () => void;
  onSelectReminder?: () => void;
  onSelectAiHelper?: () => void;
  onClose: () => void;
  hasSelectedImages?: boolean;
  hasSelectedVideo?: boolean;
}

/**
 * Unified attachment & media hub opened from the composer's `+` button.
 * Houses Emoji, Sticker, GIF, Photo, Video, Reminder, and Texalo AI options
 * in a single tray so the composer bar stays uncluttered.
 */
export function AttachmentMenu({
  onSelectEmoji,
  onSelectSticker,
  onSelectGif,
  onSelectPhoto,
  onSelectVideo,
  onSelectReminder,
  onSelectAiHelper,
  onClose,
  hasSelectedImages = false,
  hasSelectedVideo = false,
}: AttachmentMenuProps) {
  const { colors, spacing, radius, typography } = useTheme();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
          paddingHorizontal: spacing.md,
          paddingTop: spacing.sm,
          paddingBottom: spacing.md,
          gap: spacing.sm,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <Text style={[typography.label, { color: colors.muted, fontSize: 12 }]}>
          ATTACH & EXPRESS
        </Text>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close attachment menu"
          hitSlop={8}
        >
          <X size={18} color={colors.muted} strokeWidth={2.2} />
        </Pressable>
      </View>

      <View style={[styles.grid, { gap: spacing.sm }]}>
        <Pressable
          onPress={onSelectEmoji}
          accessibilityRole="button"
          accessibilityLabel="Open emoji picker"
          style={({ pressed }) => [
            styles.tile,
            {
              backgroundColor: colors.background,
              borderColor: colors.line,
              borderRadius: radius.bubble,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <View style={[styles.iconCircle, { backgroundColor: colors.accentSoft }]}>
            <Smile size={22} color={colors.accentText} strokeWidth={2} />
          </View>
          <Text style={[styles.label, { color: colors.text }]}>Emoji</Text>
        </Pressable>

        <Pressable
          onPress={onSelectSticker}
          accessibilityRole="button"
          accessibilityLabel="Open sticker picker"
          style={({ pressed }) => [
            styles.tile,
            {
              backgroundColor: colors.background,
              borderColor: colors.line,
              borderRadius: radius.bubble,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <View style={[styles.iconCircle, { backgroundColor: colors.accentSoft }]}>
            <Sticker size={22} color={colors.accentText} strokeWidth={2} />
          </View>
          <Text style={[styles.label, { color: colors.text }]}>Sticker</Text>
        </Pressable>

        <Pressable
          onPress={onSelectGif}
          accessibilityRole="button"
          accessibilityLabel="Open GIF picker"
          style={({ pressed }) => [
            styles.tile,
            {
              backgroundColor: colors.background,
              borderColor: colors.line,
              borderRadius: radius.bubble,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <View style={[styles.iconCircle, { backgroundColor: colors.accentSoft }]}>
            <View style={[styles.gifTag, { borderColor: colors.accentText }]}>
              <Text style={[styles.gifTagText, { color: colors.accentText }]}>GIF</Text>
            </View>
          </View>
          <Text style={[styles.label, { color: colors.text }]}>GIF</Text>
        </Pressable>

        <Pressable
          onPress={onSelectPhoto}
          accessibilityRole="button"
          accessibilityLabel="Attach photo from gallery"
          style={({ pressed }) => [
            styles.tile,
            {
              backgroundColor: colors.background,
              borderColor: hasSelectedImages ? colors.accent : colors.line,
              borderRadius: radius.bubble,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <View style={[styles.iconCircle, { backgroundColor: colors.accentSoft }]}>
            <ImageIcon size={22} color={colors.accentText} strokeWidth={2} />
          </View>
          <Text style={[styles.label, { color: colors.text }]}>Photo</Text>
        </Pressable>

        <Pressable
          onPress={onSelectVideo}
          accessibilityRole="button"
          accessibilityLabel="Attach video from gallery"
          style={({ pressed }) => [
            styles.tile,
            {
              backgroundColor: colors.background,
              borderColor: hasSelectedVideo ? colors.accent : colors.line,
              borderRadius: radius.bubble,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <View style={[styles.iconCircle, { backgroundColor: colors.accentSoft }]}>
            <Video size={22} color={colors.accentText} strokeWidth={2} />
          </View>
          <Text style={[styles.label, { color: colors.text }]}>Video</Text>
        </Pressable>

        {onSelectReminder ? (
          <Pressable
            onPress={onSelectReminder}
            accessibilityRole="button"
            accessibilityLabel="Set book or event reminder"
            style={({ pressed }) => [
              styles.tile,
              {
                backgroundColor: colors.background,
                borderColor: colors.line,
                borderRadius: radius.bubble,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <View style={[styles.iconCircle, { backgroundColor: colors.accentSoft }]}>
              <CalendarClock size={21} color={colors.accentText} />
            </View>
            <Text style={[styles.label, { color: colors.text }]}>Reminder</Text>
          </Pressable>
        ) : null}

        {onSelectAiHelper ? (
          <Pressable
            onPress={onSelectAiHelper}
            accessibilityRole="button"
            accessibilityLabel="Open Texalo AI writing helper"
            style={({ pressed }) => [
              styles.tile,
              {
                backgroundColor: colors.background,
                borderColor: colors.line,
                borderRadius: radius.bubble,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <View style={[styles.iconCircle, { backgroundColor: colors.accentSoft }]}>
              <Sparkles size={21} color={colors.accentText} />
            </View>
            <Text style={[styles.label, { color: colors.text }]}>Texalo AI</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tile: {
    flexGrow: 1,
    flexBasis: '18%',
    minWidth: 62,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gifTag: {
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1.5,
  },
  gifTagText: {
    fontSize: 12,
    fontFamily: tf.bold,
    letterSpacing: 0.3,
  },
  label: {
    fontSize: 12,
    fontFamily: tf.semibold,
  },
});
