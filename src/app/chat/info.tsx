import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import {
  Archive,
  AtSign,
  Bell,
  BellOff,
  CalendarClock,
  ChevronLeft,
  Image as ImageIcon,
  MessageSquare,
  Phone,
  ShieldBan,
  Video,
  X,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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

import { ElegantBackdrop, GlassSurface } from '@/components/GlassUI';
import { ConnectionErrorState } from '@/components/LoadingStates';
import { useCallCoordinator } from '@/features/calls/CallContext';
import { fetchChannelReminders } from '@/features/chat/remindersService';
import { useChannelPeerPresence } from '@/features/chat/useChannelPeerPresence';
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
import { useTheme } from '@/theme/useTheme';
import { fonts as tf } from '@/theme/tokens';

interface SharedMediaItem {
  id: string;
  kind: 'image' | 'video';
  uri: string;
  thumbUri: string;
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
  const { isDark, isGlassTheme, colors, glass, TOUCH } = useTheme();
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
          const seenUris = new Set<string>();
          const channelMessages = channel.messagePaginator?.items ?? [];
          for (let i = channelMessages.length - 1; i >= 0; i--) {
            const msg = channelMessages[i];
            if (!Array.isArray(msg?.attachments)) continue;
            for (let j = 0; j < msg.attachments.length; j++) {
              const att = msg.attachments[j] as unknown as Record<string, unknown>;
              const attType = typeof att?.type === 'string' ? att.type : '';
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
  const avatarInitial = (displayName[0] || 'T').toUpperCase();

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

  const statusColor = peerPresence.isOnline
    ? colors.onlineText ?? colors.accentText
    : colors.muted;

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView
        style={[styles.safe, { backgroundColor: colors.background }]}
        edges={['top', 'bottom']}
      >
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
        <ElegantBackdrop />

        <View
          style={[
            styles.topBar,
            {
              backgroundColor: isGlassTheme ? glass.barBg : colors.surface,
              borderBottomColor: isGlassTheme ? glass.border : colors.line,
            },
          ]}
        >
          <TouchableOpacity
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={[
              styles.backBtn,
              {
                minWidth: TOUCH,
                minHeight: TOUCH,
                backgroundColor: colors.background,
                borderColor: colors.line,
              },
            ]}
          >
            <ChevronLeft size={22} color={colors.text} strokeWidth={2.2} />
          </TouchableOpacity>
          <Text style={[styles.topTitle, { color: colors.text }]}>
            Chat Info
          </Text>
          <View style={styles.topSpacer} />
        </View>

        {loading && !peerProfile ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={colors.accent} />
            <Text style={[styles.loadingText, { color: colors.muted }]}>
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
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* PROFILE HERO */}
            <GlassSurface style={styles.heroCard} borderRadius={22}>
              <View
                style={[
                  styles.avatar,
                  { backgroundColor: colors.accentSoft },
                ]}
              >
                {avatarUri ? (
                  <Image
                    source={{ uri: avatarUri }}
                    style={styles.avatarImage}
                    contentFit="cover"
                  />
                ) : (
                  <Text style={[styles.avatarInitial, { color: colors.text }]}>
                    {avatarInitial}
                  </Text>
                )}
              </View>

              <Text style={[styles.name, { color: colors.text }]}>
                {displayName}
              </Text>

              {peerProfile?.username ? (
                <View style={styles.handleRow}>
                  <AtSign size={14} color={colors.accentText} />
                  <Text style={[styles.handleText, { color: colors.accentText }]}>
                    {peerProfile.username}
                  </Text>
                </View>
              ) : null}

              <View style={styles.presenceRow}>
                {peerPresence.isOnline ? (
                  <View
                    style={[styles.onlineDot, { backgroundColor: colors.online }]}
                  />
                ) : null}
                <Text style={[styles.presenceText, { color: statusColor }]}>
                  {peerPresence.statusLabel}
                </Text>
              </View>

              <View style={styles.actionRow}>
                <TouchableOpacity
                  onPress={() => {
                    void handleOpenChat();
                  }}
                  activeOpacity={0.82}
                  accessibilityRole="button"
                  accessibilityLabel="Message"
                  style={[
                    styles.actionBtn,
                    { backgroundColor: colors.accent, minHeight: TOUCH },
                  ]}
                >
                  <MessageSquare size={18} color={colors.onAccent} />
                  <Text style={[styles.actionBtnText, { color: colors.onAccent }]}>
                    Message
                  </Text>
                </TouchableOpacity>

                {effectivePeerId ? (
                  <>
                    <TouchableOpacity
                      onPress={() => {
                        void startOneToOneCall({
                          peerId: effectivePeerId,
                          peerName: displayName,
                          peerImage: avatarUri,
                          video: false,
                        });
                      }}
                      activeOpacity={0.82}
                      accessibilityRole="button"
                      accessibilityLabel="Voice call"
                      style={[
                        styles.actionBtn,
                        {
                          backgroundColor: colors.accentSoft,
                          minHeight: TOUCH,
                        },
                      ]}
                    >
                      <Phone size={18} color={colors.accentText} />
                      <Text
                        style={[
                          styles.actionBtnText,
                          { color: colors.accentText },
                        ]}
                      >
                        Call
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => {
                        void startOneToOneCall({
                          peerId: effectivePeerId,
                          peerName: displayName,
                          peerImage: avatarUri,
                          video: true,
                        });
                      }}
                      activeOpacity={0.82}
                      accessibilityRole="button"
                      accessibilityLabel="Video call"
                      style={[
                        styles.actionBtn,
                        {
                          backgroundColor: colors.accentSoft,
                          minHeight: TOUCH,
                        },
                      ]}
                    >
                      <Video size={18} color={colors.accentText} />
                      <Text
                        style={[
                          styles.actionBtnText,
                          { color: colors.accentText },
                        ]}
                      >
                        Video
                      </Text>
                    </TouchableOpacity>
                  </>
                ) : null}
              </View>
            </GlassSurface>

            {/* CONTACT DETAILS */}
            <Text style={[styles.sectionLabel, { color: colors.muted }]}>
              DETAILS
            </Text>
            <GlassSurface style={styles.infoCard} borderRadius={20}>
              <View style={styles.detailRow}>
                <Text style={[styles.detailKey, { color: colors.muted }]}>
                  About
                </Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>
                  {peerProfile?.about || 'Hey there! I am using Textlio.'}
                </Text>
              </View>

              <View style={[styles.divider, { backgroundColor: colors.line }]} />

              <View style={styles.detailRow}>
                <Text style={[styles.detailKey, { color: colors.muted }]}>
                  Phone
                </Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>
                  {peerProfile?.phone || 'Not shared'}
                </Text>
              </View>

              {peerProfile?.joinedAt ? (
                <>
                  <View
                    style={[styles.divider, { backgroundColor: colors.line }]}
                  />
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailKey, { color: colors.muted }]}>
                      Joined
                    </Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>
                      {formatJoinedDate(peerProfile.joinedAt)}
                    </Text>
                  </View>
                </>
              ) : null}
            </GlassSurface>

            {/* SHARED MEDIA */}
            <Text style={[styles.sectionLabel, { color: colors.muted }]}>
              SHARED MEDIA ({sharedMedia.length})
            </Text>
            <GlassSurface style={styles.mediaCard} borderRadius={20}>
              {sharedMedia.length === 0 ? (
                <View style={styles.emptyMedia}>
                  <ImageIcon size={22} color={colors.muted} />
                  <Text style={[styles.emptyMediaText, { color: colors.muted }]}>
                    Photos and videos shared in this chat will appear here.
                  </Text>
                </View>
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.mediaStrip}
                >
                  {sharedMedia.map((item) => (
                    <Pressable
                      key={item.id}
                      onPress={() => setPreviewMedia(item)}
                      accessibilityRole="button"
                      accessibilityLabel={
                        item.kind === 'video' ? 'Open shared video' : 'Open shared photo'
                      }
                      style={[
                        styles.mediaThumbWrap,
                        { backgroundColor: colors.surfaceStrong },
                      ]}
                    >
                      <Image
                        source={{ uri: item.thumbUri }}
                        style={styles.mediaThumb}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                      />
                      {item.kind === 'video' ? (
                        <View style={styles.videoBadge}>
                          <Video size={14} color="#FFFFFF" />
                        </View>
                      ) : null}
                    </Pressable>
                  ))}
                </ScrollView>
              )}
            </GlassSurface>

            {/* CONVERSATION SETTINGS */}
            <Text style={[styles.sectionLabel, { color: colors.muted }]}>
              CONVERSATION CONTROLS
            </Text>
            <GlassSurface style={styles.infoCard} borderRadius={20}>
              {channelRef ? (
                <>
                  <View style={styles.controlRow}>
                    <View style={styles.controlLead}>
                      {muted ? (
                        <BellOff size={19} color={colors.muted} />
                      ) : (
                        <Bell size={19} color={colors.accentText} />
                      )}
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[styles.controlTitle, { color: colors.text }]}
                        >
                          Mute notifications
                        </Text>
                        <Text
                          style={[styles.controlSub, { color: colors.muted }]}
                        >
                          Silence message & pop-up SMS alerts for this chat
                        </Text>
                      </View>
                    </View>
                    <Switch
                      value={muted}
                      disabled={muteBusy}
                      onValueChange={(next) => {
                        void handleToggleMute(next);
                      }}
                      trackColor={{ false: colors.line, true: colors.accent }}
                    />
                  </View>
                  <View
                    style={[styles.divider, { backgroundColor: colors.line }]}
                  />
                </>
              ) : null}

              {normalizedCid ? (
                <>
                  <View style={styles.controlRow}>
                    <View style={styles.controlLead}>
                      <Archive size={19} color={colors.accentText} />
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[styles.controlTitle, { color: colors.text }]}
                        >
                          Archive chat
                        </Text>
                        <Text
                          style={[styles.controlSub, { color: colors.muted }]}
                        >
                          Keep this conversation tucked in Archived chats
                        </Text>
                      </View>
                    </View>
                    <Switch
                      value={isArchived}
                      disabled={archiveBusy}
                      onValueChange={(next) => {
                        void handleToggleArchive(next);
                      }}
                      trackColor={{ false: colors.line, true: colors.accent }}
                    />
                  </View>
                  <View
                    style={[styles.divider, { backgroundColor: colors.line }]}
                  />
                </>
              ) : null}

              <View style={styles.controlRow}>
                <View style={styles.controlLead}>
                  <CalendarClock size={19} color={colors.accentText} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.controlTitle, { color: colors.text }]}>
                      Book & event reminders
                    </Text>
                    <Text style={[styles.controlSub, { color: colors.muted }]}>
                      {reminderCount > 0
                        ? `${reminderCount} active reminder${reminderCount === 1 ? '' : 's'} in this chat`
                        : 'No active reminders yet'}
                    </Text>
                  </View>
                </View>
              </View>

              {effectivePeerId ? (
                <>
                  <View
                    style={[styles.divider, { backgroundColor: colors.line }]}
                  />
                  <TouchableOpacity
                    onPress={handleToggleBlock}
                    disabled={blockBusy}
                    activeOpacity={0.78}
                    accessibilityRole="button"
                    accessibilityLabel={
                      isBlocked ? `Unblock ${displayName}` : `Block ${displayName}`
                    }
                    style={[styles.controlRow, { minHeight: TOUCH }]}
                  >
                    <View style={styles.controlLead}>
                      <ShieldBan
                        size={19}
                        color={isBlocked ? colors.accentText : colors.danger}
                      />
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.controlTitle,
                            {
                              color: isBlocked ? colors.accentText : colors.danger,
                            },
                          ]}
                        >
                          {isBlocked
                            ? `Unblock ${displayName}`
                            : `Block ${displayName}`}
                        </Text>
                        <Text
                          style={[styles.controlSub, { color: colors.muted }]}
                        >
                          {isBlocked
                            ? 'Tap to allow calls and status updates again'
                            : 'Block this person from their profile'}
                        </Text>
                      </View>
                    </View>
                    {blockBusy ? (
                      <ActivityIndicator
                        size="small"
                        color={isBlocked ? colors.accentText : colors.danger}
                      />
                    ) : null}
                  </TouchableOpacity>
                </>
              ) : null}
            </GlassSurface>
          </ScrollView>
        )}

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
                <Image
                  source={{ uri: previewMedia.uri }}
                  style={styles.modalImage}
                  contentFit="contain"
                />
              ) : null}
            </View>
          </SafeAreaView>
        </Modal>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontSize: 18,
    fontFamily: tf.bold,
  },
  topSpacer: {
    width: 44,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    fontFamily: tf.regular,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 36,
    gap: 14,
  },
  heroCard: {
    padding: 20,
    alignItems: 'center',
    gap: 6,
  },
  avatar: {
    width: 92,
    height: 92,
    borderRadius: 46,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: 6,
  },
  avatarImage: {
    width: 92,
    height: 92,
    borderRadius: 46,
  },
  avatarInitial: {
    fontSize: 34,
    fontFamily: tf.display,
  },
  name: {
    fontSize: 22,
    fontFamily: tf.display,
    textAlign: 'center',
  },
  handleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  handleText: {
    fontSize: 14,
    fontFamily: tf.semibold,
  },
  presenceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  onlineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  presenceText: {
    fontSize: 13,
    fontFamily: tf.medium,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    marginTop: 12,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 999,
    paddingVertical: 11,
    paddingHorizontal: 10,
  },
  actionBtnText: {
    fontSize: 14,
    fontFamily: tf.bold,
  },
  sectionLabel: {
    fontSize: 12,
    fontFamily: tf.bold,
    letterSpacing: 0.9,
    marginTop: 4,
    marginLeft: 4,
  },
  infoCard: {
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  detailRow: {
    paddingVertical: 12,
    gap: 4,
  },
  detailKey: {
    fontSize: 12,
    fontFamily: tf.semibold,
  },
  detailValue: {
    fontSize: 15,
    lineHeight: 21,
    fontFamily: tf.regular,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  mediaCard: {
    padding: 14,
  },
  emptyMedia: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
  },
  emptyMediaText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 19,
    fontFamily: tf.regular,
  },
  mediaStrip: {
    gap: 10,
  },
  mediaThumbWrap: {
    width: 92,
    height: 92,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
  },
  mediaThumb: {
    width: '100%',
    height: '100%',
  },
  videoBadge: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    gap: 12,
  },
  controlLead: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  controlTitle: {
    fontSize: 15,
    fontFamily: tf.semibold,
  },
  controlSub: {
    fontSize: 12.5,
    marginTop: 2,
    lineHeight: 17,
    fontFamily: tf.regular,
  },
  mediaModalSafe: {
    flex: 1,
    backgroundColor: '#09080F',
  },
  mediaModalHeader: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: 'flex-end',
  },
  modalCloseBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mediaModalBody: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalImage: {
    width: '100%',
    height: '100%',
  },
  modalVideo: {
    width: '100%',
    height: '82%',
  },
});
