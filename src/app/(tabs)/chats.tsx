import { Image } from 'expo-image';
import { type Href, useFocusEffect, useNavigation, useRouter } from 'expo-router';
import {
  Archive,
  ChevronRight,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react-native';
import { memo, useCallback, useLayoutEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  ElegantBackdrop,
  FilterChip,
  GlassSurface,
} from '@/components/GlassUI';
import {
  ChatsSkeletonCard,
  ConnectionErrorState,
} from '@/components/LoadingStates';
import { ScalePressable } from '@/components/ScalePressable';
import {
  archiveChat,
  refreshArchivedChats,
  useArchivedChats,
} from '@/services/archiving';
import { ReadReceiptTicks } from '../../features/chat/components/ReadReceiptTicks';
import {
  ConversationItem,
  OnlineUserItem,
  useChatsDirectory,
} from '../../features/chat/useChatsDirectory';
import { openDirectChannel } from '../../services/stream-chat';
import { useTheme } from '../../theme/useTheme';

const AVATAR_PALETTE = [
  '#E3DEFA',
  '#FFE2E5',
  '#DCF5EA',
  '#E4EEFF',
  '#FCEBD2',
  '#F5E1FF',
];

function getAvatarTint(seed: string, fallback: string): string {
  if (!seed) return fallback;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length] ?? fallback;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'T';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

const UserAvatar = memo(function UserAvatar({
  id,
  name,
  image,
  online,
  size = 52,
  borderColor,
  onlineColor,
  fallbackTint,
}: {
  id: string;
  name: string;
  image: string | null;
  online: boolean;
  size?: number;
  borderColor: string;
  onlineColor: string;
  fallbackTint: string;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = Boolean(image) && !imageFailed;
  const dotSize = Math.max(12, Math.round(size * 0.25));

  return (
    <View style={{ width: size, height: size, position: 'relative' }}>
      <View
        style={[
          styles.avatar,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: getAvatarTint(name, fallbackTint),
          },
        ]}
      >
        {showImage && image ? (
          <Image
            source={{ uri: image }}
            recyclingKey={id}
            contentFit="cover"
            cachePolicy="memory-disk"
            style={{
              width: size,
              height: size,
              borderRadius: size / 2,
            }}
            onError={() => setImageFailed(true)}
          />
        ) : (
          <Text
            style={[
              styles.avatarText,
              { fontSize: Math.max(14, Math.round(size * 0.34)) },
            ]}
          >
            {getInitials(name)}
          </Text>
        )}
      </View>

      {online ? (
        <View
          style={[
            styles.onlineDot,
            {
              width: dotSize,
              height: dotSize,
              borderRadius: dotSize / 2,
              backgroundColor: onlineColor,
              borderColor,
            },
          ]}
        />
      ) : null}
    </View>
  );
});

const OnlineUserChip = memo(function OnlineUserChip({
  user,
  opening,
  onPress,
}: {
  user: OnlineUserItem;
  opening: boolean;
  onPress: (user: OnlineUserItem) => void;
}) {
  const { colors, fonts } = useTheme();

  return (
    <ScalePressable
      style={styles.onlineUserItem}
      scaleTo={0.95}
      onPress={() => onPress(user)}
      disabled={opening}
      accessibilityRole="button"
      accessibilityLabel={`Message ${user.name}`}
    >
      <View style={styles.onlineAvatarWrap}>
        <UserAvatar
          id={user.id}
          name={user.name}
          image={user.image}
          online={user.online}
          size={54}
          borderColor={colors.background}
          onlineColor={colors.online}
          fallbackTint={colors.surfaceStrong}
        />
        {opening ? (
          <View style={styles.avatarSpinnerOverlay}>
            <ActivityIndicator size="small" color={colors.onAccent} />
          </View>
        ) : null}
      </View>

      <Text
        maxFontSizeMultiplier={1.3}
        style={[
          styles.onlineUserName,
          { color: colors.text, fontFamily: fonts.medium },
        ]}
        numberOfLines={1}
      >
        {user.name}
      </Text>
    </ScalePressable>
  );
});

const ConversationRow = memo(function ConversationRow({
  conversation,
  surfaceBg,
  isFirst,
  isLast,
  borderColor,
  radiusPx,
  onPress,
  onLongPress,
}: {
  conversation: ConversationItem;
  surfaceBg: string;
  isFirst: boolean;
  isLast: boolean;
  borderColor: string;
  radiusPx: number;
  onPress: (conversation: ConversationItem) => void;
  onLongPress?: (conversation: ConversationItem) => void;
}) {
  const { colors, fonts } = useTheme();

  return (
    <ScalePressable
      scaleTo={0.985}
      onPress={() => onPress(conversation)}
      onLongPress={() => onLongPress?.(conversation)}
      accessibilityRole="button"
      accessibilityLabel={`Open conversation with ${conversation.name}`}
      style={[
        styles.chatRow,
        {
          backgroundColor: surfaceBg,
          borderColor,
          borderLeftWidth: 1,
          borderRightWidth: 1,
          borderTopWidth: isFirst ? 1 : 0,
          borderBottomWidth: isLast ? 1 : 0,
          borderTopLeftRadius: isFirst ? radiusPx : 0,
          borderTopRightRadius: isFirst ? radiusPx : 0,
          borderBottomLeftRadius: isLast ? radiusPx : 0,
          borderBottomRightRadius: isLast ? radiusPx : 0,
        },
      ]}
    >
      <UserAvatar
        id={conversation.cid}
        name={conversation.name}
        image={conversation.image}
        online={conversation.online}
        size={50}
        borderColor={surfaceBg}
        onlineColor={colors.online}
        fallbackTint={colors.surfaceStrong}
      />

      <View style={styles.chatDetails}>
        <View style={styles.chatTopLine}>
          <Text
            style={[
              styles.chatName,
              { color: colors.text, fontFamily: fonts.bold },
            ]}
            numberOfLines={1}
          >
            {conversation.name}
          </Text>
          {conversation.lastMessageAt ? (
            <Text
              maxFontSizeMultiplier={1.3}
              style={[
                styles.chatTime,
                {
                  color:
                    conversation.unreadCount > 0
                      ? colors.accentText
                      : colors.muted,
                  fontFamily:
                    conversation.unreadCount > 0 ? fonts.semibold : fonts.regular,
                },
              ]}
            >
              {conversation.lastMessageAt}
            </Text>
          ) : null}
        </View>

        <View style={styles.chatBottomLine}>
          <View style={styles.previewRow}>
            {conversation.lastMessageStatus ? (
              <ReadReceiptTicks status={conversation.lastMessageStatus} size={13} />
            ) : null}
            <Text
              style={[
                styles.messagePreview,
                { color: colors.muted, fontFamily: fonts.regular, flex: 1 },
              ]}
              numberOfLines={1}
            >
              {conversation.lastMessage}
            </Text>
          </View>

          {conversation.unreadCount > 0 ? (
            <View
              style={[styles.unreadBadge, { backgroundColor: colors.accent }]}
            >
              <Text
                maxFontSizeMultiplier={1.2}
                style={[
                  styles.unreadText,
                  { color: colors.onAccent, fontFamily: fonts.bold },
                ]}
              >
                {conversation.unreadCount}
              </Text>
            </View>
          ) : null}
        </View>

        {conversation.statusLabel ? (
          <Text
            style={[
              styles.participantStatus,
              {
                color: conversation.online ? colors.onlineText : colors.muted,
                fontFamily: fonts.medium,
              },
            ]}
            numberOfLines={1}
          >
            {conversation.statusLabel}
          </Text>
        ) : null}
      </View>
    </ScalePressable>
  );
});

export default function ChatsScreen() {
  const navigation = useNavigation();
  const router = useRouter();
  const { isDark, isGlassTheme, colors, glass, fonts, radius } = useTheme();

  const [search, setSearch] = useState('');
  const [chatFilter, setChatFilter] = useState<'all' | 'unread' | 'groups'>(
    'all'
  );
  const [openingUserId, setOpeningUserId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const { archivedCids } = useArchivedChats();

  useFocusEffect(
    useCallback(() => {
      void refreshArchivedChats();
    }, [])
  );

  const archivedSet = useMemo(() => new Set(archivedCids), [archivedCids]);

  const {
    discoveredUsersCount,
    onlineUsers,
    conversations,
    loading,
    refreshing,
    error,
    refresh,
  } = useChatsDirectory();

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
  }, [navigation]);

  const trimmedQuery = search.trim().toLowerCase();

  const filteredOnlineUsers = useMemo(() => {
    if (!trimmedQuery) return onlineUsers;
    return onlineUsers.filter((user) =>
      user.name.toLowerCase().includes(trimmedQuery)
    );
  }, [onlineUsers, trimmedQuery]);

  const activeConversations = useMemo(
    () => conversations.filter((item) => !archivedSet.has(item.cid)),
    [archivedSet, conversations]
  );

  const archivedCount = useMemo(
    () => conversations.filter((item) => archivedSet.has(item.cid)).length,
    [archivedSet, conversations]
  );

  const filteredConversations = useMemo(() => {
    const filterApplied = activeConversations.filter((item) => {
      if (chatFilter === 'unread') return item.unreadCount > 0;
      if (chatFilter === 'groups') return !item.otherUserId;
      return true;
    });

    if (!trimmedQuery) return filterApplied;
    return filterApplied.filter((item) =>
      `${item.name} ${item.lastMessage}`.toLowerCase().includes(trimmedQuery)
    );
  }, [activeConversations, chatFilter, trimmedQuery]);

  const handlePromptArchive = useCallback((conversation: ConversationItem) => {
    Alert.alert(
      conversation.name,
      'Move this conversation to Archived chats?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Archive',
          onPress: () => {
            void archiveChat(conversation.cid).catch(() => {});
          },
        },
      ]
    );
  }, []);

  const handleOpenOnlineUser = useCallback(
    async (user: OnlineUserItem) => {
      if (openingUserId) return;

      setOpeningUserId(user.id);
      setActionError(null);

      try {
        const { channelId } = await openDirectChannel(user.id);
        router.push({
          pathname: '/chat/[id]',
          params: {
            id: channelId,
            name: user.name,
            peerId: user.id,
          },
        });
      } catch (err) {
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'Could not open conversation';
        setActionError(message);
      } finally {
        setOpeningUserId(null);
      }
    },
    [openingUserId, router]
  );

  const handleOpenConversation = useCallback(
    (conversation: ConversationItem) => {
      router.push({
        pathname: '/chat/[id]',
        params: {
          id: conversation.id,
          name: conversation.name,
          isGroup: conversation.otherUserId ? '0' : '1',
          ...(conversation.otherUserId
            ? { peerId: conversation.otherUserId }
            : {}),
        },
      });
    },
    [router]
  );

  const displayError = actionError ?? error;
  const cardSurface = isGlassTheme ? glass.cardBg : colors.surface;
  const cardBorder = isGlassTheme ? glass.border : colors.line;
  const showFullError =
    Boolean(displayError) &&
    !loading &&
    conversations.length === 0 &&
    onlineUsers.length === 0;

  const listHeader = (
    <View>
      {/* TOP HEADER */}
      <View style={styles.appHeader}>
        <Text
          style={[
            styles.pageTitle,
            { color: colors.text, fontFamily: fonts.bold },
          ]}
        >
          Chats
        </Text>

        <View style={styles.headerActions}>
          <ScalePressable
            onPress={() => router.push('/ai' as Href)}
            scaleTo={0.95}
            style={[
              styles.headerActionBtn,
              {
                backgroundColor: isGlassTheme ? glass.pillBg : colors.accentSoft,
                borderColor: cardBorder,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Open Texalo AI"
          >
            <Sparkles size={15} color={colors.accentText} strokeWidth={2.1} />
            <Text
              maxFontSizeMultiplier={1.3}
              style={[
                styles.headerActionText,
                { color: colors.accentText, fontFamily: fonts.semibold },
              ]}
            >
              Texalo AI
            </Text>
          </ScalePressable>

          <ScalePressable
            onPress={() => router.push('/groups/create')}
            scaleTo={0.95}
            style={[
              styles.headerActionBtn,
              {
                backgroundColor: colors.accent,
                borderColor: colors.accent,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="New group chat"
          >
            <Plus size={16} color={colors.onAccent} strokeWidth={2.4} />
            <Text
              maxFontSizeMultiplier={1.3}
              style={[
                styles.headerActionText,
                { color: colors.onAccent, fontFamily: fonts.semibold },
              ]}
            >
              Group
            </Text>
          </ScalePressable>
        </View>
      </View>

      {/* SEARCH BAR */}
      <View
        style={[
          styles.searchContainer,
          {
            backgroundColor: cardSurface,
            borderColor: cardBorder,
            borderRadius: radius.md,
          },
        ]}
      >
        <Search size={17} color={colors.muted} />
        <TextInput
          style={[
            styles.searchInput,
            { color: colors.text, fontFamily: fonts.regular },
          ]}
          placeholder="Search people or messages"
          placeholderTextColor={colors.muted}
          value={search}
          onChangeText={setSearch}
          returnKeyType="search"
        />
        {search.length > 0 ? (
          <ScalePressable
            onPress={() => setSearch('')}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            style={styles.clearSearchBtn}
          >
            <X size={16} color={colors.muted} strokeWidth={2.2} />
          </ScalePressable>
        ) : null}
      </View>

      {/* FILTER BAR */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterChipsRow}
      >
        <FilterChip
          label="All"
          selected={chatFilter === 'all'}
          onPress={() => setChatFilter('all')}
        />
        <FilterChip
          label="Unread"
          selected={chatFilter === 'unread'}
          onPress={() => setChatFilter('unread')}
        />
        <FilterChip
          label="Groups"
          selected={chatFilter === 'groups'}
          onPress={() => setChatFilter('groups')}
        />
      </ScrollView>

      {/* ARCHIVED BANNER */}
      <ScalePressable
        onPress={() => router.push('/chats/archived')}
        scaleTo={0.985}
        style={[
          styles.archivedRow,
          {
            backgroundColor: cardSurface,
            borderColor: cardBorder,
            borderRadius: radius.md,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel="Open archived chats"
      >
        <Archive size={17} color={colors.accentText} strokeWidth={2} />
        <Text
          style={[
            styles.archivedLabel,
            { color: colors.text, fontFamily: fonts.semibold },
          ]}
        >
          Archived
        </Text>
        {archivedCount > 0 ? (
          <Text
            maxFontSizeMultiplier={1.3}
            style={[
              styles.archivedCount,
              { color: colors.accentText, fontFamily: fonts.semibold },
            ]}
          >
            {archivedCount}
          </Text>
        ) : null}
        <ChevronRight size={16} color={colors.muted} />
      </ScalePressable>

      {/* INLINE ERROR BANNER */}
      {displayError && !showFullError ? (
        <View
          style={[
            styles.errorBanner,
            {
              backgroundColor: cardSurface,
              borderColor: colors.danger,
              borderRadius: radius.md,
            },
          ]}
        >
          <Text
            style={[
              styles.errorBannerText,
              { color: colors.danger, fontFamily: fonts.medium },
            ]}
            numberOfLines={2}
          >
            {displayError}
          </Text>
          <ScalePressable
            onPress={() => {
              setActionError(null);
              void refresh();
            }}
          >
            <Text
              maxFontSizeMultiplier={1.3}
              style={[
                styles.retryLink,
                { color: colors.accentText, fontFamily: fonts.bold },
              ]}
            >
              Retry
            </Text>
          </ScalePressable>
        </View>
      ) : null}

      {/* ONLINE STRIP */}
      {!showFullError ? (
        <View style={styles.section}>
          <Text
            style={[
              styles.sectionTitle,
              { color: colors.muted, fontFamily: fonts.semibold },
            ]}
          >
            {onlineUsers.length > 0
              ? `ONLINE (${filteredOnlineUsers.length})`
              : 'ONLINE'}
          </Text>

          {loading && onlineUsers.length === 0 ? (
            <GlassSurface borderRadius={radius.md} style={styles.inlineStateCard} elevated={false}>
              <ActivityIndicator size="small" color={colors.accentText} />
              <Text style={[styles.inlineStateText, { color: colors.muted }]}>
                Checking online users...
              </Text>
            </GlassSurface>
          ) : filteredOnlineUsers.length > 0 ? (
            <FlatList
              horizontal
              data={filteredOnlineUsers}
              keyExtractor={(item) => item.id}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.onlineListContent}
              renderItem={({ item }) => (
                <OnlineUserChip
                  user={item}
                  opening={openingUserId === item.id}
                  onPress={handleOpenOnlineUser}
                />
              )}
            />
          ) : (
            <GlassSurface borderRadius={radius.md} style={styles.inlineStateCard} elevated={false}>
              <Text style={[styles.inlineStateText, { color: colors.muted }]}>
                {trimmedQuery && onlineUsers.length > 0
                  ? `No online users match "${search.trim()}".`
                  : 'No other users online right now.'}
              </Text>
            </GlassSurface>
          )}
        </View>
      ) : null}

      {!showFullError ? (
        <Text
          style={[
            styles.sectionTitle,
            { color: colors.muted, fontFamily: fonts.semibold },
          ]}
        >
          MESSAGES
        </Text>
      ) : null}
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
        data={showFullError ? [] : loading && conversations.length === 0 ? [] : filteredConversations}
        keyExtractor={(item) => item.cid}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
        ListHeaderComponent={listHeader}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setActionError(null);
              void refresh();
              void refreshArchivedChats();
            }}
            tintColor={colors.accentText}
          />
        }
        ItemSeparatorComponent={() => (
          <View
            style={{
              backgroundColor: cardSurface,
              borderLeftWidth: 1,
              borderRightWidth: 1,
              borderColor: cardBorder,
            }}
          >
            <View
              style={[styles.separator, { backgroundColor: colors.line }]}
            />
          </View>
        )}
        renderItem={({ item, index }) => (
          <ConversationRow
            conversation={item}
            surfaceBg={cardSurface}
            borderColor={cardBorder}
            radiusPx={radius.card}
            isFirst={index === 0}
            isLast={index === filteredConversations.length - 1}
            onPress={handleOpenConversation}
            onLongPress={handlePromptArchive}
          />
        )}
        ListEmptyComponent={() => {
          if (showFullError) {
            return (
              <ConnectionErrorState
                title="Could not load chats"
                subtitle={displayError ?? 'Check your connection and retry.'}
                retrying={refreshing}
                onRetry={() => {
                  setActionError(null);
                  void refresh();
                }}
              />
            );
          }

          if (loading && conversations.length === 0) {
            return <ChatsSkeletonCard rows={5} />;
          }

          return (
            <GlassSurface borderRadius={radius.card} style={styles.emptyCard} elevated={false}>
              <Text
                style={[
                  styles.emptyTitle,
                  { color: colors.text, fontFamily: fonts.bold },
                ]}
              >
                {trimmedQuery
                  ? 'No conversations found'
                  : chatFilter === 'unread'
                    ? 'No unread messages'
                    : chatFilter === 'groups'
                      ? 'No group conversations yet'
                      : 'No conversations yet'}
              </Text>

              <Text
                style={[
                  styles.emptySubtitle,
                  { color: colors.muted, fontFamily: fonts.regular },
                ]}
              >
                {trimmedQuery
                  ? 'Try searching for another name or message.'
                  : onlineUsers.length > 0
                    ? 'Tap an online user above to start a chat.'
                    : discoveredUsersCount > 0
                      ? 'Registered contacts are currently offline.'
                      : 'Pull down to refresh when other users join Textlio.'}
              </Text>
            </GlassSurface>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 28,
  },
  appHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
    gap: 10,
  },
  pageTitle: {
    fontSize: 30,
    letterSpacing: -0.7,
    includeFontPadding: false,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerActionBtn: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerActionText: {
    fontSize: 13.5,
    includeFontPadding: false,
  },
  searchContainer: {
    height: 44,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    marginBottom: 12,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 0,
    includeFontPadding: false,
  },
  clearSearchBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 12,
  },
  archivedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 14,
    minHeight: 46,
    gap: 11,
    marginBottom: 16,
  },
  archivedLabel: {
    flex: 1,
    fontSize: 15,
    includeFontPadding: false,
  },
  archivedCount: {
    fontSize: 13.5,
    includeFontPadding: false,
  },
  errorBanner: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
  },
  retryLink: {
    fontSize: 13,
  },
  section: {
    marginBottom: 18,
  },
  sectionTitle: {
    fontSize: 12,
    letterSpacing: 0.9,
    marginLeft: 2,
    marginBottom: 10,
    includeFontPadding: false,
  },
  onlineListContent: {
    paddingVertical: 2,
    gap: 12,
  },
  onlineUserItem: {
    width: 68,
    alignItems: 'center',
    gap: 6,
  },
  onlineAvatarWrap: {
    position: 'relative',
  },
  avatarSpinnerOverlay: {
    ...StyleSheet.absoluteFill,
    borderRadius: 27,
    backgroundColor: 'rgba(30, 27, 46, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  onlineUserName: {
    fontSize: 12,
    textAlign: 'center',
    includeFontPadding: false,
  },
  inlineStateCard: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  inlineStateText: {
    fontSize: 13,
  },
  chatRow: {
    minHeight: 74,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 12,
  },
  avatar: {
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
    overflow: 'hidden',
  },
  avatarText: {
    color: '#1E1B2E',
    fontWeight: '700',
  },
  onlineDot: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    borderWidth: 2.2,
  },
  chatDetails: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    gap: 3,
  },
  chatTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chatName: {
    fontSize: 15.5,
    flex: 1,
    includeFontPadding: false,
  },
  chatBottomLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flex: 1,
    minWidth: 0,
  },
  messagePreview: {
    fontSize: 13.5,
    includeFontPadding: false,
  },
  participantStatus: {
    fontSize: 12,
    includeFontPadding: false,
  },
  chatTime: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadText: {
    fontSize: 11.5,
    includeFontPadding: false,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 76,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 20,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
  },
  emptySubtitle: {
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 19,
  },
});
