import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useVideoPlayer, VideoView } from 'expo-video';
import {
  Camera,
  Clock,
  Image as ImageIcon,
  Music2,
  Type,
  Video as VideoIcon,
  X,
} from 'lucide-react-native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GlassSurface } from '@/components/GlassUI';
import { MusicPickerModal } from '@/features/music/MusicPickerModal';
import { type MusicTrack } from '@/features/music/musicService';
import { useTheme } from '@/theme/useTheme';

import {
  type StatusDurationHours,
  type StatusMediaType,
  type UserStatusItem,
  createUserStatus,
} from './statusService';

const BG_PALETTE = [
  '#6C5CE7',
  '#18181B',
  '#0F766E',
  '#BE185D',
  '#2563EB',
  '#9333EA',
];

const DURATIONS: StatusDurationHours[] = [24, 48, 72];

function ComposerVideoPreview({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = true;
    instance.muted = true;
    instance.play();
  });

  return (
    <VideoView
      player={player}
      style={styles.mediaPreviewImg}
      contentFit="cover"
      nativeControls
    />
  );
}

export function StatusComposerModal({
  visible,
  onClose,
  onPublished,
}: {
  visible: boolean;
  onClose: () => void;
  onPublished: (status: UserStatusItem) => void;
}) {
  const { colors } = useTheme();
  const [mediaType, setMediaType] = useState<StatusMediaType>('text');
  const [durationHours, setDurationHours] = useState<StatusDurationHours>(24);
  const [textContent, setTextContent] = useState('');
  const [bgColor, setBgColor] = useState(BG_PALETTE[0]);

  const [pickedFile, setPickedFile] = useState<{
    uri: string;
    fileName: string;
    mimeType: string;
    width?: number;
    height?: number;
    fileSize?: number;
  } | null>(null);

  const [selectedMusic, setSelectedMusic] = useState<MusicTrack | null>(null);
  const [musicPickerOpen, setMusicPickerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [uploadStage, setUploadStage] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);

  const resetForm = () => {
    setMediaType('text');
    setDurationHours(24);
    setTextContent('');
    setPickedFile(null);
    setSelectedMusic(null);
    setUploadPercent(0);
    setUploadStage('');
    setUploadError(null);
  };

  const handleClose = () => {
    if (submitting) return;
    onClose();
  };

  const handlePickMedia = async (
    kind: 'image' | 'video',
    source: 'gallery' | 'camera'
  ) => {
    try {
      const perm =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!perm.granted) {
        Alert.alert(
          'Permission required',
          `Allow ${source} access to upload a ${kind} status.`
        );
        return;
      }

      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: [kind === 'video' ? 'videos' : 'images'],
        allowsMultipleSelection: false,
        quality: 0.85,
        ...(kind === 'video'
          ? {
              videoMaxDuration: 60,
              videoExportPreset: ImagePicker.VideoExportPreset.MediumQuality,
              preferredAssetRepresentationMode:
                ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Current,
            }
          : {}),
      };

      const res =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);

      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      if (typeof asset.fileSize === 'number' && asset.fileSize > 95 * 1024 * 1024) {
        setUploadError('This file is over 95 MB. Choose a shorter clip or smaller photo.');
        return;
      }

      const uriExt = asset.uri.split('?')[0].split('.').pop()?.toLowerCase() || '';
      const rawName = asset.fileName?.trim() || '';
      const nameExt = rawName.split('.').pop()?.toLowerCase() || '';
      const resolvedExt =
        kind === 'video'
          ? ['mp4', 'mov', 'm4v', 'webm', '3gp'].includes(nameExt || uriExt)
            ? nameExt || uriExt
            : 'mp4'
          : ['png', 'jpg', 'jpeg', 'webp'].includes(nameExt || uriExt)
            ? nameExt || uriExt
            : 'jpg';
      const resolvedMime =
        kind === 'video'
          ? asset.mimeType && asset.mimeType.startsWith('video/')
            ? asset.mimeType
            : resolvedExt === 'mov'
              ? 'video/quicktime'
              : 'video/mp4'
          : asset.mimeType && asset.mimeType.startsWith('image/')
            ? asset.mimeType === 'image/jpg'
              ? 'image/jpeg'
              : asset.mimeType
            : resolvedExt === 'png'
              ? 'image/png'
              : 'image/jpeg';

      setUploadError(null);
      setMediaType(kind);
      setPickedFile({
        uri: asset.uri,
        fileName: rawName || `status-${Date.now()}.${resolvedExt}`,
        mimeType: resolvedMime,
        width: asset.width,
        height: asset.height,
        fileSize: asset.fileSize,
      });
    } catch (err) {
      setUploadError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not select media. Please try again.'
      );
    }
  };

  const handlePublish = async () => {
    if (submitting) return;
    if (mediaType === 'text' && !textContent.trim()) {
      setUploadError('Write a message for your text status.');
      return;
    }
    if ((mediaType === 'image' || mediaType === 'video') && !pickedFile) {
      setUploadError(`Choose a ${mediaType} from your gallery or camera.`);
      return;
    }

    setUploadError(null);
    setUploadPercent(mediaType === 'text' ? 50 : 5);
    setUploadStage(mediaType === 'text' ? 'Publishing status…' : 'Preparing upload…');
    setSubmitting(true);
    try {
      const created = await createUserStatus({
        mediaType,
        durationHours,
        textContent: textContent.trim() || undefined,
        localFileUri: pickedFile?.uri,
        fileName: pickedFile?.fileName,
        mimeType: pickedFile?.mimeType,
        width: pickedFile?.width,
        height: pickedFile?.height,
        bgColor,
        musicTitle: selectedMusic?.title ?? null,
        musicArtist: selectedMusic?.artist ?? null,
        musicUrl: selectedMusic?.audioUrl ?? null,
        onProgress: (percent, stage) => {
          setUploadPercent(percent);
          setUploadStage(stage);
        },
      });
      onPublished(created);
      resetForm();
      onClose();
    } catch (err) {
      setUploadError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not publish status. Check your connection and retry.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <SafeAreaView
        style={[styles.safe, { backgroundColor: colors.background }]}
        edges={['top', 'bottom']}
      >
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>Add Status</Text>
          <Pressable
            onPress={handleClose}
            accessibilityRole="button"
            accessibilityLabel="Close status composer"
            style={[styles.closeBtn, { backgroundColor: colors.surfaceStrong }]}
          >
            <X size={20} color={colors.text} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* TYPE SELECTOR */}
          <View
            style={[
              styles.segment,
              { backgroundColor: colors.surface, borderColor: colors.line },
            ]}
          >
            {[
              { key: 'text' as const, label: 'Text', Icon: Type },
              { key: 'image' as const, label: 'Image', Icon: ImageIcon },
              { key: 'video' as const, label: 'Video', Icon: VideoIcon },
            ].map(({ key, label, Icon }) => {
              const active = mediaType === key;
              return (
                <Pressable
                  key={key}
                  onPress={() => {
                    setMediaType(key);
                    if (key === 'text') setPickedFile(null);
                  }}
                  style={[
                    styles.segItem,
                    active && { backgroundColor: colors.accent },
                  ]}
                >
                  <Icon
                    size={15}
                    color={active ? colors.onAccent : colors.muted}
                  />
                  <Text
                    style={[
                      styles.segText,
                      { color: active ? colors.onAccent : colors.muted },
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* PREVIEW / COMPOSER CANVAS */}
          {mediaType === 'text' ? (
            <View style={[styles.textCanvas, { backgroundColor: bgColor }]}>
              <TextInput
                value={textContent}
                onChangeText={setTextContent}
                placeholder="Share a status update..."
                placeholderTextColor="rgba(255,255,255,0.68)"
                multiline
                maxLength={280}
                style={styles.textCanvasInput}
                textAlign="center"
              />
              <View style={styles.paletteRow}>
                {BG_PALETTE.map((hex) => (
                  <Pressable
                    key={hex}
                    onPress={() => setBgColor(hex)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={`Select background color ${hex}`}
                    style={[
                      styles.swatch,
                      { backgroundColor: hex },
                      bgColor === hex && styles.swatchActive,
                    ]}
                  />
                ))}
              </View>
            </View>
          ) : (
            <GlassSurface style={styles.mediaCard} borderRadius={22}>
              {pickedFile ? (
                <View style={styles.mediaPreviewWrap}>
                  {mediaType === 'image' ? (
                    <Image
                      source={{ uri: pickedFile.uri }}
                      style={styles.mediaPreviewImg}
                      contentFit="cover"
                    />
                  ) : (
                    <ComposerVideoPreview uri={pickedFile.uri} />
                  )}
                  {!submitting ? (
                    <Pressable
                      onPress={() => setPickedFile(null)}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel="Remove selected media"
                      style={styles.removeMediaBadge}
                    >
                      <X size={16} color="#FFFFFF" />
                    </Pressable>
                  ) : null}
                </View>
              ) : (
                <Text style={[styles.mediaPrompt, { color: colors.muted }]}>
                  Choose a {mediaType} from gallery or camera
                </Text>
              )}

              <View style={styles.mediaBtns}>
                <Pressable
                  onPress={() => {
                    void handlePickMedia(mediaType, 'gallery');
                  }}
                  style={[styles.pickBtn, { backgroundColor: colors.accentSoft }]}
                >
                  <ImageIcon size={16} color={colors.accentText} />
                  <Text style={[styles.pickBtnText, { color: colors.accentText }]}>
                    Gallery
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    void handlePickMedia(mediaType, 'camera');
                  }}
                  style={[styles.pickBtn, { backgroundColor: colors.accentSoft }]}
                >
                  <Camera size={16} color={colors.accentText} />
                  <Text style={[styles.pickBtnText, { color: colors.accentText }]}>
                    Camera
                  </Text>
                </Pressable>
              </View>

              <TextInput
                value={textContent}
                onChangeText={setTextContent}
                placeholder="Add caption (optional)"
                placeholderTextColor={colors.muted}
                maxLength={200}
                style={[
                  styles.captionInput,
                  {
                    color: colors.text,
                    backgroundColor: colors.background,
                    borderColor: colors.line,
                  },
                ]}
              />
            </GlassSurface>
          )}

          {/* DURATION PICKER (24h / 48h / 72h) */}
          <GlassSurface style={styles.optionCard} borderRadius={20}>
            <View style={styles.optionHeader}>
              <Clock size={17} color={colors.accentText} />
              <Text style={[styles.optionTitle, { color: colors.text }]}>
                Stay live for
              </Text>
            </View>

            <View style={styles.durationRow}>
              {DURATIONS.map((hrs) => {
                const selected = durationHours === hrs;
                return (
                  <Pressable
                    key={hrs}
                    onPress={() => setDurationHours(hrs)}
                    style={[
                      styles.durationPill,
                      {
                        backgroundColor: selected
                          ? colors.accent
                          : colors.background,
                        borderColor: selected ? colors.accent : colors.line,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.durationText,
                        { color: selected ? colors.onAccent : colors.text },
                      ]}
                    >
                      {hrs} hrs
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </GlassSurface>

          {/* MUSIC ATTACHMENT */}
          <GlassSurface style={styles.optionCard} borderRadius={20}>
            <View style={styles.musicRowHeader}>
              <View style={styles.optionHeader}>
                <Music2 size={17} color={colors.accentText} />
                <Text style={[styles.optionTitle, { color: colors.text }]}>
                  Background music
                </Text>
              </View>

              {selectedMusic ? (
                <Pressable onPress={() => setSelectedMusic(null)}>
                  <Text style={[styles.clearText, { color: colors.danger }]}>
                    Remove
                  </Text>
                </Pressable>
              ) : null}
            </View>

            <Pressable
              onPress={() => setMusicPickerOpen(true)}
              style={[
                styles.musicPickBox,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.line,
                },
              ]}
            >
              <Text
                style={[
                  styles.musicPickText,
                  { color: selectedMusic ? colors.text : colors.muted },
                ]}
                numberOfLines={1}
              >
                {selectedMusic
                  ? `${selectedMusic.title} · ${selectedMusic.artist}`
                  : 'Add from your library or search free online music'}
              </Text>
            </Pressable>
          </GlassSurface>

          {uploadError ? (
            <View
              style={[
                styles.errorBanner,
                {
                  borderColor: colors.danger,
                  backgroundColor: colors.surface,
                },
              ]}
            >
              <Text style={[styles.errorBannerText, { color: colors.danger }]}>
                {uploadError}
              </Text>
              <Pressable onPress={() => setUploadError(null)} hitSlop={8}>
                <X size={16} color={colors.danger} />
              </Pressable>
            </View>
          ) : null}

          {submitting ? (
            <GlassSurface style={styles.progressCard} borderRadius={16}>
              <View style={styles.progressHeader}>
                <ActivityIndicator size="small" color={colors.accentText} />
                <Text style={[styles.progressLabel, { color: colors.text }]}>
                  {uploadStage || 'Uploading status…'}
                </Text>
              </View>
              <View style={[styles.progressTrack, { backgroundColor: colors.line }]}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      backgroundColor: colors.accent,
                      width: `${Math.min(100, Math.max(8, uploadPercent))}%`,
                    },
                  ]}
                />
              </View>
            </GlassSurface>
          ) : null}

          <Pressable
            disabled={submitting}
            onPress={() => {
              void handlePublish();
            }}
            style={[
              styles.publishBtn,
              { backgroundColor: colors.accent },
              submitting && { opacity: 0.7 },
            ]}
          >
            <Text style={[styles.publishText, { color: colors.onAccent }]}>
              {submitting
                ? uploadStage || `Uploading ${uploadPercent}%…`
                : `Post ${durationHours}h Status`}
            </Text>
          </Pressable>
        </ScrollView>

        <MusicPickerModal
          visible={musicPickerOpen}
          onClose={() => setMusicPickerOpen(false)}
          selectedTrackUrl={selectedMusic?.audioUrl ?? null}
          onSelectTrack={(track) => setSelectedMusic(track)}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  title: { fontSize: 22, fontWeight: '800' },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { paddingHorizontal: 18, paddingBottom: 32, gap: 14 },
  segment: {
    flexDirection: 'row',
    borderRadius: 16,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
  },
  segText: { fontSize: 13.5, fontWeight: '700' },
  textCanvas: {
    borderRadius: 24,
    minHeight: 220,
    padding: 20,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  textCanvasInput: {
    width: '100%',
    flex: 1,
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '700',
    lineHeight: 30,
  },
  paletteRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  swatch: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  swatchActive: {
    borderColor: '#FFFFFF',
    transform: [{ scale: 1.14 }],
  },
  mediaCard: { padding: 16, gap: 12 },
  mediaPreviewWrap: {
    height: 190,
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
  },
  removeMediaBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(15, 14, 24, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mediaPreviewImg: { width: '100%', height: '100%' },
  videoReadyBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    gap: 6,
  },
  videoReadyName: { fontSize: 15, fontWeight: '700' },
  videoReadySub: { fontSize: 12.5 },
  mediaPrompt: { textAlign: 'center', fontSize: 14, paddingVertical: 18 },
  mediaBtns: { flexDirection: 'row', gap: 10 },
  pickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderRadius: 14,
    paddingVertical: 11,
  },
  pickBtnText: { fontSize: 14, fontWeight: '700' },
  captionInput: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  optionCard: { padding: 15, gap: 12 },
  optionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  optionTitle: { fontSize: 15, fontWeight: '700' },
  durationRow: { flexDirection: 'row', gap: 8 },
  durationPill: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 10,
    alignItems: 'center',
  },
  durationText: { fontSize: 14, fontWeight: '700' },
  musicRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  clearText: { fontSize: 13, fontWeight: '700' },
  musicPickBox: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  musicPickText: { fontSize: 14, fontWeight: '500' },
  publishBtn: {
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 4,
  },
  publishText: { fontSize: 16, fontWeight: '700' },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
  },
  progressCard: {
    padding: 14,
    gap: 10,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  progressLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
});
