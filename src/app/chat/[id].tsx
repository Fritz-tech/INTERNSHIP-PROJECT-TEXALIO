import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  BookOpen,
  CalendarClock,
  ChevronLeft,
  Mic,
  Phone,
  Plus,
  Send,
  Users,
  Video,
  X,
} from 'lucide-react-native';
import {
  type ComponentRef,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ElegantBackdrop } from '@/components/GlassUI';
import {
  ConnectionErrorState,
  MessagesSkeletonList,
} from '@/components/LoadingStates';
import { ScalePressable } from '@/components/ScalePressable';
import { useCallCoordinator } from '../../features/calls/CallContext';
import { TexaloComposerModal } from '../../features/ai/TexaloComposerModal';
import { AttachmentMenu } from '../../features/chat/components/AttachmentMenu';
import { ReminderBubbleCard } from '../../features/chat/components/ReminderBubbleCard';
import { ReminderModal } from '../../features/chat/components/ReminderModal';
import {
  type ChatReminder,
  type ReminderType,
  fetchChannelReminders,
  formatReminderWhen,
  toggleReminderCompleted,
} from '../../features/chat/remindersService';
import {
  AudioPreview,
  AudioRecorderBar,
  useChatAudioRecorder,
} from '../../features/chat/components/AudioRecording';
import { EmojiPicker } from '../../features/chat/components/EmojiPicker';
import {
  type GifItem,
  GifPicker,
} from '../../features/chat/components/GifPicker';
import {
  ImagePreview,
  useImageAttachments,
} from '../../features/chat/components/ImageAttachment';
import { ReadReceiptTicks } from '../../features/chat/components/ReadReceiptTicks';
import {
  type StickerItem,
  StickerPicker,
} from '../../features/chat/components/StickerPicker';
import {
  VideoMessage,
  VideoPreview,
  useVideoAttachments,
} from '../../features/chat/components/VideoAttachment';
import { CircularVideoNoteBubble } from '../../features/chat/components/VideoNote/CircularVideoNoteBubble';
import {
  type RecordedVideoNote,
  VideoNoteRecorderModal,
} from '../../features/chat/components/VideoNote/VideoNoteRecorderModal';
import {
  VoiceMessagePlayer,
  fromChatAudioAttachment,
} from '../../features/chat/components/VoiceMessagePlayer';
import {
  type RealChatMessage,
  useChannelMessages,
} from '../../features/chat/useChannelMessages';
import { useChannelPeerPresence } from '../../features/chat/useChannelPeerPresence';
import { getAvatarColors } from '../../theme/avatarTints';
import { useTheme } from '../../theme/useTheme';
import { fonts as tf } from '@/theme/tokens';

function removeLastGrapheme(text: string): string {
  if (!text) return '';

  const SegmenterCtor = (
    Intl as {
      Segmenter?: new (
        locales?: string | string[],
        options?: { granularity: 'grapheme' | 'word' | 'sentence' }
      ) => {
        segment(input: string): Iterable<{ segment: string }>;
      };
    }
  ).Segmenter;

  if (typeof SegmenterCtor === 'function') {
    const segmenter = new SegmenterCtor(undefined, { granularity: 'grapheme' });
    const graphemes = Array.from(segmenter.segment(text), (part) => part.segment);
    graphemes.pop();
    return graphemes.join('');
  }

  const codePoints = Array.from(text);
  while (codePoints.length > 0) {
    const last = codePoints.pop()!;
    const code = last.codePointAt(0) ?? 0;
    const isModifier =
      code === 0xfe0f ||
      code === 0xfe0e ||
      (code >= 0x1f3fb && code <= 0x1f3ff);
    if (codePoints[codePoints.length - 1] === '\u200d') {
      codePoints.pop();
      continue;
    }
    if (!isModifier) {
      break;
    }
  }
  return codePoints.join('');
}

function MessageBubble({
  message,
  showSenderName,
}: {
  message: RealChatMessage;
  showSenderName: boolean;
}) {
  const { colors, glass, isBlackElegant } = useTheme();
  const isOutgoing = message.type === 'outgoing';
  const senderLabel =
    showSenderName && !isOutgoing ? message.senderName : undefined;

  const audioAttachments = message.attachments.filter(
    (att) => att.type === 'audio' && Boolean(att.asset_url)
  );
  const imageAttachments = message.attachments.filter(
    (att) =>
      att.type === 'image' &&
      Boolean(att.image_url || att.thumb_url || att.asset_url)
  );
  const videoAttachments = message.attachments.filter(
    (att) => att.type === 'video' && Boolean(att.asset_url)
  );
  const reminderAttachment = message.attachments.find(
    (att) =>
      att.type === 'reminder' ||
      Boolean((att.custom as Record<string, unknown> | undefined)?.reminder)
  );

  if (reminderAttachment) {
    const rawReminder = (
      reminderAttachment.custom as
        | {
            reminder?: {
              reminderType?: ReminderType;
              title?: string;
              notes?: string | null;
              remindAt?: string;
            };
          }
        | undefined
    )?.reminder;

    return (
      <ReminderBubbleCard
        reminder={{
          reminderType: rawReminder?.reminderType === 'book' ? 'book' : 'event',
          title: rawReminder?.title || reminderAttachment.title || message.text,
          notes: rawReminder?.notes ?? null,
          remindAt: rawReminder?.remindAt || new Date().toISOString(),
        }}
        isOutgoing={isOutgoing}
        time={message.time}
        status={isOutgoing ? message.status : undefined}
        senderName={senderLabel}
      />
    );
  }

  if (audioAttachments.length > 0) {
    const firstAudio = audioAttachments[0];
    const customAudio = firstAudio.custom as
      | Record<string, unknown>
      | undefined;
    const durationMs =
      typeof customAudio?.duration_ms === 'number'
        ? customAudio.duration_ms
        : 1000;
    const mimeType =
      typeof customAudio?.mime_type === 'string'
        ? customAudio.mime_type
        : 'audio/m4a';

    return (
      <View style={{ gap: 4 }}>
        {senderLabel ? (
          <Text style={[styles.groupSenderLabel, { color: colors.accentText }]}>
            {senderLabel}
          </Text>
        ) : null}
        <VoiceMessagePlayer
          attachment={fromChatAudioAttachment({
            id: `${message.id}-aud-0`,
            uri: firstAudio.asset_url ?? '',
            remoteUrl: firstAudio.asset_url ?? undefined,
            fileName: firstAudio.title || 'voice.m4a',
            mimeType,
            durationMs,
          })}
          isOutgoing={isOutgoing}
          time={message.time}
          status={isOutgoing ? message.status : undefined}
        />
      </View>
    );
  }

  if (videoAttachments.length > 0 && imageAttachments.length === 0) {
    const firstVideo = videoAttachments[0];
    const customVideo = firstVideo.custom as
      | Record<string, unknown>
      | undefined;
    const isVideoNote = customVideo?.video_note === true;
    const durationMs =
      typeof customVideo?.duration_ms === 'number'
        ? customVideo.duration_ms
        : undefined;

    if (isVideoNote && firstVideo.asset_url) {
      return (
        <CircularVideoNoteBubble
          uri={firstVideo.asset_url}
          durationMs={durationMs}
          isOutgoing={isOutgoing}
          time={message.time}
          status={isOutgoing ? message.status : undefined}
          senderName={senderLabel}
        />
      );
    }

    return (
      <View style={{ gap: 4 }}>
        {senderLabel ? (
          <Text style={[styles.groupSenderLabel, { color: colors.accentText }]}>
            {senderLabel}
          </Text>
        ) : null}
        <VideoMessage
          video={{
            id: `${message.id}-vid-0`,
            uri: firstVideo.asset_url ?? '',
            remoteUrl: firstVideo.asset_url ?? undefined,
            fileName: firstVideo.title || 'video.mp4',
            mimeType:
              typeof customVideo?.mime_type === 'string'
                ? customVideo.mime_type
                : 'video/mp4',
            durationMs,
            width: firstVideo.original_width ?? 1280,
            height: firstVideo.original_height ?? 720,
          }}
          isOutgoing={isOutgoing}
          caption={message.text}
          time={message.time}
          status={isOutgoing ? message.status : undefined}
        />
      </View>
    );
  }

  if (imageAttachments.length > 0) {
    return (
      <View
        style={[
          styles.messageBubble,
          styles.imageMessageBubble,
          isOutgoing
            ? [styles.outgoingBubble, { backgroundColor: colors.accent }]
            : [styles.incomingBubble, { backgroundColor: colors.bubbleIn }],
        ]}
      >
        {senderLabel ? (
          <Text
            style={[
              styles.groupSenderLabel,
              { color: colors.accentText, paddingHorizontal: 6, marginBottom: 4 },
            ]}
          >
            {senderLabel}
          </Text>
        ) : null}

        <View
          style={
            imageAttachments.length === 1
              ? styles.singleImageWrapper
              : styles.multiImageGrid
          }
        >
          {imageAttachments.map((img, index) => {
            const uri = img.thumb_url ?? img.image_url ?? img.asset_url ?? '';
            return (
              <Image
                key={`${message.id}-img-${index}`}
                source={{ uri }}
                recyclingKey={`${message.id}-${index}`}
                cachePolicy="memory-disk"
                transition={120}
                style={[
                  imageAttachments.length === 1
                    ? styles.singleMessageImage
                    : styles.gridMessageImage,
                  { backgroundColor: colors.surfaceStrong },
                ]}
                contentFit="cover"
              />
            );
          })}
        </View>

        {message.text.trim().length > 0 ? (
          <Text
            style={[
              styles.messageText,
              styles.imageCaptionText,
              { color: isOutgoing ? colors.onAccent : colors.text },
            ]}
          >
            {message.text}
          </Text>
        ) : null}

        {message.time || isOutgoing ? (
          <View
            style={[
              styles.metaRow,
              !isOutgoing && styles.incomingMeta,
              { justifyContent: isOutgoing ? 'flex-end' : 'flex-start' },
            ]}
          >
            {message.time ? (
              <Text
                style={[
                  styles.messageMeta,
                  isOutgoing
                    ? { color: colors.onAccent }
                    : { color: colors.muted },
                ]}
              >
                {message.time}
              </Text>
            ) : null}
            {isOutgoing && message.status ? (
              <ReadReceiptTicks
                status={message.status}
                onAccentSurface={isOutgoing}
                size={13}
              />
            ) : null}
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <View
      style={[
        styles.messageBubble,
        isOutgoing
          ? [styles.outgoingBubble, { backgroundColor: colors.accent }]
          : [
              styles.incomingBubble,
              { backgroundColor: colors.bubbleIn },
              isBlackElegant && {
                borderWidth: 1,
                borderColor: glass.border,
              },
            ],
      ]}
    >
      {senderLabel ? (
        <Text
          style={[
            styles.groupSenderLabel,
            { color: colors.accentText, marginBottom: 3 },
          ]}
        >
          {senderLabel}
        </Text>
      ) : null}

      <Text
        style={[
          styles.messageText,
          { color: isOutgoing ? colors.onAccent : colors.text },
        ]}
      >
        {message.text}
      </Text>

      {message.time || isOutgoing ? (
        <View
          style={[
            styles.metaRow,
            { justifyContent: isOutgoing ? 'flex-end' : 'flex-start' },
          ]}
        >
          {message.time ? (
            <Text
              style={[
                styles.messageMeta,
                { color: isOutgoing ? colors.onAccent : colors.muted },
              ]}
            >
              {message.time}
            </Text>
          ) : null}
          {isOutgoing && message.status ? (
            <ReadReceiptTicks
              status={message.status}
              onAccentSurface={isOutgoing}
              size={13}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export default function ChatDetailScreen() {
  const router = useRouter();
  const { isDark, isBlackElegant, isGlassTheme, colors, glass, fonts, elevation } = useTheme();

  const { id, name, peerId, isGroup: isGroupParam } = useLocalSearchParams<{
    id: string;
    name: string;
    peerId?: string;
    isGroup?: string;
  }>();

  const peerPresence = useChannelPeerPresence({
    channelId: id,
    peerId,
  });

  const {
    messages,
    loading,
    sending,
    isPeerTyping,
    channelInfo,
    error: chatError,
    sendTextMessage,
    sendImageAttachments,
    sendVideoAttachment,
    sendAudioMessage,
    sendVideoNote,
    sendReminderMessage,
    notifyTyping,
    clearError: clearChatError,
    reload,
  } = useChannelMessages({
    channelId: id,
    peerId,
  });

  const normalizedCid = id
    ? id.includes(':')
      ? id
      : `messaging:${id}`
    : '';
  const [reminders, setReminders] = useState<ChatReminder[]>([]);
  const [showReminderModal, setShowReminderModal] = useState(false);
  const firedReminderIdsRef = useRef<Set<string>>(new Set());

  const { startOneToOneCall, startGroupCall } = useCallCoordinator();

  const [messageText, setMessageText] = useState('');
  const [showAttachmentMenu, setShowAttachmentMenu] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [showSticker, setShowSticker] = useState(false);
  const [showGif, setShowGif] = useState(false);
  const [showVideoNoteRecorder, setShowVideoNoteRecorder] = useState(false);
  const [showTexaloHelper, setShowTexaloHelper] = useState(false);

  useEffect(() => {
    if (!normalizedCid) return;
    let active = true;
    void fetchChannelReminders(normalizedCid)
      .then((list) => {
        if (active) setReminders(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [normalizedCid]);

  useEffect(() => {
    const checkDue = () => {
      const now = Date.now();
      for (const rem of reminders) {
        if (rem.completed || firedReminderIdsRef.current.has(rem.id)) continue;
        const dueMs = new Date(rem.remindAt).getTime();
        if (!Number.isNaN(dueMs) && dueMs <= now && now - dueMs < 15 * 60_000) {
          firedReminderIdsRef.current.add(rem.id);
          Alert.alert(
            rem.reminderType === 'book' ? 'Book Reminder' : 'Event Reminder',
            `${rem.title}${rem.notes ? `\n\n${rem.notes}` : ''}`
          );
        }
      }
    };
    checkDue();
    const timer = setInterval(checkDue, 20_000);
    return () => clearInterval(timer);
  }, [reminders]);

  const nextActiveReminder = useMemo(
    () => reminders.find((r) => !r.completed) ?? null,
    [reminders]
  );

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const inputSelectionRef = useRef<{ start: number; end: number } | null>(null);

  function closeAllPickers() {
    setShowAttachmentMenu(false);
    setShowEmoji(false);
    setShowSticker(false);
    setShowGif(false);
    Keyboard.dismiss();
  }

  const {
    selectedImages,
    isBusy: isImageBusy,
    errorMessage: imageError,
    pickImages,
    removeImage,
    clearImages,
    clearError: clearImageError,
    sendStagedImages,
  } = useImageAttachments({
    onBeforeOpen: closeAllPickers,
  });

  const {
    selectedVideo,
    isBusy: isVideoBusy,
    errorMessage: videoError,
    pickVideo,
    clearVideo,
    clearError: clearVideoError,
    sendStagedVideo,
  } = useVideoAttachments({
    onBeforeOpen: closeAllPickers,
  });

  const {
    isRecording,
    isPreparing: isAudioPreparing,
    isUploading: isAudioUploading,
    recordingDurationMs,
    recordedAudio,
    errorMessage: audioError,
    startRecording,
    stopRecording,
    cancelRecording,
    deleteRecordedAudio,
    clearError: clearAudioError,
    sendRecordedAudio,
  } = useChatAudioRecorder({
    onBeforeStart: closeAllPickers,
  });

  useEffect(() => {
    const eventName =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const subscription = Keyboard.addListener(eventName, () => {
      setShowAttachmentMenu(false);
      // Sticker and GIF search open the keyboard themselves, so those panels
      // stay. Focusing the message box closes them in its own onFocus.
      setShowEmoji(false);
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (messages.length > 0) {
      const t = setTimeout(() => {
        scrollRef.current?.scrollToEnd({ animated: true });
      }, 60);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [messages.length]);

  const isGroup = channelInfo.isGroup || isGroupParam === '1';
  const contactName = channelInfo.groupName || name || 'Unknown Contact';
  const headerAvatar = getAvatarColors(contactName, isDark);

  async function handleSendImages() {
    const caption = messageText.trim();
    await sendStagedImages((attachments) => {
      void (async () => {
        const sent = await sendImageAttachments(attachments, caption);
        if (sent) {
          if (caption) {
            setMessageText('');
            inputSelectionRef.current = null;
          }
          setShowAttachmentMenu(false);
          setShowEmoji(false);
          setShowSticker(false);
          setShowGif(false);
        }
      })();
    });
  }

  async function handleSendVideo() {
    const caption = messageText.trim();
    await sendStagedVideo((video) => {
      void (async () => {
        const sent = await sendVideoAttachment(video, caption);
        if (sent) {
          if (caption) {
            setMessageText('');
            inputSelectionRef.current = null;
          }
          setShowAttachmentMenu(false);
          setShowEmoji(false);
          setShowSticker(false);
          setShowGif(false);
        }
      })();
    });
  }

  async function handleSendAudio() {
    await sendRecordedAudio((audio) => {
      void (async () => {
        const sent = await sendAudioMessage(audio);
        if (sent) {
          setShowAttachmentMenu(false);
          setShowEmoji(false);
          setShowSticker(false);
          setShowGif(false);
        }
      })();
    });
  }

  async function handleSendText() {
    if (selectedImages.length > 0) {
      await handleSendImages();
      return;
    }

    if (selectedVideo) {
      await handleSendVideo();
      return;
    }

    if (recordedAudio) {
      await handleSendAudio();
      return;
    }

    const text = messageText.trim();
    if (!text) return;

    const ok = await sendTextMessage(text);
    if (ok) {
      setMessageText('');
      inputSelectionRef.current = null;
      setShowAttachmentMenu(false);
      setShowEmoji(false);
      setShowSticker(false);
      setShowGif(false);
    }
  }

  function handleVideoNoteRecorded(note: RecordedVideoNote) {
    setShowVideoNoteRecorder(false);
    void sendVideoNote(note);
  }

  function toggleAttachmentMenu() {
    setShowAttachmentMenu((prev) => {
      const next = !prev;
      if (next) {
        setShowEmoji(false);
        setShowSticker(false);
        setShowGif(false);
        Keyboard.dismiss();
      }
      return next;
    });
  }

  function toggleEmojiPicker() {
    setShowEmoji((prev) => {
      const next = !prev;
      if (next) {
        setShowAttachmentMenu(false);
        setShowSticker(false);
        setShowGif(false);
        Keyboard.dismiss();
      }
      return next;
    });
  }

  function handleEmojiSelect(emoji: string) {
    setMessageText((prev) => {
      const sel = inputSelectionRef.current;
      let next: string;
      if (!sel || sel.start > prev.length || sel.end > prev.length) {
        next = prev + emoji;
        inputSelectionRef.current = { start: next.length, end: next.length };
      } else {
        next = prev.slice(0, sel.start) + emoji + prev.slice(sel.end);
        const cursor = sel.start + emoji.length;
        inputSelectionRef.current = { start: cursor, end: cursor };
      }
      notifyTyping(next);
      return next;
    });
  }

  function handleEmojiBackspace() {
    setMessageText((prev) => {
      if (!prev) return prev;
      const sel = inputSelectionRef.current;
      let next: string;
      if (!sel || sel.start > prev.length || sel.end > prev.length) {
        next = removeLastGrapheme(prev);
        inputSelectionRef.current = { start: next.length, end: next.length };
      } else if (sel.start !== sel.end) {
        next = prev.slice(0, sel.start) + prev.slice(sel.end);
        inputSelectionRef.current = { start: sel.start, end: sel.start };
      } else if (sel.start === 0) {
        return prev;
      } else {
        const beforeCursor = removeLastGrapheme(prev.slice(0, sel.start));
        next = beforeCursor + prev.slice(sel.end);
        const cursor = beforeCursor.length;
        inputSelectionRef.current = { start: cursor, end: cursor };
      }
      notifyTyping(next);
      return next;
    });
  }

  function toggleStickerPicker() {
    setShowSticker((prev) => {
      const next = !prev;
      if (next) {
        setShowAttachmentMenu(false);
        setShowEmoji(false);
        setShowGif(false);
        Keyboard.dismiss();
      }
      return next;
    });
  }

  function handleStickerSelect(sticker: StickerItem) {
    const content = [sticker.emoji?.trim(), sticker.label?.trim()]
      .filter(Boolean)
      .join(' ');
    if (!content) return;
    setShowSticker(false);
    void sendTextMessage(content);
  }

  function toggleGifPicker() {
    setShowGif((prev) => {
      const next = !prev;
      if (next) {
        setShowAttachmentMenu(false);
        setShowEmoji(false);
        setShowSticker(false);
        Keyboard.dismiss();
      }
      return next;
    });
  }

  function handleGifSend(gif: GifItem) {
    const fallback = gif.title?.trim() || gif.url?.trim();
    if (!fallback) return;
    setShowGif(false);
    void sendTextMessage(fallback);
  }

  const effectivePeerId = peerId ?? peerPresence.peerId;

  function startCall(type: 'Voice' | 'Video') {
    if (isGroup) {
      void startGroupCall({
        groupName: contactName,
        channelId: id,
        memberIds: channelInfo.memberIds,
        video: type === 'Video',
      });
      return;
    }

    void startOneToOneCall({
      peerId: effectivePeerId,
      peerName: contactName,
      peerImage: peerPresence.peerImage,
      video: type === 'Video',
    });
  }

  const hasSendablePayload =
    messageText.trim().length > 0 ||
    selectedImages.length > 0 ||
    Boolean(selectedVideo) ||
    Boolean(recordedAudio);

  let subtitleLabel: string;
  if (channelInfo.typingText) {
    subtitleLabel = channelInfo.typingText;
  } else if (isGroup) {
    const memberLabel = `${channelInfo.memberCount || 0} members`;
    subtitleLabel =
      channelInfo.onlineCount > 0
        ? `${memberLabel} · ${channelInfo.onlineCount} online`
        : memberLabel;
  } else {
    subtitleLabel = peerPresence.statusLabel;
  }

  const showOnlineDot =
    !isPeerTyping && !isGroup && peerPresence.isOnline;

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { backgroundColor: isGlassTheme ? colors.background : colors.surface },
      ]}
      edges={['top', 'bottom']}
    >
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <ElegantBackdrop />

      <KeyboardAvoidingView
        style={[
          styles.container,
          {
            backgroundColor:
              isBlackElegant || isGlassTheme ? 'transparent' : colors.background,
          },
        ]}
        behavior="padding"
      >
        {/* CHAT HEADER */}
        <View
          style={[
            styles.header,
            { backgroundColor: isGlassTheme ? glass.barBg : colors.background },
          ]}
        >
          <Pressable
            style={[styles.backButton, { backgroundColor: isGlassTheme ? glass.pillBg : colors.surface }]}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <ChevronLeft size={24} color={colors.text} strokeWidth={2.2} />
          </Pressable>

          <Pressable
            style={styles.headerProfileTouch}
            accessibilityRole="button"
            accessibilityLabel={isGroup ? 'Open group info' : 'Open chat info'}
            onPress={() => {
              if (isGroup && id) {
                router.push({
                  pathname: '/groups/info',
                  params: { id, name: contactName },
                });
              } else if (id || effectivePeerId) {
                router.push({
                  pathname: '/chat/info',
                  params: {
                    ...(id ? { id } : {}),
                    name: contactName,
                    ...(effectivePeerId ? { peerId: effectivePeerId } : {}),
                    ...(normalizedCid ? { cid: normalizedCid } : {}),
                  },
                });
              }
            }}
          >
            <View
              style={[
                styles.avatar,
                { backgroundColor: headerAvatar.bg, overflow: 'hidden' },
              ]}
            >
              {!isGroup && peerPresence.peerImage ? (
                <Image
                  source={{ uri: peerPresence.peerImage }}
                  style={{ width: 46, height: 46, borderRadius: 23 }}
                  contentFit="cover"
                />
              ) : (
                <Text style={[styles.avatarText, { color: headerAvatar.fg, fontFamily: fonts.semibold }]}>
                  {contactName.charAt(0).toUpperCase()}
                </Text>
              )}
            </View>

            <View style={styles.contactInfo}>
              <Text
                style={[styles.contactName, { color: colors.text, fontFamily: fonts.semibold }]}
                numberOfLines={1}
              >
                {contactName}
              </Text>

              <View style={styles.onlineRow}>
                {showOnlineDot ? (
                  <View
                    style={[styles.onlineDot, { backgroundColor: colors.online }]}
                  />
                ) : null}

                <Text
                  style={[
                    styles.onlineText,
                    {
                      color: isPeerTyping
                        ? colors.accentText
                        : showOnlineDot
                          ? colors.onlineText
                          : colors.muted,
                      fontFamily: fonts.medium,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {subtitleLabel}
                </Text>
              </View>
            </View>
          </Pressable>

          {isGroup ? (
            <>
              <ScalePressable
                scaleTo={0.94}
                style={[styles.callButton, { backgroundColor: isGlassTheme ? glass.pillBg : colors.surface }]}
                onPress={() => startCall('Voice')}
                accessibilityRole="button"
                accessibilityLabel="Start group voice call"
              >
                <Phone size={19} color={colors.text} strokeWidth={2} />
              </ScalePressable>

              <ScalePressable
                scaleTo={0.94}
                style={[styles.callButton, { backgroundColor: colors.ink }]}
                onPress={() => startCall('Video')}
                accessibilityRole="button"
                accessibilityLabel="Start group video call"
              >
                <Video size={19} color={colors.onInk} strokeWidth={2} />
              </ScalePressable>

              <ScalePressable
                scaleTo={0.94}
                style={[styles.callButton, { backgroundColor: isGlassTheme ? glass.pillBg : colors.surface }]}
                onPress={() => {
                  if (id) {
                    router.push({
                      pathname: '/groups/info',
                      params: { id, name: contactName },
                    });
                  }
                }}
                accessibilityRole="button"
                accessibilityLabel="Group info and add members"
              >
                <Users size={19} color={colors.text} strokeWidth={2} />
              </ScalePressable>
            </>
          ) : (
            <>
              <ScalePressable
                scaleTo={0.94}
                style={[styles.callButton, { backgroundColor: isGlassTheme ? glass.pillBg : colors.surface }]}
                onPress={() => startCall('Voice')}
                accessibilityRole="button"
                accessibilityLabel="Start voice call"
              >
                <Phone size={19} color={colors.text} strokeWidth={2} />
              </ScalePressable>

              <ScalePressable
                scaleTo={0.94}
                style={[styles.callButton, { backgroundColor: colors.ink }]}
                onPress={() => startCall('Video')}
                accessibilityRole="button"
                accessibilityLabel="Start video call"
              >
                <Video size={19} color={colors.onInk} strokeWidth={2} />
              </ScalePressable>
            </>
          )}
        </View>

        {/* BOOK & EVENT REMINDER BAR */}
        {normalizedCid ? (
          <Pressable
            onPress={() => setShowReminderModal(true)}
            style={[
              styles.reminderStrip,
              { backgroundColor: isGlassTheme ? glass.cardBg : colors.surface },
            ]}
          >
            <View style={[styles.reminderIcon, { backgroundColor: colors.spark }]}>
              {nextActiveReminder?.reminderType === 'book' ? (
                <BookOpen size={14} color={colors.onSpark} />
              ) : (
                <CalendarClock size={14} color={colors.onSpark} />
              )}
            </View>

            <Text
              style={[styles.reminderStripText, { color: colors.text }]}
              numberOfLines={1}
            >
              {nextActiveReminder
                ? `${nextActiveReminder.reminderType === 'book' ? 'Book' : 'Event'}: ${nextActiveReminder.title} · ${formatReminderWhen(nextActiveReminder.remindAt)}`
                : 'Set a book or event reminder'}
            </Text>

            {nextActiveReminder ? (
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  void toggleReminderCompleted(nextActiveReminder.id, true)
                    .then((updated) => {
                      setReminders((prev) =>
                        prev.map((r) => (r.id === updated.id ? updated : r))
                      );
                    })
                    .catch(() => {});
                }}
                style={[styles.reminderDonePill, { backgroundColor: colors.accentSoft }]}
              >
                <Text
                  style={[styles.reminderDoneText, { color: colors.accentText }]}
                >
                  Done
                </Text>
              </Pressable>
            ) : (
              <Text style={[styles.reminderAddText, { color: colors.accentText }]}>
                + Add
              </Text>
            )}
          </Pressable>
        ) : null}

        {/* ERROR BANNER (only when messages already exist; initial failures use ConnectionErrorState below) */}
        {chatError && messages.length > 0 ? (
          <View
            style={[
              styles.errorBanner,
              { backgroundColor: colors.surface, borderBottomColor: colors.line },
            ]}
          >
            <Text
              style={[styles.errorText, { color: colors.danger }]}
              numberOfLines={2}
            >
              {chatError}
            </Text>

            <Pressable
              onPress={() => {
                clearChatError();
                void reload();
              }}
            >
              <Text style={[styles.retryText, { color: colors.accentText }]}>
                Retry
              </Text>
            </Pressable>
          </View>
        ) : null}

        {/* REAL-TIME MESSAGE LIST */}
        <ScrollView
          ref={scrollRef}
          style={styles.messageArea}
          contentContainerStyle={[
            styles.messageContent,
            messages.length === 0 && styles.emptyScrollContent,
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {loading && messages.length === 0 ? (
            <MessagesSkeletonList />
          ) : chatError && messages.length === 0 ? (
            <ConnectionErrorState
              title="Couldn't load messages"
              subtitle={chatError}
              onRetry={() => {
                clearChatError();
                void reload();
              }}
            />
          ) : messages.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                No messages yet
              </Text>
              <Text style={[styles.emptySubtitle, { color: colors.muted }]}>
                {isGroup
                  ? `Send the first message in ${contactName}.`
                  : `Send a message, voice note, or circular video note to ${contactName}.`}
              </Text>
            </View>
          ) : (
            messages.map((message) => (
              <MessageBubble
                key={message.id}
                message={message}
                showSenderName={isGroup}
              />
            ))
          )}
        </ScrollView>

        {/* STAGED PREVIEWS & PICKERS */}
        <ImagePreview
          images={selectedImages}
          isLoading={isImageBusy || sending}
          errorMessage={imageError}
          onRemoveImage={removeImage}
          onClearAll={clearImages}
          onAddMore={() => {
            void pickImages();
          }}
          onSendImages={() => {
            void handleSendImages();
          }}
          onDismissError={clearImageError}
        />

        <VideoPreview
          video={selectedVideo}
          isLoading={isVideoBusy || sending}
          errorMessage={videoError}
          onRemove={clearVideo}
          onSend={() => {
            void handleSendVideo();
          }}
          onDismissError={clearVideoError}
        />

        <AudioPreview
          audio={recordedAudio}
          isUploading={isAudioUploading || sending}
          errorMessage={audioError}
          onDelete={deleteRecordedAudio}
          onSend={() => {
            void handleSendAudio();
          }}
          onDismissError={clearAudioError}
        />

        {showAttachmentMenu ? (
          <AttachmentMenu
            onSelectEmoji={toggleEmojiPicker}
            onSelectSticker={toggleStickerPicker}
            onSelectGif={toggleGifPicker}
            onSelectPhoto={() => {
              void pickImages();
            }}
            onSelectVideo={() => {
              void pickVideo();
            }}
            onSelectReminder={() => {
              setShowAttachmentMenu(false);
              setShowReminderModal(true);
            }}
            onSelectAiHelper={() => {
              setShowAttachmentMenu(false);
              setShowTexaloHelper(true);
            }}
            onClose={() => setShowAttachmentMenu(false)}
            hasSelectedImages={selectedImages.length > 0}
            hasSelectedVideo={Boolean(selectedVideo)}
          />
        ) : null}

        {showEmoji ? (
          <EmojiPicker
            onSelect={handleEmojiSelect}
            onBackspace={handleEmojiBackspace}
          />
        ) : null}

        {showSticker ? (
          <StickerPicker
            onSelect={handleStickerSelect}
            onClose={() => setShowSticker(false)}
          />
        ) : null}

        {showGif ? (
          <GifPicker
            onSend={handleGifSend}
            onClose={() => setShowGif(false)}
          />
        ) : null}

        <VideoNoteRecorderModal
          visible={showVideoNoteRecorder}
          onClose={() => setShowVideoNoteRecorder(false)}
          onRecorded={handleVideoNoteRecorded}
        />

        <TexaloComposerModal
          visible={showTexaloHelper}
          contactName={contactName}
          currentDraft={messageText}
          onClose={() => setShowTexaloHelper(false)}
          onInsertText={(draft) => {
            setMessageText(draft);
            notifyTyping(draft);
          }}
        />

        {normalizedCid ? (
          <ReminderModal
            visible={showReminderModal}
            channelCid={normalizedCid}
            reminders={reminders}
            onClose={() => setShowReminderModal(false)}
            onCreated={async (created) => {
              setReminders((prev) => [...prev, created]);
              await sendReminderMessage(created);
            }}
            onUpdated={(updated) => {
              setReminders((prev) =>
                prev.map((r) => (r.id === updated.id ? updated : r))
              );
            }}
            onDeleted={(deletedId) => {
              setReminders((prev) => prev.filter((r) => r.id !== deletedId));
            }}
          />
        ) : null}

        {/* COMPOSER OR ACTIVE AUDIO RECORDER BAR */}
        {isRecording || isAudioPreparing ? (
          <AudioRecorderBar
            isPreparing={isAudioPreparing}
            durationMs={recordingDurationMs}
            onStop={() => {
              void stopRecording();
            }}
            onCancel={() => {
              void cancelRecording();
            }}
          />
        ) : (
          <View
            style={[
              styles.composer,
              { backgroundColor: isGlassTheme ? glass.barBg : colors.background },
            ]}
          >
            <ScalePressable
              scaleTo={0.94}
              style={[styles.composerIcon, { backgroundColor: isGlassTheme ? glass.pillBg : colors.surface }]}
              onPress={toggleAttachmentMenu}
              accessibilityRole="button"
              accessibilityLabel={
                showAttachmentMenu
                  ? 'Close attachment menu'
                  : 'Open attachment, AI helper, and emoji menu'
              }
            >
              {showAttachmentMenu ? (
                <X size={22} color={colors.accentText} strokeWidth={2.2} />
              ) : (
                <Plus
                  size={22}
                  color={
                    showEmoji || showSticker || showGif
                      ? colors.accentText
                      : colors.muted
                  }
                  strokeWidth={2.2}
                />
              )}
            </ScalePressable>

            <TextInput
              style={[
                styles.messageInput,
                {
                  backgroundColor: isGlassTheme ? glass.pillBg : colors.surface,
                  color: colors.text,
                  fontFamily: fonts.regular,
                },
              ]}
              placeholder="Message"
              placeholderTextColor={colors.muted}
              value={messageText}
              onChangeText={(next) => {
                setMessageText(next);
                notifyTyping(next);
              }}
              onFocus={() => {
                setShowAttachmentMenu(false);
                setShowEmoji(false);
                setShowSticker(false);
                setShowGif(false);
              }}
              onSelectionChange={(event) => {
                inputSelectionRef.current = event.nativeEvent.selection;
              }}
              multiline
              maxLength={2000}
            />

            {hasSendablePayload ? (
              <ScalePressable
                scaleTo={0.94}
                style={[styles.sendButton, elevation.card, { backgroundColor: colors.accent, shadowColor: colors.accent }]}
                disabled={sending}
                accessibilityRole="button"
                accessibilityLabel="Send message"
                onPress={() => {
                  void handleSendText();
                }}
              >
                {sending ? (
                  <ActivityIndicator size="small" color={colors.onAccent} />
                ) : (
                  <Send size={19} color={colors.onAccent} strokeWidth={2.2} />
                )}
              </ScalePressable>
            ) : (
              <View style={styles.mediaActionsGroup}>
                <ScalePressable
                  scaleTo={0.94}
                  style={[
                    styles.videoNoteButton,
                    { backgroundColor: isGlassTheme ? glass.pillBg : colors.surface },
                  ]}
                  disabled={sending}
                  accessibilityRole="button"
                  accessibilityLabel="Record circular video note"
                  onPress={() => {
                    closeAllPickers();
                    setShowVideoNoteRecorder(true);
                  }}
                >
                  <Video size={19} color={colors.text} strokeWidth={2.1} />
                </ScalePressable>

                <ScalePressable
                  scaleTo={0.94}
                  style={[styles.sendButton, elevation.card, { backgroundColor: colors.accent, shadowColor: colors.accent }]}
                  disabled={sending}
                  accessibilityRole="button"
                  accessibilityLabel="Record voice message"
                  onPress={() => {
                    void startRecording();
                  }}
                >
                  {sending ? (
                    <ActivityIndicator size="small" color={colors.onAccent} />
                  ) : (
                    <Mic size={20} color={colors.onAccent} strokeWidth={2.2} />
                  )}
                </ScalePressable>
              </View>
            )}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },

  container: {
    flex: 1,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 10,
    gap: 8,
  },

  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },

  headerProfileTouch: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },

  avatarText: {
    fontSize: 17,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },

  contactInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },

  contactName: {
    fontSize: 16,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },

  onlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },

  onlineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },

  onlineText: {
    fontSize: 12,
    fontFamily: tf.regular,
  },

  callButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },

  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },

  errorText: {
    flex: 1,
    fontSize: 13,
    fontFamily: tf.medium,
  },

  retryText: {
    fontSize: 13,
    fontFamily: tf.bold,
  },

  messageArea: {
    flex: 1,
  },
  reminderStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 12,
    marginBottom: 4,
    minHeight: 44,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    gap: 10,
  },
  reminderIcon: {
    width: 26,
    height: 26,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reminderStripText: {
    flex: 1,
    fontSize: 13.5,
    fontFamily: tf.semibold,
  },
  reminderDonePill: {
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 4,
  },
  reminderDoneText: {
    fontSize: 12,
    fontFamily: tf.bold,
  },
  reminderAddText: {
    fontSize: 13,
    fontFamily: tf.bold,
  },

  messageContent: {
    paddingHorizontal: 14,
    paddingTop: 12,
    gap: 8,
    paddingBottom: 16,
  },

  emptyScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },

  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 8,
  },

  emptyTitle: {
    fontSize: 17,
    fontFamily: tf.bold,
  },

  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    fontFamily: tf.regular,
  },

  groupSenderLabel: {
    fontSize: 12,
    fontFamily: tf.bold,
  },

  messageBubble: {
    maxWidth: '78%',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },

  incomingBubble: {
    alignSelf: 'flex-start',
    borderRadius: 22,
    borderBottomLeftRadius: 6,
  },

  outgoingBubble: {
    alignSelf: 'flex-end',
    borderRadius: 22,
    borderBottomRightRadius: 6,
  },

  messageText: {
    fontSize: 15,
    lineHeight: 21,
    fontFamily: tf.regular,
  },

  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 5,
  },

  messageMeta: {
    fontSize: 11,
    opacity: 0.9,
    fontFamily: tf.regular,
  },

  incomingMeta: {
    paddingHorizontal: 4,
  },

  imageMessageBubble: {
    padding: 5,
    maxWidth: '80%',
  },

  singleImageWrapper: {
    borderRadius: 17,
    overflow: 'hidden',
  },

  singleMessageImage: {
    width: 226,
    height: 170,
    borderRadius: 17,
  },

  multiImageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    width: 224,
  },

  gridMessageImage: {
    width: 110,
    height: 110,
    borderRadius: 12,
  },

  imageCaptionText: {
    paddingHorizontal: 8,
    paddingTop: 6,
  },

  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 12,
  },

  composerIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },

  messageInput: {
    flex: 1,
    minHeight: 48,
    maxHeight: 110,
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 13,
    paddingBottom: 13,
    fontSize: 15,
    fontFamily: tf.regular,
  },

  mediaActionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  videoNoteButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },

  sendButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
