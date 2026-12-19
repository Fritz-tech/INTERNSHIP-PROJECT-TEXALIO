import { Image } from 'expo-image';
import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { Bell, Music2, Plus } from 'lucide-react-native';
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';
import {
  FlatList,
  RefreshControl,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Channel } from 'stream-chat';

import { ElegantBackdrop, GlassSurface } from '@/components/GlassUI';
import {
  ChatsSkeletonCard,
  ConnectionErrorState,
} from '@/components/LoadingStates';
import { ScalePressable } from '@/components/ScalePressable';
import { parseStreamTimestampMs } from '@/features/chat/presenceUtils';
import { MusicPickerModal } from '@/features/music/MusicPickerModal';
import { StatusComposerModal } from '@/features/status/StatusComposerModal';
import { StatusViewerModal } from '@/features/status/StatusViewerModal';
import {
  type UserStatusGroup,
  type UserStatusItem,
  fetchActiveStatuses,
  groupStatusesByUser,
} from '@/features/status/statusService';
import {
  getChatClient,
  useStreamChatConnectionState,
} from '@/services/stream-chat';
import { getAvatarColors } from '@/theme/avatarTints';
import { useTheme } from '@/theme/useTheme';
import { fonts as tf } from '@/theme/tokens';

interface NotificationItem {
  id: string;
  channelType: string;
  channelId: string;
  cid: string;
  title: string;
  avatarName: string;
  avatarImage: string | null;
  timeLabel: string;
  sortMs: number;
  unread: boolean;
}

function formatAlertTime(ms: number): string {
  if (!ms) return '';
  const diffMs = Math.max(0, Date.now() - ms);
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;

  const d = new Date(ms);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate()
  ) {
    return 'Yesterday';
  }
  return d.toLocaleDateString([], { weekday: 'short' });
}

function buildNotificationFromChannel(
  channel: Channel,
  currentUserId: string
): NotificationItem | null {
  const unreadCount = channel.countUnread();
  const lastMsg = channel.messagePaginator.latestMessage;
  const memberIds = Object.keys(channel.state?.members ?? {});
  const isGroup =
    memberIds.length > 2 ||
    Boolean((channel.data as Record<string, unknown> | undefined)?.name);

  const data = (channel.data ?? {}) as Record<string, unknown>;
  const groupName =
    typeof data.name === 'string' && data.name.trim() ? data.name.trim() : '';

  const otherMember = Object.values(channel.state?.members ?? {}).find(
    (m) => m.user_id && m.user_id !== currentUserId
  );
  const otherUserName =
    otherMember?.user?.name?.trim() || otherMember?.user_id || 'Someone';

  if (!lastMsg && !isGroup && unreadCount === 0) {
    return null;
  }

  const fromPeer = lastMsg && lastMsg.user?.id !== currentUserId;
  const senderName =
    (typeof lastMsg?.user?.name === 'string' && lastMsg.user.name.trim()) ||
    otherUserName;

  let title: string;
  if (unreadCount > 0 && lastMsg && fromPeer) {
    if (isGroup && groupName) {
      title =
        unreadCount > 1
          ? `${senderName} sent ${unreadCount} messages in ${groupName}`
          : `${senderName} messaged in ${groupName}`;
    } else {
      title =
        unreadCount > 1
          ? `${senderName} sent you ${unreadCount} messages`
          : `${senderName} sent you a message`;
    }
  } else if (isGroup && groupName) {
    title = `You are a member of ${groupName}`;
  } else if (lastMsg && fromPeer) {
    title = `${senderName} messaged you`;
  } else if (lastMsg) {
    title = `Conversation with ${otherUserName}`;
  } else {
    return null;
  }

  const timeMs =
    parseStreamTimestampMs(lastMsg?.created_at) ??
    parseStreamTimestampMs(channel.data?.last_message_at) ??
    parseStreamTimestampMs(channel.data?.created_at) ??
    0;

  const avatarName = isGroup
    ? groupName || senderName
    : fromPeer
      ? senderName
      : otherUserName;

  const rawImage = isGroup
    ? typeof data.image === 'string'
      ? data.image
      : null
    : typeof otherMember?.user?.image === 'string'
      ? otherMember.user.image
      : null;

  return {
    id: channel.cid,
    channelType: channel.type,
    channelId: channel.id || channel.cid.replace(`${channel.type}:`, ''),
    cid: channel.cid,
    title,
    avatarName,
    avatarImage: rawImage,
    timeLabel: formatAlertTime(timeMs),
    sortMs: timeMs,
    unread: unreadCount > 0,
  };
}

const NotificationAvatar = memo(function NotificationAvatar({
  id,
  name,
  image,
  bg,
}: {
  id: string;
  name: string;
  image: string | null;
  bg: string;
}) {
  const [failed, setFailed] = useState(false);
  const { isDark, fonts } = useTheme();
  const tint = getAvatarColors(name || id, isDark);
  const words = name.trim().split(/\s+/);
  const initials =
    words.length >= 2
      ? `${words[0][0] ?? ''}${words[1][0] ?? ''}`.toUpperCase()
      : (name.trim()[0] || 'T').toUpperCase();

  return (
    <View style={[styles.avatar, { backgroundColor: tint.bg }]}>
      {image && !failed ? (
        <Image
          source={{ uri: image }}
          recyclingKey={id}
          style={styles.avatarImage}
          contentFit="cover"
          cachePolicy="memory-disk"
          onError={() => setFailed(true)}
        />
      ) : (
        <Text style={[styles.avatarText, { color: tint.fg, fontFamily: fonts.semibold }]}>{initials}</Text>
      )}
    </View>
  );
});

export default function AlertsScreen() {
  const navigation = useNavigation();
  const router = useRouter();
  const { isDark, isGlassTheme, colors, glass, fonts, radius } = useTheme();
  const chatState = useStreamChatConnectionState();

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [statuses, setStatuses] = useState<UserStatusItem[]>([]);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [viewerGroup, setViewerGroup] = useState<UserStatusGroup | null>(null);
  const [musicOpen, setMusicOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
  }, [navigation]);

  const loadStatuses = useCallback(async () => {
    try {
      const list = await fetchActiveStatuses();
      setStatuses(list);
      setStatusError(null);
    } catch (err) {
      // Keep previous statuses when temporarily offline, but say so.
      setStatusError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not load status updates'
      );
    }
  }, []);

  const loadNotifications = useCallback(async (isRefresh = false) => {
    const client = getChatClient();
    const userId = client?.userID;
    if (!client || !userId) {
      setItems([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const channels = await client.queryChannelsAndHydrate({
        filter_conditions: { type: 'messaging', members: { $in: [userId] } },
        sort: [{ field: 'last_message_at', direction: -1 }],
        limit: 30,
        watch: true,
        state: true,
      });

      const next: NotificationItem[] = [];
      for (const ch of channels) {
        const mapped = buildNotificationFromChannel(ch, userId);
        if (mapped) {
          next.push(mapped);
        }
      }
      next.sort((a, b) => b.sortMs - a.sortMs);
      setItems(next);
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Check your connection and try again.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadStatuses();
      if (chatState.status === 'connected') {
        void loadNotifications(false);
      } else if (chatState.status === 'error') {
        setError(chatState.error ?? 'Check your connection and try again.');
        setLoading(false);
      }

      const poll = setInterval(() => {
        void loadStatuses();
      }, 12_000);
      return () => clearInterval(poll);
    }, [chatState.error, chatState.status, loadNotifications, loadStatuses])
  );

  useEffect(() => {
    const client = getChatClient();
    if (!client?.userID) return;

    const handleEvent = () => {
      void loadNotifications(true);
    };

    const subNew = client.on('message.new', handleEvent);
    const subRead = client.on('notification.mark_read', handleEvent);
    const subAdded = client.on('notification.added_to_channel', handleEvent);

    return () => {
      subNew.unsubscribe();
      subRead.unsubscribe();
      subAdded.unsubscribe();
    };
  }, [chatState.status, loadNotifications]);

  const statusGroups = useMemo(
    () => groupStatusesByUser(statuses, chatState.userId),
    [chatState.userId, statuses]
  );

  const handleMarkAllRead = async () => {
    if (markingAll) return;
    const client = getChatClient();
    if (!client?.userID) return;

    const unreadItems = items.filter((item) => item.unread);
    if (unreadItems.length === 0) return;

    setMarkingAll(true);
    try {
      await Promise.all(
        unreadItems.map((item) =>
          client.channel(item.channelType, item.channelId).markRead()
        )
      );
      setItems((prev) => prev.map((item) => ({ ...item, unread: false })));
    } catch {
      // Leave state unchanged if request fails.
    } finally {
      setMarkingAll(false);
    }
  };

  const handleOpenItem = async (item: NotificationItem) => {
    const client = getChatClient();
    if (item.unread && client?.userID) {
      try {
        const channel = client.channel(item.channelType, item.channelId);
        await channel.markRead();
        setItems((prev) =>
          prev.map((entry) =>
            entry.id === item.id ? { ...entry, unread: false } : entry
          )
        );
      } catch {
        // Still allow navigation even if markRead fails.
      }
    }
    router.push({
      pathname: '/chat/[id]',
      params: {
        id: item.cid,
        name: item.avatarName,
      },
    });
  };

  const hasUnread = items.some((item) => item.unread);
  const avatarBgPalette = isDark
    ? ['#342B4B', '#27383E', '#2B324B', '#3E2B3D']
    : ['#F9D5DF', '#D6EFDF', '#D9E4FA', '#E5E1FA'];

  const surfaceColor = isGlassTheme ? glass.cardBg : colors.surface;
  const borderColor = isGlassTheme ? glass.border : colors.line;

  const listHeader = (
    <View>
      <View style={styles.appHeader}>
        <View>
          <Text
            style={[
              styles.pageTitle,
              { color: colors.text, fontFamily: fonts.display },
            ]}
          >
            Alerts
          </Text>
          <Text
            style={[
              styles.pageSubtitle,
              { color: colors.muted, fontFamily: fonts.regular },
            ]}
          >
            Status updates and activity
          </Text>
        </View>

        <ScalePressable
          onPress={() => setMusicOpen(true)}
          scaleTo={0.95}
          style={[
            styles.headerActionPill,
            {
              backgroundColor: isGlassTheme ? glass.pillBg : colors.accentSoft,
              borderColor,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Open status music library"
        >
          <Music2 size={15} color={colors.accentText} strokeWidth={2.2} />
          <Text
            maxFontSizeMultiplier={1.3}
            style={[
              styles.headerActionText,
              { color: colors.accentText, fontFamily: fonts.semibold },
            ]}
          >
            Music
          </Text>
        </ScalePressable>
      </View>

      {/* STATUS SECTION */}
      <View style={styles.sectionHeaderRow}>
        <Text
          style={[
            styles.sectionCaption,
            { color: colors.muted, fontFamily: fonts.semibold },
          ]}
        >
          STATUS UPDATES
        </Text>
        <ScalePressable
          onPress={() => setComposerOpen(true)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Upload new status"
        >
          <Text
            maxFontSizeMultiplier={1.3}
            style={[
              styles.sectionLink,
              { color: colors.accentText, fontFamily: fonts.bold },
            ]}
          >
            + Upload
          </Text>
        </ScalePressable>
      </View>

      <GlassSurface style={styles.statusCard} borderRadius={radius.card} elevated={false}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={statusGroups}
          keyExtractor={(g) => g.userId}
          contentContainerStyle={styles.statusList}
          ListHeaderComponent={
            <ScalePressable
              onPress={() => setComposerOpen(true)}
              scaleTo={0.95}
              style={styles.statusChip}
              accessibilityRole="button"
              accessibilityLabel="Add new status"
            >
              <View
                style={[
                  styles.addStatusRing,
                  {
                    backgroundColor: colors.accentSoft,
                    borderColor: colors.accentText,
                  },
                ]}
              >
                <Plus size={22} color={colors.accentText} strokeWidth={2.3} />
              </View>
              <Text
                maxFontSizeMultiplier={1.25}
                style={[
                  styles.statusName,
                  { color: colors.text, fontFamily: fonts.semibold },
                ]}
                numberOfLines={1}
              >
                Add status
              </Text>
            </ScalePressable>
          }
          renderItem={({ item: group }) => (
            <ScalePressable
              onPress={() => setViewerGroup(group)}
              scaleTo={0.95}
              style={styles.statusChip}
              accessibilityRole="button"
              accessibilityLabel={`View status for ${group.isMine ? 'My status' : group.userName}`}
            >
              <View
                style={[
                  styles.statusRing,
                  { borderColor: group.isMine ? colors.accent : colors.online },
                ]}
              >
                {group.items[0]?.mediaType === 'image' && group.items[0].mediaUrl ? (
                  <Image
                    source={{ uri: group.items[0].mediaUrl }}
                    recyclingKey={group.items[0].id}
                    style={styles.statusAvatar}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                    transition={150}
                  />
                ) : group.items[0]?.mediaType === 'text' ? (
                  <View
                    style={[
                      styles.statusAvatarFallback,
                      { backgroundColor: group.items[0].bgColor || '#5B4EF5' },
                    ]}
                  >
                    <Text
                      numberOfLines={2}
                      style={[styles.statusTextPreview, { fontFamily: fonts.bold }]}
                    >
                      {group.items[0].textContent || 'Aa'}
                    </Text>
                  </View>
                ) : group.userImage ? (
                  <Image
                    source={{ uri: group.userImage }}
                    recyclingKey={group.userId}
                    style={styles.statusAvatar}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                  />
                ) : (
                  <View
                    style={[
                      styles.statusAvatarFallback,
                      { backgroundColor: colors.surfaceStrong },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusInitial,
                        { color: colors.text, fontFamily: fonts.bold },
                      ]}
                    >
                      {((group.userName || 'S')[0] || 'S').toUpperCase()}
                    </Text>
                  </View>
                )}
              </View>
              <Text
                maxFontSizeMultiplier={1.25}
                style={[
                  styles.statusName,
                  { color: colors.text, fontFamily: fonts.semibold },
                ]}
                numberOfLines={1}
              >
                {group.isMine ? 'My status' : group.userName}
              </Text>
            </ScalePressable>
          )}
        />
        {statusError && statusGroups.length === 0 ? (
          <ScalePressable
            onPress={() => {
              void loadStatuses();
            }}
            accessibilityRole="button"
            accessibilityLabel="Retry loading status updates"
            style={styles.statusErrorRow}
          >
            <Text
              maxFontSizeMultiplier={1.3}
              style={[styles.statusErrorText, { color: colors.muted, fontFamily: fonts.medium }]}
              numberOfLines={2}
            >
              {"Couldn't load statuses. Tap to retry."}
            </Text>
          </ScalePressable>
        ) : null}
      </GlassSurface>

      {/* RECENT ALERTS HEADER */}
      <View style={styles.sectionHeaderRow}>
        <Text
          style={[
            styles.sectionCaption,
            { color: colors.muted, fontFamily: fonts.semibold },
          ]}
        >
          RECENT ALERTS
        </Text>
        {hasUnread ? (
          <ScalePressable
            disabled={markingAll}
            onPress={() => {
              void handleMarkAllRead();
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Mark all notifications read"
          >
            <Text
              maxFontSizeMultiplier={1.3}
              style={[
                styles.sectionLink,
                { color: colors.accentText, fontFamily: fonts.bold },
              ]}
            >
              {markingAll ? 'Updating…' : 'Mark all read'}
            </Text>
          </ScalePressable>
        ) : null}
      </View>
    </View>
  );

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <ElegantBackdrop />

      <FlatList
        data={
          loading && items.length === 0
            ? []
            : error && items.length === 0
              ? []
              : items
        }
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        ListHeaderComponent={listHeader}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              void loadStatuses();
              void loadNotifications(true);
            }}
            tintColor={colors.accentText}
          />
        }
        ItemSeparatorComponent={() => (
          <View
            style={{
              backgroundColor: surfaceColor,
              borderLeftWidth: 1,
              borderRightWidth: 1,
              borderColor,
            }}
          >
            <View style={[styles.divider, { backgroundColor: colors.line }]} />
          </View>
        )}
        renderItem={({ item, index }) => {
          const isFirst = index === 0;
          const isLast = index === items.length - 1;
          const unreadBg = isDark
            ? 'rgba(108, 92, 231, 0.14)'
            : 'rgba(108, 92, 231, 0.06)';
          return (
            <ScalePressable
              scaleTo={0.985}
              onPress={() => {
                void handleOpenItem(item);
              }}
              accessibilityRole="button"
              accessibilityLabel={item.title}
              style={[
                styles.row,
                {
                  backgroundColor: item.unread ? unreadBg : surfaceColor,
                  borderColor,
                  borderLeftWidth: 1,
                  borderRightWidth: 1,
                  borderTopWidth: isFirst ? 1 : 0,
                  borderBottomWidth: isLast ? 1 : 0,
                  borderTopLeftRadius: isFirst ? radius.card : 0,
                  borderTopRightRadius: isFirst ? radius.card : 0,
                  borderBottomLeftRadius: isLast ? radius.card : 0,
                  borderBottomRightRadius: isLast ? radius.card : 0,
                },
              ]}
            >
              <NotificationAvatar
                id={item.id}
                name={item.avatarName}
                image={item.avatarImage}
                bg={avatarBgPalette[index % avatarBgPalette.length]}
              />

              <View style={styles.rowTextWrap}>
                <Text
                  style={[
                    styles.rowTitle,
                    {
                      color: colors.text,
                      fontFamily: item.unread ? fonts.bold : fonts.medium,
                    },
                  ]}
                  numberOfLines={2}
                >
                  {item.title}
                </Text>
                {item.timeLabel ? (
                  <Text
                    style={[
                      styles.rowTime,
                      { color: colors.muted, fontFamily: fonts.regular },
                    ]}
                    numberOfLines={1}
                  >
                    {item.timeLabel}
                  </Text>
                ) : null}
              </View>
            </ScalePressable>
          );
        }}
        ListEmptyComponent={() => {
          if (loading && items.length === 0) {
            return <ChatsSkeletonCard rows={4} />;
          }
          if (error && items.length === 0) {
            return (
              <ConnectionErrorState
                title="Could not load alerts"
                subtitle={error}
                onRetry={() => {
                  void loadNotifications(false);
                }}
              />
            );
          }
          return (
            <GlassSurface style={styles.emptyCard} borderRadius={radius.card} elevated={false}>
              <View
                style={[
                  styles.emptyIconBadge,
                  {
                    backgroundColor: colors.accentTint5,
                    borderColor: colors.accentBorder5,
                  },
                ]}
              >
                <Bell size={26} color={colors.accentText} strokeWidth={2} />
              </View>
              <Text
                style={[
                  styles.emptyTitle,
                  { color: colors.text, fontFamily: fonts.bold },
                ]}
              >
                No alerts yet
              </Text>
              <Text
                style={[
                  styles.emptySubtitle,
                  { color: colors.muted, fontFamily: fonts.regular },
                ]}
              >
                New messages, status updates, and group activity will appear
                here.
              </Text>
              <ScalePressable
                onPress={() => setComposerOpen(true)}
                style={[
                  styles.emptyCta,
                  {
                    backgroundColor: colors.accent,
                    borderRadius: radius.button,
                  },
                ]}
              >
                <Text
                  maxFontSizeMultiplier={1.3}
                  style={[
                    styles.emptyCtaText,
                    { color: colors.onAccent, fontFamily: fonts.bold },
                  ]}
                >
                  Upload a Status
                </Text>
              </ScalePressable>
            </GlassSurface>
          );
        }}
      />

      <StatusComposerModal
        visible={composerOpen}
        onClose={() => setComposerOpen(false)}
        onPublished={(created) => {
          setStatuses((prev) => [created, ...prev.filter((s) => s.id !== created.id)]);
          // Confirm with the server copy so the rail shows what others see.
          void loadStatuses();
        }}
      />

      <StatusViewerModal
        visible={Boolean(viewerGroup)}
        group={viewerGroup}
        onClose={() => setViewerGroup(null)}
        onDeleted={(deletedId) => {
          setStatuses((prev) => prev.filter((s) => s.id !== deletedId));
          setViewerGroup((prev) =>
            prev
              ? {
                  ...prev,
                  items: prev.items.filter((s) => s.id !== deletedId),
                }
              : null
          );
        }}
      />

      <MusicPickerModal
        visible={musicOpen}
        onClose={() => setMusicOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 28,
  },
  appHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
    gap: 10,
  },
  pageTitle: {
    fontSize: 34,
    letterSpacing: -0.6,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  pageSubtitle: {
    fontSize: 14,
    marginTop: 4,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  headerActionPill: {
    minHeight: 40,
    paddingHorizontal: 13,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerActionText: {
    fontSize: 13.5,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    marginBottom: 9,
  },
  sectionCaption: {
    fontSize: 12,
    letterSpacing: 0.9,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  sectionLink: {
    fontSize: 13.5,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  statusCard: {
    paddingVertical: 12,
    marginBottom: 20,
  },
  statusList: {
    paddingHorizontal: 12,
    gap: 12,
  },
  statusChip: {
    width: 66,
    alignItems: 'center',
    gap: 6,
  },
  addStatusRing: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusRing: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2.5,
    padding: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusAvatar: {
    width: '100%',
    height: '100%',
    borderRadius: 26,
  },
  statusAvatarFallback: {
    width: '100%',
    height: '100%',
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusInitial: { fontSize: 18, fontFamily: tf.regular },
  statusTextPreview: {
    color: '#FFFFFF',
    fontSize: 10,
    lineHeight: 12,
    textAlign: 'center',
    paddingHorizontal: 4,
    fontFamily: tf.regular,
  },
  statusErrorRow: {
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  statusErrorText: { fontSize: 13, fontFamily: tf.regular },
  statusName: {
    fontSize: 12,
    textAlign: 'center',
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    minHeight: 68,
    gap: 13,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 46,
    height: 46,
    borderRadius: 23,
  },
  avatarText: {
    fontSize: 16,
    fontFamily: tf.bold,
  },
  rowTextWrap: { flex: 1 },
  rowTitle: {
    fontSize: 15,
    lineHeight: 20,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  rowTime: {
    fontSize: 12.5,
    marginTop: 3,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 73,
  },
  emptyCard: {
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyIconBadge: {
    width: 60,
    height: 60,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 17, marginTop: 4, fontFamily: tf.regular },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 8,
    fontFamily: tf.regular,
  },
  emptyCta: {
    minHeight: 44,
    paddingHorizontal: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyCtaText: {
    fontSize: 14.5,
    fontFamily: tf.regular,
  },
});
