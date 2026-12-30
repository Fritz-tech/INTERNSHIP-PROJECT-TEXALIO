import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import {
  Heart,
  Pause,
  Play,
  Send,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react-native';
import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { ScalePressable } from '@/components/ScalePressable';
import { getChatClient, openDirectChannel } from '@/services/stream-chat';
import { getAvatarColors, getInitials } from '@/theme/avatarTints';
import { fonts as tf } from '@/theme/tokens';

import {
  MusicChip,
  safeStatusColor,
  STATUS_CHIP_ON_MEDIA,
  STATUS_SOFT_TEXT,
  StatusGround,
  statusTextSize,
} from './statusCanvas';
import {
  type UserStatusGroup,
  type UserStatusItem,
  deleteUserStatus,
  formatStatusAge,
  formatStatusExpiry,
} from './statusService';

const STILL_MS = 6_000;
const STILL_WITH_MUSIC_MS = 15_000;
const VIDEO_MAX_MS = 60_000;

function StatusVideoStage({
  uri,
  muted,
  paused,
  onReady,
  onError,
}: {
  uri: string;
  muted: boolean;
  paused: boolean;
  onReady: (durationMs: number) => void;
  onError: () => void;
}) {
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = false;
  });
  const callbacks = useRef({ onReady, onError });

  useEffect(() => {
    callbacks.current = { onReady, onError };
  }, [onError, onReady]);

  useEffect(() => {
    const report = (status: string) => {
      if (status === 'readyToPlay') {
        callbacks.current.onReady(Math.min(VIDEO_MAX_MS, Math.max(1, player.duration) * 1000));
      } else if (status === 'error') {
        callbacks.current.onError();
      }
    };
    report(player.status);
    const sub = player.addListener('statusChange', (event) => report(event.status));
    return () => sub.remove();
  }, [player]);

  useEffect(() => {
    // The native player object is configured by assignment.
    // eslint-disable-next-line react-hooks/immutability
    player.muted = muted;
    if (paused) player.pause();
    else player.play();
  }, [muted, paused, player]);

  return (
    <VideoView
      player={player}
      style={StyleSheet.absoluteFill}
      contentFit="contain"
      nativeControls={false}
    />
  );
}

function StatusSong({ uri, playing }: { uri: string; playing: boolean }) {
  const player = useAudioPlayer({ uri });

  useEffect(() => {
    void setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
    // eslint-disable-next-line react-hooks/immutability
    player.loop = true;
  }, [player]);

  useEffect(() => {
    if (playing) player.play();
    else player.pause();
  }, [playing, player]);

  return null;
}

function ProgressSegment({
  state,
  progress,
}: {
  state: 'done' | 'current' | 'next';
  progress: SharedValue<number>;
}) {
  const fill = useAnimatedStyle(() => ({
    width: `${(state === 'done' ? 1 : state === 'current' ? progress.get() : 0) * 100}%`,
  }));
  return (
    <View style={styles.progressTrack}>
      <Animated.View style={[styles.progressFill, fill]} />
    </View>
  );
}

function describeStatus(item: UserStatusItem): string {
  if (item.textContent) {
    const text = item.textContent.replace(/\s+/g, ' ').trim();
    return `"${text.length > 60 ? `${text.slice(0, 57)}...` : text}"`;
  }
  return item.mediaType === 'video' ? 'your video' : 'your photo';
}

function StatusViewerBody({
  group,
  onClose,
  onFinished,
  onDeleted,
  onSeen,
}: {
  group: UserStatusGroup;
  onClose: () => void;
  onFinished: () => void;
  onDeleted: (statusId: string) => void;
  onSeen: (statusId: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

  // The server lists newest first; a story reads oldest to newest.
  const items = useMemo(() => [...group.items].reverse(), [group.items]);
  const [rawIndex, setIndex] = useState(0);
  const index = Math.min(rawIndex, Math.max(0, items.length - 1));
  const current = items[index];
  const currentId = current?.id;

  const [restarts, setRestarts] = useState(0);
  const [muted, setMuted] = useState(false);
  const [pausedByUser, setPausedByUser] = useState(false);
  const [holding, setHolding] = useState(false);
  const [replyFocused, setReplyFocused] = useState(false);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  // Which photo or video has loaded (or failed), and how long it plays.
  const [media, setMedia] = useState<{ id: string; ms: number; failed?: boolean } | null>(null);

  const replyRef = useRef<ComponentRef<typeof TextInput>>(null);
  const progress = useSharedValue(0);
  const isMedia = current?.mediaType !== 'text';
  const mediaState = media && media.id === currentId ? media : null;
  const stillMs = current?.musicUrl ? STILL_WITH_MUSIC_MS : STILL_MS;
  const durationMs = isMedia ? (mediaState?.ms ?? 0) : stillMs;
  const paused = pausedByUser || holding || replyFocused || sending || deleting;
  const running = !paused && durationMs > 0;

  const goNext = () => {
    if (index < items.length - 1) {
      progress.set(0);
      setIndex(index + 1);
    } else {
      onFinished();
    }
  };

  const goPrevious = () => {
    progress.set(0);
    if (index > 0) setIndex(index - 1);
    else setRestarts((count) => count + 1);
  };

  const goNextRef = useRef(goNext);
  useEffect(() => {
    goNextRef.current = goNext;
  });

  useEffect(() => {
    if (currentId) onSeen(currentId);
  }, [currentId, onSeen]);

  const playKey = `${currentId}:${restarts}`;
  const playingKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!running) return;
    // Resume where a pause left off, but always start a new status from zero.
    const from = playingKeyRef.current === playKey ? progress.get() : 0;
    playingKeyRef.current = playKey;
    const advance = () => goNextRef.current();
    progress.set(from);
    progress.set(
      withTiming(
        1,
        { duration: Math.max(1, durationMs * (1 - from)), easing: Easing.linear },
        (finished) => {
          'worklet';
          if (finished) scheduleOnRN(advance);
        }
      )
    );
    return () => cancelAnimation(progress);
  }, [durationMs, playKey, progress, running]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2200);
    return () => clearTimeout(timer);
  }, [notice]);

  if (!current) return null;

  const firstName = group.userName.split(' ')[0];
  const tint = getAvatarColors(group.userName || group.userId, false);
  const ground = isMedia ? '#111116' : safeStatusColor(current.bgColor);
  const hasSound = Boolean(current.musicUrl) || current.mediaType === 'video';
  const text = current.textContent?.trim() ?? '';

  const sendToOwner = async (body: string): Promise<boolean> => {
    if (sending) return false;
    setSending(true);
    try {
      const { channelId } = await openDirectChannel(group.userId);
      const client = getChatClient();
      if (!client) throw new Error('Chat is not connected');
      await client.channel('messaging', channelId).sendMessage({
        message: { text: `Reply to ${describeStatus(current)}\n${body}` },
      });
      return true;
    } catch {
      setNotice('Not sent. Check your connection.');
      return false;
    } finally {
      setSending(false);
    }
  };

  const handleReply = async () => {
    const body = reply.trim();
    if (!body) {
      replyRef.current?.focus();
      return;
    }
    if (await sendToOwner(body)) {
      setReply('');
      Keyboard.dismiss();
      setNotice('Reply sent');
    }
  };

  const handleHeart = async () => {
    if (liked[current.id]) return;
    if (await sendToOwner('❤️')) {
      setLiked((prev) => ({ ...prev, [current.id]: true }));
    }
  };

  const confirmDelete = () => {
    setPausedByUser(true);
    Alert.alert('Delete this status?', 'It will disappear for everyone.', [
      { text: 'Cancel', style: 'cancel', onPress: () => setPausedByUser(false) },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          setDeleting(true);
          deleteUserStatus(current.id)
            .then(() => {
              onDeleted(current.id);
              if (items.length <= 1) onClose();
            })
            .catch(() => setNotice('Could not delete. Try again.'))
            .finally(() => {
              setDeleting(false);
              setPausedByUser(false);
            });
        },
      },
    ]);
  };

  return (
    <View style={[styles.screen, { backgroundColor: ground }]}>
      <StatusBar barStyle="light-content" />
      {current.musicUrl ? (
        <StatusSong key={`song-${current.id}`} uri={current.musicUrl} playing={running && !muted} />
      ) : null}

      {!isMedia ? (
        <StatusGround color={ground} />
      ) : current.mediaUrl && !mediaState?.failed ? (
        current.mediaType === 'video' ? (
          <StatusVideoStage
            key={current.id}
            uri={current.mediaUrl}
            muted={muted || Boolean(current.musicUrl)}
            paused={paused}
            onReady={(ms) => setMedia({ id: current.id, ms })}
            onError={() => setMedia({ id: current.id, ms: STILL_MS, failed: true })}
          />
        ) : (
          <View key={current.id} style={StyleSheet.absoluteFill}>
            <Image
              source={{ uri: current.mediaUrl }}
              style={[StyleSheet.absoluteFill, styles.backdrop]}
              contentFit="cover"
              cachePolicy="memory-disk"
              blurRadius={40}
            />
            <Image
              source={{ uri: current.mediaUrl }}
              style={StyleSheet.absoluteFill}
              contentFit="contain"
              cachePolicy="memory-disk"
              transition={150}
              onLoad={() => setMedia({ id: current.id, ms: stillMs })}
              onError={() => setMedia({ id: current.id, ms: STILL_MS, failed: true })}
            />
          </View>
        )
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.center]}>
          <Text style={styles.failedText}>This {current.mediaType} could not be loaded</Text>
        </View>
      )}
      {isMedia && !mediaState ? (
        <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
          <ActivityIndicator size="large" color="#FFFFFF" />
        </View>
      ) : null}

      {/* Tap the sides to move, hold anywhere to pause. */}
      <View style={[StyleSheet.absoluteFill, styles.tapZones]}>
        <Pressable
          style={styles.tapPrevious}
          onPress={goPrevious}
          onLongPress={() => setHolding(true)}
          onPressOut={() => setHolding(false)}
          delayLongPress={180}
          accessibilityRole="button"
          accessibilityLabel="Previous status"
        />
        <Pressable
          style={styles.tapNext}
          onPress={goNext}
          onLongPress={() => setHolding(true)}
          onPressOut={() => setHolding(false)}
          delayLongPress={180}
          accessibilityRole="button"
          accessibilityLabel="Next status"
        />
      </View>

      <View style={[styles.top, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
        <View style={styles.progressRow}>
          {items.map((item, i) => (
            <ProgressSegment
              key={item.id}
              state={i < index ? 'done' : i === index ? 'current' : 'next'}
              progress={progress}
            />
          ))}
        </View>

        <View style={styles.header} pointerEvents="box-none">
          <View style={[styles.avatar, { backgroundColor: tint.bg }]}>
            {group.userImage ? (
              <Image source={{ uri: group.userImage }} style={styles.avatarImage} contentFit="cover" />
            ) : (
              <Text style={[styles.avatarText, { color: tint.fg }]}>
                {getInitials(group.userName || 'T')}
              </Text>
            )}
          </View>
          <View style={styles.headerText}>
            <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={[styles.name, isMedia && styles.overMedia]}>
              {group.isMine ? 'My status' : group.userName}
            </Text>
            <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={[styles.when, isMedia && styles.overMedia]}>
              {formatStatusAge(current.createdAt)} · {formatStatusExpiry(current.expiresAt)}
            </Text>
          </View>
          {hasSound ? (
            <ScalePressable
              onPress={() => setMuted((value) => !value)}
              style={styles.iconBtn}
              hitSlop={0}
              accessibilityRole="button"
              accessibilityLabel={muted ? 'Turn sound on' : 'Mute'}
            >
              {muted ? (
                <VolumeX size={20} color="#FFFFFF" strokeWidth={2} />
              ) : (
                <Volume2 size={20} color="#FFFFFF" strokeWidth={2} />
              )}
            </ScalePressable>
          ) : null}
          <ScalePressable
            onPress={() => setPausedByUser((value) => !value)}
            style={styles.iconBtn}
            hitSlop={0}
            accessibilityRole="button"
            accessibilityLabel={pausedByUser ? 'Play' : 'Pause'}
          >
            {pausedByUser ? (
              <Play size={20} color="#FFFFFF" strokeWidth={2} />
            ) : (
              <Pause size={20} color="#FFFFFF" strokeWidth={2} />
            )}
          </ScalePressable>
          <ScalePressable
            onPress={onClose}
            style={styles.iconBtn}
            hitSlop={0}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <X size={22} color="#FFFFFF" strokeWidth={2} />
          </ScalePressable>
        </View>
      </View>

      {!isMedia ? (
        <View
          style={[styles.textBlock, { top: height * (text.length <= 60 ? 0.308 : 0.2) }]}
          pointerEvents="none"
        >
          <Text maxFontSizeMultiplier={1.15} style={[styles.statusText, statusTextSize(text.length)]}>
            {text}
          </Text>
          {current.musicTitle ? (
            <MusicChip
              title={current.musicTitle}
              artist={current.musicArtist}
              playing={running && !muted}
            />
          ) : null}
        </View>
      ) : null}

      <KeyboardAvoidingView
        behavior="padding"
        style={[StyleSheet.absoluteFill, styles.bottomWrap]}
        pointerEvents="box-none"
      >
        <View
          style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 12) + 12 }]}
          pointerEvents="box-none"
        >
          {isMedia && (text || current.musicTitle) ? (
            <View style={styles.mediaMeta} pointerEvents="none">
              {current.musicTitle ? (
                <MusicChip
                  title={current.musicTitle}
                  artist={current.musicArtist}
                  playing={running && !muted}
                  onMedia
                />
              ) : null}
              {text ? <Text style={styles.caption}>{text}</Text> : null}
            </View>
          ) : null}

          {notice ? (
            <Text accessibilityLiveRegion="polite" style={styles.notice}>
              {notice}
            </Text>
          ) : null}

          {group.isMine ? (
            <ScalePressable
              disabled={deleting}
              onPress={confirmDelete}
              style={styles.deleteBtn}
              accessibilityRole="button"
              accessibilityLabel="Delete this status"
            >
              {deleting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Trash2 size={20} color="#FFFFFF" strokeWidth={2} />
              )}
              <Text style={styles.deleteText}>Delete status</Text>
            </ScalePressable>
          ) : (
            <View style={styles.replyRow}>
              <TextInput
                ref={replyRef}
                value={reply}
                onChangeText={setReply}
                onFocus={() => setReplyFocused(true)}
                onBlur={() => setReplyFocused(false)}
                onSubmitEditing={() => {
                  void handleReply();
                }}
                returnKeyType="send"
                placeholder={`Reply to ${firstName}`}
                placeholderTextColor="rgba(255,255,255,0.84)"
                selectionColor="#D7F25A"
                maxLength={1000}
                accessibilityLabel={`Reply to ${firstName}`}
                style={[styles.replyInput, isMedia && styles.replyInputOnMedia]}
              />
              <ScalePressable
                onPress={() => {
                  void handleHeart();
                }}
                disabled={sending}
                style={styles.heartBtn}
                accessibilityRole="button"
                accessibilityLabel={liked[current.id] ? 'Heart sent' : 'React with a heart'}
              >
                <Heart
                  size={22}
                  color="#FFFFFF"
                  fill={liked[current.id] ? '#FFFFFF' : 'transparent'}
                  strokeWidth={2}
                />
              </ScalePressable>
              <ScalePressable
                onPress={() => {
                  void handleReply();
                }}
                disabled={sending}
                style={styles.sendBtn}
                accessibilityRole="button"
                accessibilityLabel="Send reply"
              >
                {sending ? (
                  <ActivityIndicator size="small" color={ground} />
                ) : (
                  <Send size={20} color={ground} strokeWidth={2} />
                )}
              </ScalePressable>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

export function StatusViewerModal({
  visible,
  group,
  onClose,
  onFinished,
  onDeleted,
  onSeen,
}: {
  visible: boolean;
  group: UserStatusGroup | null;
  onClose: () => void;
  /** Called after the last status plays; opens the next person when there is one. */
  onFinished: () => void;
  onDeleted: (statusId: string) => void;
  onSeen: (statusId: string) => void;
}) {
  if (!visible || !group) return null;

  return (
    <Modal
      visible
      animationType="fade"
      presentationStyle="fullScreen"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <StatusViewerBody
        key={group.userId}
        group={group}
        onClose={onClose}
        onFinished={onFinished}
        onDeleted={onDeleted}
        onSeen={onSeen}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden' },
  center: { alignItems: 'center', justifyContent: 'center' },
  failedText: { color: STATUS_SOFT_TEXT, fontSize: 15, fontFamily: tf.medium },
  // Dimmed so white text stays readable over a bright photo.
  backdrop: { opacity: 0.45 },
  tapZones: { flexDirection: 'row' },
  tapPrevious: { flex: 1 },
  tapNext: { flex: 2 },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingLeft: 14, gap: 13 },
  progressRow: { flexDirection: 'row', gap: 4, paddingRight: 14 },
  progressTrack: {
    flex: 1,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.4)',
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: '#FFFFFF' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 8 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: { width: 40, height: 40 },
  avatarText: { fontSize: 14, fontFamily: tf.semibold, includeFontPadding: false },
  headerText: { flex: 1, minWidth: 0 },
  name: { color: '#FFFFFF', fontSize: 15, lineHeight: 18, fontFamily: tf.semibold },
  when: { color: STATUS_SOFT_TEXT, fontSize: 12, lineHeight: 15, fontFamily: tf.regular },
  overMedia: {
    textShadowColor: 'rgba(0,0,0,0.65)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 5,
  },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -4 },
  textBlock: { position: 'absolute', left: 32, right: 32, gap: 22 },
  statusText: {
    color: '#FFFFFF',
    fontFamily: tf.display,
    letterSpacing: -0.8,
    includeFontPadding: false,
  },
  bottomWrap: { justifyContent: 'flex-end' },
  bottom: { paddingHorizontal: 12, gap: 14 },
  mediaMeta: { gap: 10, paddingHorizontal: 4 },
  caption: {
    alignSelf: 'flex-start',
    color: '#FFFFFF',
    backgroundColor: STATUS_CHIP_ON_MEDIA,
    borderRadius: 16,
    overflow: 'hidden',
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    lineHeight: 21,
    fontFamily: tf.regular,
  },
  notice: {
    alignSelf: 'center',
    color: '#FFFFFF',
    backgroundColor: '#111116',
    borderRadius: 16,
    overflow: 'hidden',
    paddingHorizontal: 16,
    paddingVertical: 9,
    fontSize: 13,
    fontFamily: tf.semibold,
  },
  replyRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  replyInput: {
    flex: 1,
    minWidth: 0,
    height: 52,
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.55)',
    paddingHorizontal: 18,
    paddingVertical: 0,
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: tf.regular,
  },
  replyInputOnMedia: { backgroundColor: STATUS_CHIP_ON_MEDIA },
  heartBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteBtn: {
    height: 52,
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.55)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  deleteText: { color: '#FFFFFF', fontSize: 15, fontFamily: tf.semibold },
});
