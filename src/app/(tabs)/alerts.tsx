import { Image } from 'expo-image';
import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { Bell, ChevronRight, Play, Plus } from 'lucide-react-native';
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
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Channel } from 'stream-chat';

import { ElegantBackdrop } from '@/components/GlassUI';
import {
  ChatsSkeletonCard,
  ConnectionErrorState,
} from '@/components/LoadingStates';
import { ScalePressable } from '@/components/ScalePressable';
import { parseStreamTimestampMs } from '@/features/chat/presenceUtils';
import { type ChatReminder, fetchMyReminders } from '@/features/chat/remindersService';
import { StatusComposerModal } from '@/features/status/StatusComposerModal';
import { StatusViewerModal } from '@/features/status/StatusViewerModal';
import { loadSeenStatusIds, saveSeenStatusIds } from '@/features/status/statusSeen';
import {
  type UserStatusGroup,
  type UserStatusItem,
  fetchActiveStatuses,
  formatStatusAge,
  groupStatusesByUser,
} from '@/features/status/statusService';
import { authClient } from '@/services/auth-client';
import {
  getChatClient,
  useStreamChatConnectionState,
} from '@/services/stream-chat';
import { getAvatarColors, getInitials } from '@/theme/avatarTints';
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
}: {
  id: string;
  name: string;
  image: string | null;
}) {
  const [failed, setFailed] = useState(false);
  const { isDark, fonts } = useTheme();
  const tint = getAvatarColors(name || id, isDark);
  const initials = getInitials(name || 'T');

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
  const { isDark, isGlassTheme, colors, glass, fonts } = useTheme();
  const chatState = useStreamChatConnectionState();

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [statuses, setStatuses] = useState<UserStatusItem[]>([]);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [viewerGroup, setViewerGroup] = useState<UserStatusGroup | null>(null);
  const [seenIds, setSeenIds] = useState<Set<string>>(() => new Set());
  const [reminders, setReminders] = useState<ChatReminder[]>([]);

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

  const loadReminders = useCallback(async () => {
    try {
      const list = await fetchMyReminders();
      const cutoff = Date.now() - 60 * 60 * 1000;
      setReminders(
        list
          .filter((r) => !r.completed && Date.parse(r.remindAt) >= cutoff)
          .sort((x, y) => Date.parse(x.remindAt) - Date.parse(y.remindAt))
      );
    } catch {
      // Reminders are optional on this screen; keep what we had.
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
      void loadReminders();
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
    }, [chatState.error, chatState.status, loadNotifications, loadReminders, loadStatuses])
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

  useEffect(() => {
    void loadSeenStatusIds().then(setSeenIds);
  }, []);

  const handleStatusSeen = useCallback((statusId: string) => {
    setSeenIds((prev) => {
      if (prev.has(statusId)) return prev;
      const next = new Set(prev).add(statusId);
      void saveSeenStatusIds(next);
      return next;
    });
  }, []);

  // From the login, not the chat connection, which may still be starting.
  const { data: session } = authClient.useSession();
  const myUserId = session?.user.id ?? chatState.userId;
  const statusGroups = useMemo(
    () => groupStatusesByUser(statuses, myUserId),
    [myUserId, statuses]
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
  const surfaceColor = isGlassTheme ? glass.cardBg : colors.surface;

  const upcomingReminders = useMemo(() => reminders.slice(0, 3), [reminders]);

  const renderStatusCard = (group: UserStatusGroup) => {
    const latest = group.items[0];
    const tint = getAvatarColors(group.userName || group.userId, isDark);
    const isImage = latest?.mediaType === 'image' && Boolean(latest.mediaUrl);
    const isText = latest?.mediaType === 'text';
    const cardBg = isText && latest?.bgColor ? latest.bgColor : tint.bg;
    const onCard = isImage || (isText && latest?.bgColor) ? '#FFFFFF' : tint.fg;
    const subOnCard = isImage || (isText && latest?.bgColor) ? 'rgba(255,255,255,0.82)' : tint.fg;
    const name = group.isMine ? 'My status' : group.userName.split(' ')[0];
    const isVideo = latest?.mediaType === 'video';
    const seen = !group.isMine && group.items.every((item) => seenIds.has(item.id));
    const when = !latest ? '' : seen ? 'Seen' : formatStatusAge(latest.createdAt);

    return (
      <ScalePressable
        key={group.userId}
        onPress={() => setViewerGroup(group)}
        scaleTo={0.96}
        accessibilityRole="button"
        accessibilityLabel={`View status from ${name}, ${when}`}
        style={[styles.statusCard, { backgroundColor: cardBg }]}
      >
        {isImage && latest?.mediaUrl ? (
          <>
            <Image
              source={{ uri: latest.mediaUrl }}
              recyclingKey={latest.id}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={150}
            />
            <View style={[StyleSheet.absoluteFill, styles.statusScrim]} />
          </>
        ) : null}

        <View style={[styles.statusRing, { borderColor: seen ? 'rgba(17,17,22,0.22)' : colors.accent }]}>
          <View style={[styles.statusRingInner, { backgroundColor: '#FFFFFF' }]}>
            {group.userImage ? (
              <Image
                source={{ uri: group.userImage }}
                recyclingKey={group.userId}
                style={styles.statusRingImage}
                contentFit="cover"
                cachePolicy="memory-disk"
              />
            ) : (
              <Text style={[styles.statusRingText, { color: tint.fg, fontFamily: fonts.bold }]}>
                {getInitials(group.userName || 'S')}
              </Text>
            )}
          </View>
        </View>

        {isText && latest?.textContent ? (
          <Text
            numberOfLines={3}
            style={[styles.statusQuote, { color: onCard, fontFamily: fonts.displaySemibold }]}
          >
            {latest.textContent}
          </Text>
        ) : isVideo ? (
          <View style={[styles.statusPlay, { backgroundColor: colors.ink }]}>
            <Play size={22} color={colors.onInk} fill={colors.onInk} strokeWidth={2} />
          </View>
        ) : null}

        <View>
          <Text numberOfLines={1} style={[styles.statusName, { color: onCard, fontFamily: fonts.semibold }]}>
            {name}
          </Text>
          <Text numberOfLines={1} style={[styles.statusWhen, { color: subOnCard, fontFamily: fonts.regular }]}>
            {when}
          </Text>
        </View>
      </ScalePressable>
    );
  };

  const listHeader = (
    <View>
      <View style={styles.appHeader}>
        <Text
          accessibilityRole="header"
          style={[styles.pageTitle, { color: colors.text, fontFamily: fonts.display }]}
        >
          Alerts
        </Text>
        <ScalePressable
          disabled={!hasUnread || markingAll}
          onPress={() => {
            void handleMarkAllRead();
          }}
          scaleTo={0.95}
          accessibilityRole="button"
          accessibilityLabel="Mark all notifications read"
          accessibilityState={{ disabled: !hasUnread || markingAll }}
          style={[
            styles.markAllBtn,
            { backgroundColor: surfaceColor, opacity: hasUnread ? 1 : 0.6 },
          ]}
        >
          <Text style={[styles.markAllText, { color: colors.text, fontFamily: fonts.semibold }]}>
            {markingAll ? 'Updating…' : 'Mark all read'}
          </Text>
        </ScalePressable>
      </View>

      {/* STATUS */}
      <Text style={[styles.sectionCaption, { color: colors.muted, fontFamily: fonts.semibold }]}>
        STATUS
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.statusList}
      >
        <ScalePressable
          onPress={() => setComposerOpen(true)}
          scaleTo={0.96}
          accessibilityRole="button"
          accessibilityLabel="Add status: text, photo or video"
          style={[styles.statusCard, { backgroundColor: colors.ink }]}
        >
          <View style={[styles.addStatusIcon, { backgroundColor: colors.spark }]}>
            <Plus size={18} color={colors.onSpark} strokeWidth={2.2} />
          </View>
          <View style={{ gap: 2 }}>
            <Text style={[styles.addStatusTitle, { color: colors.onInk, fontFamily: fonts.semibold }]}>
              Add status
            </Text>
            <Text
              style={[
                styles.addStatusSub,
                { color: isDark ? '#55555F' : '#B8B8C4', fontFamily: fonts.regular },
              ]}
            >
              Text, photo, video
            </Text>
          </View>
        </ScalePressable>
        {statusGroups.map(renderStatusCard)}
      </ScrollView>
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

      {/* REMINDERS */}
      {upcomingReminders.length > 0 ? (
        <>
          <Text style={[styles.sectionCaption, { color: colors.muted, fontFamily: fonts.semibold }]}>
            REMINDERS
          </Text>
          <View style={styles.reminderList}>
            {upcomingReminders.map((r) => {
              const d = new Date(r.remindAt);
              const day = d.toLocaleDateString(undefined, { weekday: 'short' }).toUpperCase();
              const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
              return (
                <ScalePressable
                  key={r.id}
                  onPress={() =>
                    router.push({ pathname: '/chat/[id]', params: { id: r.channelCid } })
                  }
                  scaleTo={0.985}
                  accessibilityRole="button"
                  accessibilityLabel={`${r.title}, ${day} ${d.getDate()} at ${time}`}
                  style={[styles.reminderCard, { backgroundColor: surfaceColor }]}
                >
                  <View style={[styles.reminderDate, { backgroundColor: colors.spark }]}>
                    <Text style={[styles.reminderDay, { color: colors.onSpark, fontFamily: fonts.semibold }]}>
                      {day}
                    </Text>
                    <Text style={[styles.reminderNum, { color: colors.onSpark, fontFamily: fonts.display }]}>
                      {d.getDate()}
                    </Text>
                  </View>
                  <View style={styles.reminderText}>
                    <Text
                      numberOfLines={1}
                      style={[styles.reminderTitle, { color: colors.text, fontFamily: fonts.semibold }]}
                    >
                      {r.title}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.reminderSub, { color: colors.muted, fontFamily: fonts.regular }]}
                    >
                      {r.notes ? `${time} · ${r.notes}` : time}
                    </Text>
                  </View>
                  <View style={[styles.reminderGo, { backgroundColor: colors.background }]}>
                    <ChevronRight size={18} color={colors.text} strokeWidth={2} />
                  </View>
                </ScalePressable>
              );
            })}
          </View>
        </>
      ) : null}

      {/* ACTIVITY */}
      <Text style={[styles.sectionCaption, { color: colors.muted, fontFamily: fonts.semibold }]}>
        ACTIVITY
      </Text>
    </View>
  );

  const data = loading && items.length === 0 ? [] : error && items.length === 0 ? [] : items;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={['top']}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <ElegantBackdrop />

      <FlatList
        data={data}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        ListHeaderComponent={listHeader}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              void loadStatuses();
              void loadReminders();
              void loadNotifications(true);
            }}
            tintColor={colors.accentText}
          />
        }
        renderItem={({ item, index }) => {
          const isFirst = index === 0;
          const isLast = index === data.length - 1;
          return (
            <View
              style={{
                backgroundColor: surfaceColor,
                marginHorizontal: 12,
                borderTopLeftRadius: isFirst ? 28 : 0,
                borderTopRightRadius: isFirst ? 28 : 0,
                borderBottomLeftRadius: isLast ? 28 : 0,
                borderBottomRightRadius: isLast ? 28 : 0,
                paddingTop: isFirst ? 6 : 0,
                paddingBottom: isLast ? 6 : 0,
              }}
            >
              <ScalePressable
                scaleTo={0.985}
                onPress={() => {
                  void handleOpenItem(item);
                }}
                accessibilityRole="button"
                accessibilityLabel={`${item.title}${item.unread ? ', unread' : ''}`}
                style={styles.row}
              >
                <NotificationAvatar id={item.id} name={item.avatarName} image={item.avatarImage} />
                <View style={styles.rowTextWrap}>
                  <Text
                    numberOfLines={2}
                    style={[
                      styles.rowTitle,
                      { color: colors.text, fontFamily: item.unread ? fonts.semibold : fonts.regular },
                    ]}
                  >
                    {item.title}
                  </Text>
                  {item.timeLabel ? (
                    <Text
                      numberOfLines={1}
                      style={[styles.rowTime, { color: colors.muted, fontFamily: fonts.regular }]}
                    >
                      {item.timeLabel}
                    </Text>
                  ) : null}
                </View>
                {item.unread ? (
                  <View style={[styles.unreadDot, { backgroundColor: colors.accent }]} />
                ) : null}
              </ScalePressable>
            </View>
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
            <View style={[styles.emptyCard, { backgroundColor: surfaceColor }]}>
              <Bell size={26} color={colors.accentText} strokeWidth={2} />
              <Text style={[styles.emptyTitle, { color: colors.text, fontFamily: fonts.bold }]}>
                No activity yet
              </Text>
              <Text style={[styles.emptySubtitle, { color: colors.muted, fontFamily: fonts.regular }]}>
                New messages and group activity will appear here.
              </Text>
            </View>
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
        onFinished={() => {
          // Roll on to the next person, as long as this one was not your own.
          const at = statusGroups.findIndex((g) => g.userId === viewerGroup?.userId);
          const next = viewerGroup?.isMine || at < 0 ? null : statusGroups[at + 1];
          setViewerGroup(next ?? null);
        }}
        onSeen={handleStatusSeen}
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  scrollContent: {
    paddingTop: 14,
    paddingBottom: 120,
  },
  appHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  pageTitle: {
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: -0.7,
    includeFontPadding: false,
    fontFamily: tf.display,
  },
  markAllBtn: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markAllText: {
    fontSize: 13,
    includeFontPadding: false,
    fontFamily: tf.semibold,
  },
  sectionCaption: {
    fontSize: 13,
    letterSpacing: 0.5,
    marginTop: 22,
    marginBottom: 10,
    marginHorizontal: 20,
    includeFontPadding: false,
    fontFamily: tf.semibold,
  },
  statusList: {
    gap: 10,
    paddingHorizontal: 20,
  },
  statusCard: {
    width: 108,
    height: 164,
    borderRadius: 22,
    padding: 12,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  statusScrim: {
    backgroundColor: 'rgba(17,17,22,0.32)',
  },
  addStatusIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addStatusTitle: {
    fontSize: 14,
    includeFontPadding: false,
    fontFamily: tf.semibold,
  },
  addStatusSub: {
    fontSize: 11,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  statusRing: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    padding: 2,
  },
  statusRingInner: {
    flex: 1,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  statusRingImage: {
    width: '100%',
    height: '100%',
  },
  statusRingText: {
    fontSize: 10,
    includeFontPadding: false,
    fontFamily: tf.bold,
  },
  statusQuote: {
    fontSize: 15,
    lineHeight: 19,
    includeFontPadding: false,
    fontFamily: tf.displaySemibold,
  },
  statusPlay: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusName: {
    fontSize: 13,
    includeFontPadding: false,
    fontFamily: tf.semibold,
  },
  statusWhen: {
    fontSize: 11,
    marginTop: 1,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  statusErrorRow: {
    marginTop: 10,
    marginHorizontal: 20,
    minHeight: 32,
    justifyContent: 'center',
  },
  statusErrorText: { fontSize: 13, fontFamily: tf.regular },
  reminderList: {
    gap: 10,
    marginHorizontal: 16,
  },
  reminderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 24,
  },
  reminderDate: {
    width: 52,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reminderDay: {
    fontSize: 11,
    includeFontPadding: false,
    fontFamily: tf.semibold,
  },
  reminderNum: {
    fontSize: 20,
    lineHeight: 22,
    includeFontPadding: false,
    fontFamily: tf.display,
  },
  reminderText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  reminderTitle: {
    fontSize: 15,
    includeFontPadding: false,
    fontFamily: tf.semibold,
  },
  reminderSub: {
    fontSize: 13,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  reminderGo: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
    minHeight: 62,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 42,
    height: 42,
    borderRadius: 21,
  },
  avatarText: {
    fontSize: 14,
    fontFamily: tf.semibold,
  },
  rowTextWrap: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: {
    fontSize: 14,
    lineHeight: 19,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  rowTime: {
    fontSize: 12,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  unreadDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  emptyCard: {
    marginHorizontal: 12,
    borderRadius: 28,
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 24,
    gap: 8,
  },
  emptyTitle: { fontSize: 17, marginTop: 4, fontFamily: tf.bold },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    fontFamily: tf.regular,
  },
});
