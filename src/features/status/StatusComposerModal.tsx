import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Camera, Clock, Images, Music2, Palette, Send, X } from 'lucide-react-native';
import { type ComponentRef, useRef, useState } from 'react';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  type TextStyle,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScalePressable } from '@/components/ScalePressable';
import { MusicPickerModal } from '@/features/music/MusicPickerModal';
import { type MusicTrack } from '@/features/music/musicService';
import { fonts as tf } from '@/theme/tokens';

import {
  MusicChip,
  STATUS_CHIP,
  STATUS_CHIP_ON_MEDIA,
  STATUS_COLORS,
  StatusGround,
  statusTextSize,
} from './statusCanvas';
import {
  type StatusDurationHours,
  type UserStatusItem,
  createUserStatus,
} from './statusService';

const DURATIONS: StatusDurationHours[] = [24, 48, 72];
/** Phones grow a multiline box by themselves; browsers need to be told. */
const WEB_INPUT =
  Platform.OS === 'web'
    ? ({ outlineStyle: 'none', fieldSizing: 'content' } as unknown as TextStyle)
    : null;
const MAX_FILE_BYTES = 95 * 1024 * 1024;

interface PickedMedia {
  kind: 'image' | 'video';
  uri: string;
  fileName: string;
  mimeType: string;
  width?: number;
  height?: number;
}

function toPickedMedia(asset: ImagePicker.ImagePickerAsset): PickedMedia {
  const kind = asset.type === 'video' ? 'video' : 'image';
  const extension = (asset.fileName || asset.uri).split('?')[0].split('.').pop()?.toLowerCase();
  const fallbackMime =
    kind === 'video'
      ? extension === 'mov'
        ? 'video/quicktime'
        : 'video/mp4'
      : extension === 'png'
        ? 'image/png'
        : 'image/jpeg';
  const mimeType = asset.mimeType?.startsWith(`${kind}/`)
    ? asset.mimeType.replace('image/jpg', 'image/jpeg')
    : fallbackMime;
  return {
    kind,
    uri: asset.uri,
    fileName: asset.fileName?.trim() || `status-${Date.now()}.${kind === 'video' ? 'mp4' : 'jpg'}`,
    mimeType,
    width: asset.width,
    height: asset.height,
  };
}

function VideoPreview({ uri, muted }: { uri: string; muted: boolean }) {
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = true;
    instance.muted = muted;
    instance.play();
  });
  return (
    <VideoView
      player={player}
      style={StyleSheet.absoluteFill}
      contentFit="contain"
      nativeControls={false}
    />
  );
}

function StatusComposer({
  onClose,
  onPublished,
}: {
  onClose: () => void;
  onPublished: (status: UserStatusItem) => void;
}) {
  const insets = useSafeAreaInsets();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [text, setText] = useState('');
  const [color, setColor] = useState<string>(STATUS_COLORS[0]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [duration, setDuration] = useState<StatusDurationHours>(24);
  const [media, setMedia] = useState<PickedMedia | null>(null);
  const [music, setMusic] = useState<MusicTrack | null>(null);
  const [musicOpen, setMusicOpen] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const posting = progress !== null;
  const canPost = !posting && Boolean(media || text.trim());
  const ground = media ? '#111116' : color;

  const requestClose = () => {
    if (posting) return;
    if (!text.trim() && !media) {
      onClose();
      return;
    }
    Alert.alert('Discard this status?', 'What you added will be lost.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: onClose },
    ]);
  };

  const pick = async (source: 'gallery' | 'camera') => {
    setError(null);
    Keyboard.dismiss();
    try {
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setError('Allow camera access in your phone settings to take a photo.');
          return;
        }
      }
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images', 'videos'],
        quality: 0.85,
        videoMaxDuration: 60,
        videoExportPreset: ImagePicker.VideoExportPreset.MediumQuality,
      };
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);
      const asset = result.canceled ? null : result.assets[0];
      if (!asset) return;
      if ((asset.fileSize ?? 0) > MAX_FILE_BYTES) {
        setError('That file is over 95 MB. Choose a shorter video.');
        return;
      }
      setPaletteOpen(false);
      setMedia(toPickedMedia(asset));
    } catch {
      setError('Could not open that file. Try another one.');
    }
  };

  const post = async () => {
    if (!canPost) return;
    Keyboard.dismiss();
    setError(null);
    setProgress(5);
    try {
      const created = await createUserStatus({
        mediaType: media?.kind ?? 'text',
        durationHours: duration,
        textContent: text.trim() || undefined,
        localFileUri: media?.uri,
        fileName: media?.fileName,
        mimeType: media?.mimeType,
        width: media?.width,
        height: media?.height,
        bgColor: color,
        musicTitle: music?.title ?? null,
        musicArtist: music?.artist ?? null,
        musicUrl: music?.audioUrl ?? null,
        onProgress: setProgress,
      });
      onPublished(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'Not posted. Try again.');
      setProgress(null);
    }
  };

  const nextDuration = () =>
    setDuration(DURATIONS[(DURATIONS.indexOf(duration) + 1) % DURATIONS.length]);

  const songChip = music ? (
    <Pressable
      onPress={() => setMusicOpen(true)}
      disabled={posting}
      accessibilityRole="button"
      accessibilityLabel={`Change song, ${music.title}`}
      style={styles.songWrap}
    >
      <MusicChip
        title={music.title}
        artist={music.artist}
        playing={false}
        onMedia={Boolean(media)}
        trailing={
          <Pressable
            onPress={() => setMusic(null)}
            hitSlop={14}
            accessibilityRole="button"
            accessibilityLabel="Remove song"
          >
            <X size={16} color="#FFFFFF" strokeWidth={2.2} />
          </Pressable>
        }
      />
    </Pressable>
  ) : null;

  return (
    <View style={[styles.screen, { backgroundColor: ground }]}>
      <StatusBar barStyle="light-content" />
      {media ? (
        media.kind === 'video' ? (
          <VideoPreview key={media.uri} uri={media.uri} muted={Boolean(music)} />
        ) : (
          <Image source={{ uri: media.uri }} style={StyleSheet.absoluteFill} contentFit="contain" />
        )
      ) : (
        <StatusGround color={color} />
      )}

      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <ScalePressable
            onPress={media && !posting ? () => setMedia(null) : requestClose}
            disabled={posting}
            style={styles.iconBtn}
            hitSlop={0}
            accessibilityRole="button"
            accessibilityLabel={media ? `Remove ${media.kind === 'video' ? 'video' : 'photo'}` : 'Close'}
          >
            <X size={22} color="#FFFFFF" strokeWidth={2} />
          </ScalePressable>
          <View style={styles.flex} />
          <ScalePressable
            onPress={nextDuration}
            disabled={posting}
            style={[styles.durationChip, media && styles.onMedia]}
            accessibilityRole="button"
            accessibilityLabel={`Visible for ${duration} hours. Tap to change`}
          >
            <Clock size={16} color="#FFFFFF" strokeWidth={2} />
            <Text maxFontSizeMultiplier={1.2} style={styles.durationText}>
              {duration} h
            </Text>
          </ScalePressable>
          {!media ? (
            <ScalePressable
              onPress={() => setPaletteOpen((open) => !open)}
              disabled={posting}
              style={styles.iconBtn}
              hitSlop={0}
              accessibilityRole="button"
              accessibilityLabel="Background color"
              accessibilityState={{ expanded: paletteOpen }}
            >
              <Palette size={22} color="#FFFFFF" strokeWidth={2} />
            </ScalePressable>
          ) : null}
          <ScalePressable
            onPress={() => {
              Keyboard.dismiss();
              setMusicOpen(true);
            }}
            disabled={posting}
            style={styles.iconBtn}
            hitSlop={0}
            accessibilityRole="button"
            accessibilityLabel={music ? 'Change song' : 'Add a song'}
          >
            <Music2 size={22} color="#FFFFFF" strokeWidth={2} />
          </ScalePressable>
        </View>

        {paletteOpen && !media ? (
          <View style={styles.palette}>
            {STATUS_COLORS.map((hex, i) => (
              <Pressable
                key={hex}
                onPress={() => setColor(hex)}
                accessibilityRole="button"
                accessibilityLabel={`Background ${i + 1}`}
                accessibilityState={{ selected: color === hex }}
                style={styles.swatchTarget}
              >
                <View
                  style={[
                    styles.swatch,
                    { backgroundColor: hex },
                    color === hex && styles.swatchSelected,
                  ]}
                />
              </Pressable>
            ))}
          </View>
        ) : null}

        {media ? (
          <View style={styles.flex} />
        ) : (
          <Pressable
            style={styles.canvas}
            onPress={() => inputRef.current?.focus()}
            accessible={false}
          >
            <TextInput
              ref={inputRef}
              value={text}
              onChangeText={setText}
              editable={!posting}
              autoFocus
              multiline
              scrollEnabled
              maxLength={280}
              placeholder="What's happening?"
              placeholderTextColor="rgba(255,255,255,0.7)"
              selectionColor="#D7F25A"
              maxFontSizeMultiplier={1.15}
              accessibilityLabel="Status text"
              style={[styles.textInput, statusTextSize(text.length), WEB_INPUT]}
            />
            {songChip}
          </Pressable>
        )}

        <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 12) + 12 }]}>
          {media ? songChip : null}
          {error ? (
            <Text accessibilityLiveRegion="polite" style={styles.error}>
              {error}
            </Text>
          ) : null}
          {posting ? (
            <View
              style={styles.progressTrack}
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: 100, now: progress }}
            >
              <View style={[styles.progressFill, { width: `${progress}%` }]} />
            </View>
          ) : null}

          <View style={styles.actions}>
            <ScalePressable
              onPress={() => {
                void pick('gallery');
              }}
              disabled={posting}
              style={[styles.roundBtn, media && styles.onMedia]}
              accessibilityRole="button"
              accessibilityLabel="Choose a photo or video"
            >
              <Images size={22} color="#FFFFFF" strokeWidth={2} />
            </ScalePressable>
            <ScalePressable
              onPress={() => {
                void pick('camera');
              }}
              disabled={posting}
              style={[styles.roundBtn, media && styles.onMedia]}
              accessibilityRole="button"
              accessibilityLabel="Open camera"
            >
              <Camera size={22} color="#FFFFFF" strokeWidth={2} />
            </ScalePressable>
            {media ? (
              <TextInput
                value={text}
                onChangeText={setText}
                editable={!posting}
                maxLength={200}
                placeholder="Add a caption"
                placeholderTextColor="rgba(255,255,255,0.84)"
                selectionColor="#D7F25A"
                accessibilityLabel="Caption"
                style={styles.captionInput}
              />
            ) : (
              <View style={styles.flex} />
            )}
            <ScalePressable
              onPress={() => {
                void post();
              }}
              disabled={!canPost}
              style={[styles.postBtn, !canPost && !posting && styles.postBtnIdle]}
              accessibilityRole="button"
              accessibilityLabel="Post status"
              accessibilityState={{ disabled: !canPost, busy: posting }}
            >
              {!media ? (
                <Text maxFontSizeMultiplier={1.2} style={[styles.postText, { color: ground }]}>
                  {posting ? 'Posting' : 'Post'}
                </Text>
              ) : null}
              <Send size={20} color={ground} strokeWidth={2} />
            </ScalePressable>
          </View>
        </View>
      </KeyboardAvoidingView>

      <MusicPickerModal
        visible={musicOpen}
        onClose={() => setMusicOpen(false)}
        selectedTrackUrl={music?.audioUrl ?? null}
        onSelectTrack={setMusic}
      />
    </View>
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
  if (!visible) return null;

  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <StatusComposer onClose={onClose} onPublished={onPublished} />
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden' },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8 },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  onMedia: { backgroundColor: STATUS_CHIP_ON_MEDIA },
  durationChip: {
    height: 36,
    borderRadius: 18,
    paddingHorizontal: 13,
    marginRight: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: STATUS_CHIP,
  },
  durationText: { color: '#FFFFFF', fontSize: 13, fontFamily: tf.semibold, includeFontPadding: false },
  palette: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 10, paddingTop: 4 },
  swatchTarget: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  swatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.55)',
  },
  swatchSelected: { width: 34, height: 34, borderRadius: 17, borderWidth: 3, borderColor: '#FFFFFF' },
  canvas: { flex: 1, justifyContent: 'center', paddingHorizontal: 32, gap: 22 },
  textInput: {
    flexShrink: 1,
    padding: 0,
    color: '#FFFFFF',
    fontFamily: tf.display,
    letterSpacing: -0.8,
    textAlignVertical: 'top',
    includeFontPadding: false,
  },
  songWrap: { alignSelf: 'flex-start', maxWidth: '100%' },
  bottom: { paddingHorizontal: 12, paddingTop: 12, gap: 14 },
  error: {
    color: '#FFFFFF',
    backgroundColor: '#111116',
    borderRadius: 16,
    overflow: 'hidden',
    paddingHorizontal: 16,
    paddingVertical: 11,
    fontSize: 14,
    lineHeight: 19,
    fontFamily: tf.medium,
  },
  progressTrack: {
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.4)',
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: '#FFFFFF' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  roundBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  captionInput: {
    flex: 1,
    minWidth: 0,
    height: 52,
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.55)',
    backgroundColor: STATUS_CHIP_ON_MEDIA,
    paddingHorizontal: 18,
    paddingVertical: 0,
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: tf.regular,
  },
  postBtn: {
    minWidth: 52,
    height: 52,
    borderRadius: 26,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    backgroundColor: '#FFFFFF',
  },
  postBtnIdle: { opacity: 0.55 },
  postText: { fontSize: 15, fontFamily: tf.semibold, includeFontPadding: false },
});
