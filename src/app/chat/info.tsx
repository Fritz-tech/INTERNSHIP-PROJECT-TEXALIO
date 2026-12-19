import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import {
  Archive,
  Bell,
  BellOff,
  ChevronLeft,
  ChevronRight,
  FileText,
  Image as ImageIcon,
  Link2,
  MessageSquare,
  Mic,
  Phone,
  ShieldBan,
  Video,
  X,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Channel } from 'stream-chat';

import { ElegantBackdrop } from '@/components/GlassUI';
import { ConnectionErrorState } from '@/components/LoadingStates';
import { ScalePressable } from '@/components/ScalePressable';
import { useCallCoordinator } from '@/features/calls/CallContext';
import { fetchChannelReminders } from '@/features/chat/remindersService';
import { useChannelPeerPresence } from '@/features/chat/useChannelPeerPresence';
import { SoundAndSmsModal } from '@/features/notifications/SoundAndSmsModal';
import { resolveSoundLabel, useSoundPreferences } from '@/features/notifications/soundPreferences';
import { formatJoinedDate } from '@/features/profile/types';
import {
  archiveChat,
  refreshArchivedChats,
  unarchiveChat,
  useArchivedChats,
} from '@/services/archiving';
import { resolveBackendAssetUrl } from '@/services/backend-api';
import {
  blockUserAccount,
  refreshBlockingState,
  unblockUserAccount,
  useBlockingState,
} from '@/services/blocking';
import {
  connectToChat,
  type DiscoveredUser,
  fetchUserProfile,
  getChatClient,
  openDirectChannel,
} from '@/services/stream-chat';
import { getAvatarColors, getInitials } from '@/theme/avatarTints';
import { useTheme } from '@/theme/useTheme';
import { fonts as tf } from '@/theme/tokens';

interface SharedMediaItem {
  id: string;
  kind: 'image' | 'video';
  uri: string;
  thumbUri: string;
}

interface SharedFileItem {
  id: string;
  title: string;
  url: string;
}

interface SharedVoiceItem {
  id: string;
  url: string;
  durationLabel: string;
}

interface SharedLinkItem {
  id: string;
  title: string;
  host: string;
  url: string;
}

type MediaTab = 'media' | 'files' | 'voice' | 'links';

const MEDIA_TABS: { key: MediaTab; label: string }[] = [
  { key: 'media', label: 'Media' },
  { key: 'files', label: 'Files' },
  { key: 'voice', label: 'Voice' },
  { key: 'links', label: 'Links' },
];

const URL_RE = /https?:\/\/[^\s<>"')]+/gi;

function hostOf(url: string): string {
  const m = /^https?:\/\/([^/?#]+)/i.exec(url);
  return m ? m[1].replace(/^www\./, '') : url;
}

function formatSeconds(total: unknown): string {
  const n = typeof total === 'number' && Number.isFinite(total) ? Math.round(total) : 0;
  if (n <= 0) return '';
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
}

function SharedVideoPreview({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = false;
    instance.play();
  });

  return (
    <VideoView
      player={player}
      style={styles.modalVideo}
      contentFit="contain"
      nativeControls
    />
  );
}

export default function ChatInfoScreen() {
  const router = useRouter();
  const { isDark, isGlassTheme, colors, glass, fonts, TOUCH } = useTheme();
  const soundPrefs = useSoundPreferences();
  const { startOneToOneCall } = useCallCoordinator();

  const {
    id: rawId,
    name: rawName,
    peerId: rawPeerId,
    cid: rawCid,
  } = useLocalSearchParams<{
    id?: string;
    name?: string;
    peerId?: string;
    cid?: string;
  }>();

  const channelId = typeof rawId === 'string' ? rawId.trim() : '';
  const initialPeerId = typeof rawPeerId === 'string' ? rawPeerId.trim() : '';

  const [resolvedPeerId, setResolvedPeerId] = useState(initialPeerId);
  const [peerProfile, setPeerProfile] = useState<DiscoveredUser | null>(null);
  const [channelRef, setChannelRef] = useState<Channel | null>(null);
  const [muted, setMuted] = useState(false);
  const [muteBusy, setMuteBusy] = useState(false);
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [blockBusy, setBlockBusy] = useState(false);
  const [sharedMedia, setSharedMedia] = useState<SharedMediaItem[]>([]);
  const [sharedFiles, setSharedFiles] = useState<SharedFileItem[]>([]);
  const [sharedVoice, setSharedVoice] = useState<SharedVoiceItem[]>([]);
  const [sharedLinks, setSharedLinks] = useState<SharedLinkItem[]>([]);
  const [mediaTab, setMediaTab] = useState<MediaTab>('media');
  const [soundOpen, setSoundOpen] = useState(false);
  const [reminderCount, setReminderCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [previewMedia, setPreviewMedia] = useState<SharedMediaItem | null>(null);

  const { archivedCids } = useArchivedChats();
  const { blockedIds } = useBlockingState();

  const effectivePeerId = resolvedPeerId || initialPeerId;
  const isBlocked = Boolean(effectivePeerId && blockedIds.includes(effectivePeerId));
  const peerPresence = useChannelPeerPresence({
    channelId: channelId || undefined,
    peerId: effectivePeerId || undefined,
  });

  const normalizedCid = useMemo(() => {
    if (typeof rawCid === 'string' && rawCid.trim()) return rawCid.trim();
    if (!channelId) return '';
    return channelId.includes(':') ? channelId : `messaging:${channelId}`;
  }, [channelId, rawCid]);

  const isArchived = Boolean(normalizedCid && archivedCids.includes(normalizedCid));

  const loadInfo = useCallback(async (showSpinner = true) => {
    if (showSpinner) {
      setLoading(true);
    }
    setLoadError(null);
    try {
      void refreshArchivedChats();
      void refreshBlockingState();

      let nextPeerId = initialPeerId;
      let activeChannel: Channel | null = null;

      if (channelId) {
        const client = getChatClient() ?? (await connectToChat());
        const currentUserId = client?.userID;
        if (client && currentUserId) {
          const cleanId = channelId.includes(':')
            ? channelId.split(':').slice(1).join(':')
            : channelId;
          const channelType = channelId.includes(':')
            ? channelId.split(':')[0]
            : 'messaging';

          const channel = client.channel(channelType, cleanId);
          await channel.watch({ state: true, presence: true });
          activeChannel = channel;
          setChannelRef(channel);
          setMuted(Boolean(channel.muteStatus().muted));

          if (!nextPeerId) {
            const members = Object.values(channel.state?.members ?? {});
            const other = members.find(
              (m) => m.user_id && m.user_id !== currentUserId
            );
            if (other?.user_id) {
              nextPeerId = other.user_id;
              setResolvedPeerId(other.user_id);
            }
          }

          const collectedMedia: SharedMediaItem[] = [];
          const collectedFiles: SharedFileItem[] = [];
          const collectedVoice: SharedVoiceItem[] = [];
          const collectedLinks: SharedLinkItem[] = [];
          const seenLinks = new Set<string>();
          const seenUris = new Set<string>();
          const addLink = (url: string, title: string, key: string) => {
            if (!url || seenLinks.has(url)) return;
            seenLinks.add(url);
            collectedLinks.push({ id: key, url, title: title || hostOf(url), host: hostOf(url) });
          };
          const channelMessages = channel.messagePaginator?.items ?? [];
          for (let i = channelMessages.length - 1; i >= 0; i--) {
            const msg = channelMessages[i];
            if (typeof msg?.text === 'string' && msg.text) {
              const found = msg.text.match(URL_RE) ?? [];
              for (let k = 0; k < found.length; k++) {
                addLink(found[k], '', `${msg.id || i}-t${k}`);
              }
            }
            if (!Array.isArray(msg?.attachments)) continue;
            for (let j = 0; j < msg.attachments.length; j++) {
              const att = msg.attachments[j] as unknown as Record<string, unknown>;
              const attType = typeof att?.type === 'string' ? att.type : '';
              const attKey = `${msg.id || i}-${j}`;
              const linkUrl =
                typeof att.og_scrape_url === 'string'
                  ? att.og_scrape_url
                  : typeof att.title_link === 'string'
                    ? att.title_link
                    : '';
              if (linkUrl) {
                addLink(linkUrl, typeof att.title === 'string' ? att.title : '', attKey);
                continue;
              }
              const assetRaw = typeof att.asset_url === 'string' ? att.asset_url : '';
              if (attType === 'file' && assetRaw) {
                collectedFiles.push({
                  id: attKey,
                  title: typeof att.title === 'string' && att.title ? att.title : 'Document',
                  url: resolveBackendAssetUrl(assetRaw) || assetRaw,
                });
                continue;
              }
              if ((attType === 'audio' || attType === 'voiceRecording') && assetRaw) {
                collectedVoice.push({
                  id: attKey,
                  url: resolveBackendAssetUrl(assetRaw) || assetRaw,
                  durationLabel: formatSeconds(att.duration),
                });
                continue;
              }
              if (
                attType !== 'image' &&
                attType !== 'video' &&
                attType !== 'video_note'
              ) {
                continue;
              }

              const rawAsset =
                typeof att.asset_url === 'string'
                  ? att.asset_url
                  : typeof att.image_url === 'string'
                    ? att.image_url
                    : '';
              const resolvedUri = resolveBackendAssetUrl(rawAsset) || rawAsset;
              if (!resolvedUri || seenUris.has(resolvedUri)) continue;
              seenUris.add(resolvedUri);

              const rawThumb =
                typeof att.thumb_url === 'string'
                  ? att.thumb_url
                  : typeof att.image_url === 'string'
                    ? att.image_url
                    : resolvedUri;
              const thumbUri = resolveBackendAssetUrl(rawThumb) || resolvedUri;

              collectedMedia.push({
                id: `${msg.id || i}-${j}`,
                kind:
                  attType === 'video' || attType === 'video_note'
                    ? 'video'
                    : 'image',
                uri: resolvedUri,
                thumbUri,
              });
            }
          }
          setSharedMedia(collectedMedia);
          setSharedFiles(collectedFiles);
          setSharedVoice(collectedVoice);
          setSharedLinks(collectedLinks);
        }
      }

      if (nextPeerId) {
        const fetchedProfile = await fetchUserProfile(nextPeerId).catch(() => null);
        if (fetchedProfile) {
          setPeerProfile(fetchedProfile);
        }
      }

      const cidForReminders = activeChannel?.cid || normalizedCid;
      if (cidForReminders) {
        const reminders = await fetchChannelReminders(cidForReminders).catch(
          () => []
        );
        setReminderCount(reminders.filter((r) => !r.completed).length);
      }
    } catch (err) {
      setLoadError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not load chat details.'
      );
    } finally {
      setLoading(false);
    }
  }, [channelId, initialPeerId, normalizedCid]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadInfo(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [loadInfo]);

  const displayName =
    peerProfile?.name ||
    (typeof rawName === 'string' && rawName.trim() ? rawName.trim() : '') ||
    'Chat Contact';
  const avatarUri = peerProfile?.image ?? peerPresence.peerImage ?? null;

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else if (channelId) {
      router.replace({
        pathname: '/chat/[id]',
        params: {
          id: channelId,
          name: displayName,
          ...(effectivePeerId ? { peerId: effectivePeerId } : {}),
        },
      });
    } else {
      router.replace('/(tabs)/chats');
    }
  };

  const handleOpenChat = async () => {
    if (channelId) {
      router.back();
      return;
    }
    if (!effectivePeerId) return;
    try {
      const { channelId: openedId } = await openDirectChannel(effectivePeerId);
      router.replace({
        pathname: '/chat/[id]',
        params: { id: openedId, name: displayName, peerId: effectivePeerId },
      });
    } catch (err) {
      Alert.alert(
        'Could not open chat',
        err instanceof Error ? err.message : 'Please try again.'
      );
    }
  };

  const handleToggleMute = async (nextMuted: boolean) => {
    if (!channelRef || muteBusy) return;
    setMuteBusy(true);
    setMuted(nextMuted);
    try {
      if (nextMuted) {
        await channelRef.mute();
      } else {
        await channelRef.unmute();
      }
    } catch (err) {
      setMuted(!nextMuted);
      Alert.alert(
        'Could not update notifications',
        err instanceof Error ? err.message : 'Please try again.'
      );
    } finally {
      setMuteBusy(false);
    }
  };

  const handleToggleArchive = async (nextArchived: boolean) => {
    if (!normalizedCid || archiveBusy) return;
    setArchiveBusy(true);
    try {
      if (nextArchived) {
        await archiveChat(normalizedCid);
      } else {
        await unarchiveChat(normalizedCid);
      }
    } catch (err) {
      Alert.alert(
        'Could not update archive status',
        err instanceof Error ? err.message : 'Please try again.'
      );
    } finally {
      setArchiveBusy(false);
    }
  };

  const handleToggleBlock = () => {
    if (!effectivePeerId || blockBusy) return;
    if (isBlocked) {
      Alert.alert(
        `Unblock ${displayName}?`,
        `${displayName} will be able to call and message you again.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Unblock',
            onPress: () => {
              setBlockBusy(true);
              void unblockUserAccount(effectivePeerId)
                .catch((err) => {
                  Alert.alert(
                    'Could not unblock user',
                    err instanceof Error ? err.message : 'Please try again.'
                  );
                })
                .finally(() => setBlockBusy(false));
            },
          },
        ]
      );
      return;
    }

    Alert.alert(
      `Block ${displayName}?`,
      `You will block ${displayName} from their profile. You can unblock them anytime from Settings > Privacy > Blocked users.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: () => {
            setBlockBusy(true);
            void blockUserAccount({
              id: effectivePeerId,
              name: displayName,
              image: avatarUri,
            })
              .catch((err) => {
                Alert.alert(
                  'Could not block user',
                  err instanceof Error ? err.message : 'Please try again.'
                );
              })
              .finally(() => setBlockBusy(false));
          },
        },
      ]
    );
  };

  const statusColor = peerPresence.isOnline ? colors.onlineText : colors.muted;
  const tint = getAvatarColors(displayName, isDark);
  const cardBg = isGlassTheme ? glass.cardBg : colors.surface;
  const smsToneLabel = resolveSoundLabel(soundPrefs.smsToneId, soundPrefs.customSounds);

  const tabCounts: Record<MediaTab, number> = {
    media: sharedMedia.length,
    files: sharedFiles.length,
    voice: sharedVoice.length,
    links: sharedLinks.length,
  };

  const startCall = (video: boolean) => {
    if (!effectivePeerId) return;
    void startOneToOneCall({
      peerId: effectivePeerId,
      peerName: displayName,
      peerImage: avatarUri,
      video,
    });
  };

  const actions = [
    { key: 'message', label: 'Message', Icon: MessageSquare, onPress: () => void handleOpenChat(), show: true },
    { key: 'voice', label: 'Voice', Icon: Phone, onPress: () => startCall(false), show: Boolean(effectivePeerId) },
    { key: 'video', label: 'Video', Icon: Video, onPress: () => startCall(true), show: Boolean(effectivePeerId) },
    {
      key: 'mute',
      label: muted ? 'Unmute' : 'Mute',
      Icon: muted ? BellOff : Bell,
      onPress: () => void handleToggleMute(!muted),
      show: Boolean(channelRef),
    },
  ].filter((a) => a.show);

  const renderTabBody = () => {
    if (mediaTab === 'media') {
      if (sharedMedia.length === 0) return renderEmpty("Photos and videos you share will show here.");
      const visible = sharedMedia.slice(0, 6);
      const extra = sharedMedia.length - visible.length;
      return (
        <View style={styles.mediaGrid}>
          {visible.map((item, i) => {
            const isLastWithExtra = extra > 0 && i === visible.length - 1;
            return (
              <Pressable
                key={item.id}
                onPress={() => setPreviewMedia(item)}
                accessibilityRole="button"
                accessibilityLabel={item.kind === 'video' ? 'Open shared video' : 'Open shared photo'}
                style={[styles.mediaCell, { backgroundColor: colors.surfaceStrong }]}
              >
                <Image source={{ uri: item.thumbUri }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" />
                {item.kind === 'video' && !isLastWithExtra ? (
                  <View style={styles.videoBadge}>
                    <Video size={12} color="#FFFFFF" />
                  </View>
                ) : null}
                {isLastWithExtra ? (
                  <View style={[StyleSheet.absoluteFill, styles.moreOverlay]}>
                    <Text style={[styles.moreText, { fontFamily: fonts.displaySemibold }]}>+{extra}</Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      );
    }

    const rows =
      mediaTab === 'files'
        ? sharedFiles.map((f) => ({ id: f.id, title: f.title, sub: 'Document', url: f.url, Icon: FileText }))
        : mediaTab === 'voice'
          ? sharedVoice.map((v) => ({ id: v.id, title: 'Voice note', sub: v.durationLabel, url: v.url, Icon: Mic }))
          : sharedLinks.map((l) => ({ id: l.id, title: l.title, sub: l.host, url: l.url, Icon: Link2 }));

    if (rows.length === 0) {
      const empty =
        mediaTab === 'files'
          ? 'Documents you share will show here.'
          : mediaTab === 'voice'
            ? 'Voice notes you share will show here.'
            : 'Links you share will show here.';
      return renderEmpty(empty);
    }

    return (
      <View style={{ marginTop: 8 }}>
        {rows.slice(0, 5).map((row) => (
          <Pressable
            key={row.id}
            onPress={() => {
              if (row.url) void Linking.openURL(row.url).catch(() => {});
            }}
            accessibilityRole="button"
            accessibilityLabel={`Open ${row.title}`}
            style={styles.tabRow}
          >
            <View style={[styles.tabRowIcon, { backgroundColor: colors.accentSoft }]}>
              <row.Icon size={18} color={colors.accentText} strokeWidth={2} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={1} style={[styles.tabRowTitle, { color: colors.text, fontFamily: fonts.medium }]}>
                {row.title}
              </Text>
              {row.sub ? (
                <Text numberOfLines={1} style={[styles.tabRowSub, { color: colors.muted, fontFamily: fonts.regular }]}>
                  {row.sub}
                </Text>
              ) : null}
            </View>
          </Pressable>
        ))}
      </View>
    );
  };

  const renderEmpty = (text: string) => {
    return (
      <View style={styles.emptyMedia}>
        <ImageIcon size={20} color={colors.muted} />
        <Text style={[styles.emptyMediaText, { color: colors.muted, fontFamily: fonts.regular }]}>{text}</Text>
      </View>
    );
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
        <ElegantBackdrop />

        <View style={styles.topBar}>
          <TouchableOpacity
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={[styles.roundBtn, { backgroundColor: cardBg }]}
          >
            <ChevronLeft size={22} color={colors.text} strokeWidth={2.2} />
          </TouchableOpacity>
          {normalizedCid ? (
            <TouchableOpacity
              onPress={() => void handleToggleArchive(!isArchived)}
              disabled={archiveBusy}
              accessibilityRole="button"
              accessibilityLabel={isArchived ? 'Unarchive chat' : 'Archive chat'}
              style={[styles.roundBtn, { backgroundColor: cardBg }]}
            >
              <Archive size={19} color={isArchived ? colors.accentText : colors.text} strokeWidth={2} />
            </TouchableOpacity>
          ) : (
            <View style={styles.roundBtnSpacer} />
          )}
        </View>

        {loading && !peerProfile ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={colors.accent} />
            <Text style={[styles.loadingText, { color: colors.muted, fontFamily: fonts.medium }]}>
              Loading contact details…
            </Text>
          </View>
        ) : loadError && !peerProfile && !channelRef ? (
          <View style={styles.centerState}>
            <ConnectionErrorState
              title="Could not load chat info"
              subtitle={loadError}
              onRetry={() => {
                void loadInfo(true);
              }}
            />
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            {/* HERO */}
            <View style={styles.hero}>
              <View style={[styles.avatar, { backgroundColor: tint.bg }]}>
                {avatarUri ? (
                  <Image source={{ uri: avatarUri }} style={styles.avatarImage} contentFit="cover" />
                ) : (
                  <Text style={[styles.avatarInitial, { color: tint.fg, fontFamily: fonts.displaySemibold }]}>
                    {getInitials(displayName).slice(0, 1)}
                  </Text>
                )}
              </View>
              <Text style={[styles.name, { color: colors.text, fontFamily: fonts.display }]} numberOfLines={2}>
                {displayName}
              </Text>
              <Text style={[styles.presenceText, { color: colors.muted, fontFamily: fonts.regular }]} numberOfLines={1}>
                <Text style={{ color: statusColor, fontFamily: fonts.medium }}>{peerPresence.statusLabel}</Text>
                {peerProfile?.username ? ` · @${peerProfile.username}` : ''}
              </Text>
              {peerProfile?.about ? (
                <Text style={[styles.about, { color: colors.text, fontFamily: fonts.regular }]} numberOfLines={3}>
                  {peerProfile.about}
                </Text>
              ) : null}
            </View>

            {/* ACTIONS */}
            <View style={styles.actionGrid}>
              {actions.map(({ key, label, Icon, onPress }) => (
                <ScalePressable
                  key={key}
                  onPress={onPress}
                  scaleTo={0.95}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  style={[styles.actionTile, { backgroundColor: cardBg }]}
                >
                  <Icon size={20} color={colors.accentText} strokeWidth={2} />
                  <Text style={[styles.actionLabel, { color: colors.text, fontFamily: fonts.medium }]}>{label}</Text>
                </ScalePressable>
              ))}
            </View>

            {/* SHARED */}
            <View style={[styles.card, styles.sharedCard, { backgroundColor: cardBg }]}>
              <View style={[styles.segment, { backgroundColor: colors.background }]}>
                {MEDIA_TABS.map((tab) => {
                  const active = mediaTab === tab.key;
                  return (
                    <Pressable
                      key={tab.key}
                      onPress={() => setMediaTab(tab.key)}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={`${tab.label}, ${tabCounts[tab.key]}`}
                      style={[styles.segmentBtn, active && { backgroundColor: cardBg }, active && styles.segmentActive]}
                    >
                      <Text
                        style={[
                          styles.segmentText,
                          {
                            color: active ? colors.text : colors.muted,
                            fontFamily: active ? fonts.semibold : fonts.regular,
                          },
                        ]}
                      >
                        {tab.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {renderTabBody()}
            </View>

            {/* SETTINGS */}
            <View style={[styles.card, styles.listCard, { backgroundColor: cardBg }]}>
              {channelRef ? (
                <View style={[styles.listRow, styles.listRowDivider, { borderBottomColor: colors.line }]}>
                  <Text style={[styles.listTitle, { color: colors.text, fontFamily: fonts.regular }]}>
                    Mute notifications
                  </Text>
                  <Switch
                    value={muted}
                    disabled={muteBusy}
                    onValueChange={(next) => {
                      void handleToggleMute(next);
                    }}
                    trackColor={{ false: colors.line, true: colors.accent }}
                    thumbColor="#FFFFFF"
                    accessibilityLabel="Mute notifications"
                  />
                </View>
              ) : null}
              <Pressable
                onPress={() => setSoundOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={`Custom sound, ${smsToneLabel}`}
                style={[styles.listRow, styles.listRowDivider, { borderBottomColor: colors.line }]}
              >
                <Text style={[styles.listTitle, { color: colors.text, fontFamily: fonts.regular }]}>Custom sound</Text>
                <Text numberOfLines={1} style={[styles.listValue, { color: colors.muted, fontFamily: fonts.regular }]}>
                  {smsToneLabel}
                </Text>
                <ChevronRight size={18} color={colors.muted} strokeWidth={2} />
              </Pressable>
              <View style={styles.listRow}>
                <Text style={[styles.listTitle, { color: colors.text, fontFamily: fonts.regular }]}>Reminders</Text>
                <View style={[styles.badge, { backgroundColor: reminderCount > 0 ? '#EEF8C6' : colors.background }]}>
                  <Text
                    style={[
                      styles.badgeText,
                      { color: reminderCount > 0 ? '#4F6300' : colors.muted, fontFamily: fonts.semibold },
                    ]}
                  >
                    {reminderCount > 0 ? `${reminderCount} upcoming` : 'None'}
                  </Text>
                </View>
              </View>
            </View>

            {/* DETAILS */}
            {peerProfile?.phone || peerProfile?.joinedAt ? (
              <View style={[styles.card, styles.listCard, { backgroundColor: cardBg }]}>
                {peerProfile?.phone ? (
                  <View
                    style={[
                      styles.listRow,
                      peerProfile?.joinedAt ? [styles.listRowDivider, { borderBottomColor: colors.line }] : null,
                    ]}
                  >
                    <Text style={[styles.listTitle, { color: colors.text, fontFamily: fonts.regular }]}>Phone</Text>
                    <Text style={[styles.listValue, { color: colors.muted, fontFamily: fonts.regular }]}>
                      {peerProfile.phone}
                    </Text>
                  </View>
                ) : null}
                {peerProfile?.joinedAt ? (
                  <View style={styles.listRow}>
                    <Text style={[styles.listTitle, { color: colors.text, fontFamily: fonts.regular }]}>Joined</Text>
                    <Text style={[styles.listValue, { color: colors.muted, fontFamily: fonts.regular }]}>
                      {formatJoinedDate(peerProfile.joinedAt)}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* BLOCK */}
            {effectivePeerId ? (
              <View style={[styles.card, styles.listCard, { backgroundColor: cardBg }]}>
                <TouchableOpacity
                  onPress={handleToggleBlock}
                  disabled={blockBusy}
                  activeOpacity={0.78}
                  accessibilityRole="button"
                  accessibilityLabel={isBlocked ? `Unblock ${displayName}` : `Block ${displayName}`}
                  style={styles.listRow}
                >
                  <ShieldBan size={19} color={isBlocked ? colors.accentText : colors.danger} strokeWidth={2} />
                  <Text
                    style={[
                      styles.listTitle,
                      { color: isBlocked ? colors.accentText : colors.danger, fontFamily: fonts.medium },
                    ]}
                  >
                    {isBlocked ? `Unblock ${displayName.split(' ')[0]}` : `Block ${displayName.split(' ')[0]}`}
                  </Text>
                  {blockBusy ? (
                    <ActivityIndicator size="small" color={isBlocked ? colors.accentText : colors.danger} />
                  ) : null}
                </TouchableOpacity>
              </View>
            ) : null}
          </ScrollView>
        )}

        <SoundAndSmsModal visible={soundOpen} initialTab="sms" onClose={() => setSoundOpen(false)} />

        <Modal
          visible={Boolean(previewMedia)}
          animationType="fade"
          transparent={false}
          onRequestClose={() => setPreviewMedia(null)}
        >
          <SafeAreaView style={styles.mediaModalSafe}>
            <View style={styles.mediaModalHeader}>
              <TouchableOpacity
                onPress={() => setPreviewMedia(null)}
                accessibilityRole="button"
                accessibilityLabel="Close media preview"
                style={[styles.modalCloseBtn, { minWidth: TOUCH, minHeight: TOUCH }]}
              >
                <X size={22} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
            <View style={styles.mediaModalBody}>
              {previewMedia?.kind === 'video' ? (
                <SharedVideoPreview uri={previewMedia.uri} />
              ) : previewMedia ? (
                <Image source={{ uri: previewMedia.uri }} style={styles.modalImage} contentFit="contain" />
              ) : null}
            </View>
          </SafeAreaView>
        </Modal>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  roundBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundBtnSpacer: { width: 44, height: 44 },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 24,
  },
  loadingText: { fontSize: 14, fontFamily: tf.medium },
  scrollContent: { paddingBottom: 32 },
  hero: {
    alignItems: 'center',
    marginTop: 4,
    paddingHorizontal: 24,
  },
  avatar: {
    width: 104,
    height: 104,
    borderRadius: 52,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: { width: 104, height: 104, borderRadius: 52 },
  avatarInitial: { fontSize: 40, includeFontPadding: false, fontFamily: tf.displaySemibold },
  name: {
    marginTop: 14,
    fontSize: 26,
    lineHeight: 31,
    letterSpacing: -0.3,
    textAlign: 'center',
    fontFamily: tf.display,
  },
  presenceText: { marginTop: 4, fontSize: 14, fontFamily: tf.regular },
  about: { marginTop: 6, fontSize: 14, textAlign: 'center', lineHeight: 20, fontFamily: tf.regular },
  actionGrid: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 18,
    marginHorizontal: 16,
  },
  actionTile: {
    flex: 1,
    height: 72,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  actionLabel: { fontSize: 12, includeFontPadding: false, fontFamily: tf.medium },
  card: {
    marginTop: 12,
    marginHorizontal: 16,
    borderRadius: 24,
  },
  sharedCard: { padding: 14 },
  listCard: { paddingVertical: 4, paddingHorizontal: 16 },
  segment: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    gap: 4,
    borderRadius: 12,
    padding: 3,
  },
  segmentBtn: {
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentActive: {
    shadowColor: '#111116',
    shadowOpacity: 0.08,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  segmentText: { fontSize: 13, includeFontPadding: false, fontFamily: tf.regular },
  mediaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 12,
  },
  mediaCell: {
    width: '31.9%',
    height: 100,
    borderRadius: 14,
    overflow: 'hidden',
  },
  videoBadge: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: 'rgba(17,17,22,0.55)',
  },
  moreOverlay: {
    backgroundColor: 'rgba(17,17,22,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreText: { color: '#FFFFFF', fontSize: 18, fontFamily: tf.displaySemibold },
  emptyMedia: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 22,
    paddingHorizontal: 12,
  },
  emptyMediaText: { fontSize: 13, textAlign: 'center', lineHeight: 18, fontFamily: tf.regular },
  tabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
  },
  tabRowIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabRowTitle: { fontSize: 14, fontFamily: tf.medium },
  tabRowSub: { fontSize: 12, marginTop: 1, fontFamily: tf.regular },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
  },
  listRowDivider: { borderBottomWidth: StyleSheet.hairlineWidth },
  listTitle: { flex: 1, fontSize: 15, fontFamily: tf.regular },
  listValue: { fontSize: 14, maxWidth: '50%', fontFamily: tf.regular },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  badgeText: { fontSize: 12, fontFamily: tf.semibold },
  mediaModalSafe: { flex: 1, backgroundColor: '#09080F' },
  mediaModalHeader: { paddingHorizontal: 16, paddingVertical: 10, alignItems: 'flex-end' },
  modalCloseBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mediaModalBody: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  modalImage: { width: '100%', height: '100%' },
  modalVideo: { width: '100%', height: '82%' },
});
