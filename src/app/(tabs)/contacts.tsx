import { Image } from 'expo-image';
import { type Href, useFocusEffect, useNavigation, useRouter } from 'expo-router';
import {
  ChevronRight,
  Plus,
  Search,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react-native';
import {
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
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  ElegantBackdrop,
  GlassSurface,
} from '@/components/GlassUI';
import {
  ChatsSkeletonCard,
  ConnectionErrorState,
} from '@/components/LoadingStates';
import { ScalePressable } from '@/components/ScalePressable';
import {
  formatLastSeenStatus,
  parseStreamTimestampMs,
} from '@/features/chat/presenceUtils';
import {
  type DiscoveredUser,
  fetchDiscoveredUsers,
  getChatClient,
  useStreamChatConnectionState,
} from '@/services/stream-chat';
import { getAvatarColors } from '@/theme/avatarTints';
import { useTheme } from '@/theme/useTheme';
import { fonts as tf } from '@/theme/tokens';

interface ContactEntry {
  id: string;
  name: string;
  username?: string | null;
  image: string | null;
  online: boolean;
  lastActiveMs: number | null;
  statusLabel: string;
}

export default function ContactsScreen() {
  const navigation = useNavigation();
  const router = useRouter();
  const { colors, glass, isDark, isGlassTheme, fonts, radius } = useTheme();
  const chatState = useStreamChatConnectionState();

  const [users, setUsers] = useState<DiscoveredUser[]>([]);
  const [presenceMap, setPresenceMap] = useState<
    Record<string, { online: boolean; lastActiveMs: number | null }>
  >({});
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
  }, [navigation]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => clearInterval(timer);
  }, []);

  const loadContacts = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const discovered = await fetchDiscoveredUsers({ query: '', limit: 100 });
      setUsers(discovered);

      const client = getChatClient();
      if (client?.userID && discovered.length > 0) {
        try {
          const res = await client.queryUsers({
            payload: {
              filter_conditions: { id: { $in: discovered.map((u) => u.id) } },
              presence: true,
              limit: discovered.length,
            },
          });
          const nextMap: Record<
            string,
            { online: boolean; lastActiveMs: number | null }
          > = {};
          for (const u of res.users) {
            nextMap[u.id] = {
              online: Boolean(u.online),
              lastActiveMs: parseStreamTimestampMs(u.last_active),
            };
          }
          setPresenceMap(nextMap);
        } catch {
          // Presence optional if offline.
        }
      }
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not load contacts.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadContacts(false);
    }, [loadContacts])
  );

  useEffect(() => {
    const client = getChatClient();
    if (!client?.userID) return;

    const sub = client.on('user.presence.changed', (event) => {
      const uid = event.user?.id;
      if (!uid) return;
      setPresenceMap((prev) => ({
        ...prev,
        [uid]: {
          online: Boolean(event.user?.online),
          lastActiveMs: parseStreamTimestampMs(event.user?.last_active),
        },
      }));
    });

    return () => {
      sub.unsubscribe();
    };
  }, [chatState.status]);

  const contacts = useMemo<ContactEntry[]>(() => {
    const q = search.trim().replace(/^@/, '').toLowerCase();
    return users
      .filter((u) =>
        q
          ? u.name.toLowerCase().includes(q) ||
            (u.username ? u.username.toLowerCase().includes(q) : false)
          : true
      )
      .map((u) => {
        const presence = presenceMap[u.id];
        const online = Boolean(presence?.online);
        const lastActiveMs = presence?.lastActiveMs ?? null;
        return {
          id: u.id,
          name: u.name,
          username: u.username ?? null,
          image: u.image,
          online,
          lastActiveMs,
          statusLabel: formatLastSeenStatus({
            online,
            lastActiveMs,
            nowMs,
          }).label,
        };
      })
      .sort((a, b) => Number(b.online) - Number(a.online));
  }, [nowMs, presenceMap, search, users]);

  const surfaceColor = isGlassTheme ? glass.cardBg : colors.surface;
  const borderColor = isGlassTheme ? glass.border : colors.line;

  const listHeader = (
    <View>
      <View style={styles.headerRow}>
        <Text
          style={[
            styles.title,
            { color: colors.text, fontFamily: fonts.display },
          ]}
        >
          Contacts
        </Text>

        <ScalePressable
          onPress={() => router.push('/contacts/add')}
          scaleTo={0.95}
          accessibilityRole="button"
          accessibilityLabel="Add contact"
          style={[
            styles.addBtn,
            {
              backgroundColor: colors.accent,
            },
          ]}
        >
          <Plus size={16} color={colors.onAccent} strokeWidth={2.4} />
          <Text
            maxFontSizeMultiplier={1.3}
            style={[
              styles.addBtnText,
              { color: colors.onAccent, fontFamily: fonts.bold },
            ]}
          >
            Add
          </Text>
        </ScalePressable>
      </View>

      <View
        style={[
          styles.searchBox,
          {
            backgroundColor: surfaceColor,
            borderColor,
            borderRadius: radius.md,
          },
        ]}
      >
        <Search size={17} color={colors.muted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search name or @username"
          placeholderTextColor={colors.muted}
          style={[
            styles.searchInput,
            { color: colors.text, fontFamily: fonts.regular },
          ]}
        />
        {search.length > 0 ? (
          <ScalePressable
            onPress={() => setSearch('')}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            style={styles.clearBtn}
          >
            <X size={16} color={colors.muted} />
          </ScalePressable>
        ) : null}
      </View>

      {/* INSET GROUPED QUICK ACTIONS */}
      <GlassSurface style={styles.groupCard} borderRadius={radius.card} elevated={false}>
        <ScalePressable
          onPress={() => router.push('/ai' as Href)}
          scaleTo={0.985}
          style={styles.actionRow}
          accessibilityRole="button"
          accessibilityLabel="Open Texalo AI"
        >
          <Sparkles size={19} color={colors.accentText} strokeWidth={2} />
          <View style={styles.rowTextWrap}>
            <Text
              style={[
                styles.rowName,
                { color: colors.text, fontFamily: fonts.semibold },
              ]}
            >
              Texalo AI
            </Text>
            <Text
              style={[
                styles.rowSub,
                { color: colors.muted, fontFamily: fonts.regular },
              ]}
            >
              Chat, write, study & generate images or videos
            </Text>
          </View>
          <ChevronRight size={17} color={colors.muted} />
        </ScalePressable>

        <View style={[styles.dividerAction, { backgroundColor: colors.line }]} />

        <ScalePressable
          onPress={() => router.push('/groups/create')}
          scaleTo={0.985}
          style={styles.actionRow}
          accessibilityRole="button"
          accessibilityLabel="Create new group"
        >
          <Users size={19} color={colors.accentText} strokeWidth={2} />
          <View style={styles.rowTextWrap}>
            <Text
              style={[
                styles.rowName,
                { color: colors.text, fontFamily: fonts.semibold },
              ]}
            >
              New group
            </Text>
            <Text
              style={[
                styles.rowSub,
                { color: colors.muted, fontFamily: fonts.regular },
              ]}
            >
              Start a group conversation or call
            </Text>
          </View>
          <ChevronRight size={17} color={colors.muted} />
        </ScalePressable>
      </GlassSurface>

      {contacts.length > 0 ? (
        <Text
          style={[
            styles.sectionLabel,
            { color: colors.muted, fontFamily: fonts.semibold },
          ]}
        >
          PEOPLE ({contacts.length})
        </Text>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <ElegantBackdrop />

      <FlatList
        data={
          loading && users.length === 0
            ? []
            : error && users.length === 0
              ? []
              : contacts
        }
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scroll}
        ListHeaderComponent={listHeader}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              void loadContacts(true);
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
        renderItem={({ item: person, index }) => {
          const isFirst = index === 0;
          const isLast = index === contacts.length - 1;
          return (
            <ScalePressable
              scaleTo={0.985}
              onPress={() =>
                router.push({
                  pathname: '/contacts/[id]',
                  params: { id: person.id, name: person.name },
                })
              }
              accessibilityRole="button"
              accessibilityLabel={`View profile for ${person.name}`}
              style={[
                styles.contactRow,
                {
                  backgroundColor: surfaceColor,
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
              <View style={styles.avatarWrap}>
                <View
                  style={[
                    styles.avatar,
                    {
                      backgroundColor: getAvatarColors(person.name || person.id, isDark).bg,
                    },
                  ]}
                >
                  {person.image ? (
                    <Image
                      source={{ uri: person.image }}
                      recyclingKey={person.id}
                      style={styles.avatarImg}
                      contentFit="cover"
                      cachePolicy="memory-disk"
                    />
                  ) : (
                    <Text style={[styles.avatarInitial, { color: getAvatarColors(person.name || person.id, isDark).fg, fontFamily: fonts.semibold }]}>
                      {(person.name[0] || 'T').toUpperCase()}
                    </Text>
                  )}
                </View>
                {person.online ? (
                  <View
                    style={[
                      styles.onlineDot,
                      {
                        backgroundColor: colors.online,
                        borderColor: surfaceColor,
                      },
                    ]}
                  />
                ) : null}
              </View>

              <View style={styles.rowTextWrap}>
                <Text
                  style={[
                    styles.rowName,
                    { color: colors.text, fontFamily: fonts.bold },
                  ]}
                  numberOfLines={1}
                >
                  {person.name}
                </Text>
                <Text
                  style={[
                    styles.rowSub,
                    {
                      color: person.online ? colors.onlineText : colors.muted,
                      fontFamily: fonts.medium,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {person.username && !person.online
                    ? `@${person.username} · ${person.statusLabel}`
                    : person.statusLabel}
                </Text>
              </View>

              <ChevronRight size={17} color={colors.muted} />
            </ScalePressable>
          );
        }}
        ListEmptyComponent={() => {
          if (loading && users.length === 0) {
            return <ChatsSkeletonCard rows={5} />;
          }
          if (error && users.length === 0) {
            return (
              <ConnectionErrorState
                title="Could not load contacts"
                subtitle={error}
                retrying={refreshing}
                onRetry={() => {
                  void loadContacts(false);
                }}
              />
            );
          }
          return (
            <GlassSurface style={styles.emptyCard} borderRadius={radius.card} elevated={false}>
              <UserPlus size={28} color={colors.accentText} strokeWidth={2} />
              <Text
                style={[
                  styles.emptyTitle,
                  { color: colors.text, fontFamily: fonts.bold },
                ]}
              >
                {search.trim() ? 'No matching contacts' : 'No contacts yet'}
              </Text>
              <Text
                style={[
                  styles.emptySub,
                  { color: colors.muted, fontFamily: fonts.regular },
                ]}
              >
                {search.trim()
                  ? 'Try searching another name or @username.'
                  : 'Search registered Textlio users to start chatting.'}
              </Text>
              <ScalePressable
                onPress={() => router.push('/contacts/add')}
                style={[
                  styles.findBtn,
                  {
                    backgroundColor: colors.accent,
                    borderRadius: radius.button,
                  },
                ]}
              >
                <Text
                  maxFontSizeMultiplier={1.35}
                  style={[
                    styles.findBtnText,
                    { color: colors.onAccent, fontFamily: fonts.bold },
                  ]}
                >
                  Find People
                </Text>
              </ScalePressable>
            </GlassSurface>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 28,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: {
    fontSize: 34,
    letterSpacing: -0.6,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  addBtn: {
    minHeight: 40,
    borderRadius: 999,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  addBtnText: {
    fontSize: 13.5,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 0,
    paddingHorizontal: 14,
    height: 46,
    gap: 10,
    marginBottom: 14,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 0,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  clearBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupCard: {
    marginBottom: 18,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    minHeight: 58,
    paddingVertical: 11,
    gap: 13,
  },
  sectionLabel: {
    fontSize: 12,
    letterSpacing: 0.9,
    marginLeft: 2,
    marginBottom: 8,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    minHeight: 68,
    paddingVertical: 11,
    gap: 12,
  },
  avatarWrap: {
    position: 'relative',
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: 46,
    height: 46,
    borderRadius: 23,
  },
  avatarInitial: {
    fontSize: 17,
    fontFamily: tf.bold,
  },
  onlineDot: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
  rowTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  rowName: {
    fontSize: 15.5,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  rowSub: {
    fontSize: 13,
    marginTop: 2,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  dividerAction: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 48,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 72,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: 38,
    paddingHorizontal: 24,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 17,
    marginTop: 4,
    fontFamily: tf.regular,
  },
  emptySub: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 10,
    lineHeight: 20,
    fontFamily: tf.regular,
  },
  findBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingVertical: 11,
  },
  findBtnText: {
    fontSize: 14.5,
    fontFamily: tf.regular,
  },
});
