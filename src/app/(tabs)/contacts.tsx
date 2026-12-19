import { Image } from 'expo-image';
import { type Href, useFocusEffect, useNavigation, useRouter } from 'expo-router';
import {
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
import { getAvatarColors, getInitials } from '@/theme/avatarTints';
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
  const { colors, glass, isDark, isGlassTheme, fonts } = useTheme();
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
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  }, [nowMs, presenceMap, search, users]);


  const onlineNow = useMemo(() => contacts.filter((c) => c.online), [contacts]);
  const cardBg = isGlassTheme ? glass.cardBg : colors.surface;

  const renderAvatar = (person: ContactEntry, size: number) => {
    const tint = getAvatarColors(person.name || person.id, isDark);
    return (
      <View
        style={[
          styles.avatar,
          { width: size, height: size, borderRadius: size / 2, backgroundColor: tint.bg },
        ]}
      >
        {person.image ? (
          <Image
            source={{ uri: person.image }}
            recyclingKey={person.id}
            style={{ width: size, height: size, borderRadius: size / 2 }}
            contentFit="cover"
            cachePolicy="memory-disk"
          />
        ) : (
          <Text
            style={[
              styles.avatarInitials,
              { color: tint.fg, fontFamily: fonts.semibold, fontSize: size >= 54 ? 16 : 15 },
            ]}
          >
            {getInitials(person.name || 'T')}
          </Text>
        )}
      </View>
    );
  };

  const openProfile = (person: ContactEntry) =>
    router.push({
      pathname: '/contacts/[id]',
      params: { id: person.id, name: person.name },
    });

  const listHeader = (
    <View>
      <View style={styles.headerRow}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: colors.text, fontFamily: fonts.display }]}
        >
          Contacts
        </Text>
        <ScalePressable
          onPress={() => router.push('/contacts/add')}
          scaleTo={0.94}
          accessibilityRole="button"
          accessibilityLabel="Add contact"
          style={[styles.addBtn, { backgroundColor: colors.ink }]}
        >
          <UserPlus size={20} color={colors.onInk} strokeWidth={2} />
        </ScalePressable>
      </View>

      <View style={[styles.searchBox, { backgroundColor: cardBg }]}>
        <Search size={18} color={colors.muted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search by name or @username"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Search contacts"
          style={[styles.searchInput, { color: colors.text, fontFamily: fonts.regular }]}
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

      <View style={styles.tiles}>
        <ScalePressable
          onPress={() => router.push('/groups/create')}
          scaleTo={0.97}
          accessibilityRole="button"
          accessibilityLabel="Create new group"
          style={[styles.tile, { backgroundColor: colors.accent }]}
        >
          <Users size={22} color={colors.onAccent} strokeWidth={2} />
          <Text style={[styles.tileText, { color: colors.onAccent, fontFamily: fonts.semibold }]}>
            New group
          </Text>
        </ScalePressable>
        <ScalePressable
          onPress={() => router.push('/ai' as Href)}
          scaleTo={0.97}
          accessibilityRole="button"
          accessibilityLabel="Ask Texalo AI"
          style={[styles.tile, { backgroundColor: colors.spark }]}
        >
          <Sparkles size={22} color={colors.onSpark} strokeWidth={2} />
          <Text style={[styles.tileText, { color: colors.onSpark, fontFamily: fonts.semibold }]}>
            Ask Texalo AI
          </Text>
        </ScalePressable>
      </View>

      {onlineNow.length > 0 ? (
        <>
          <Text style={[styles.sectionLabel, { color: colors.muted, fontFamily: fonts.semibold }]}>
            ONLINE NOW · {onlineNow.length}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.onlineRow}
          >
            {onlineNow.map((person) => (
              <ScalePressable
                key={person.id}
                onPress={() => openProfile(person)}
                scaleTo={0.95}
                accessibilityRole="button"
                accessibilityLabel={`${person.name}, online`}
                style={styles.onlineItem}
              >
                <View>
                  {renderAvatar(person, 54)}
                  <View
                    style={[
                      styles.onlineDotLarge,
                      { backgroundColor: colors.online, borderColor: colors.background },
                    ]}
                  />
                </View>
                <Text
                  numberOfLines={1}
                  style={[styles.onlineName, { color: colors.text, fontFamily: fonts.regular }]}
                >
                  {person.name.split(' ')[0]}
                </Text>
              </ScalePressable>
            ))}
          </ScrollView>
        </>
      ) : null}
      <View style={{ height: 18 }} />
    </View>
  );

  const showList = !(loading && users.length === 0) && !(error && users.length === 0);
  const data = showList ? contacts : [];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <ElegantBackdrop />

      <FlatList
        data={data}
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
        renderItem={({ item: person, index }) => {
          const isFirst = index === 0;
          const isLast = index === data.length - 1;
          const letter = (person.name[0] || '#').toUpperCase();
          const prevLetter = isFirst ? null : (data[index - 1].name[0] || '#').toUpperCase();
          return (
            <View
              style={[
                styles.cardSlice,
                {
                  backgroundColor: cardBg,
                  borderTopLeftRadius: isFirst ? 28 : 0,
                  borderTopRightRadius: isFirst ? 28 : 0,
                  borderBottomLeftRadius: isLast ? 28 : 0,
                  borderBottomRightRadius: isLast ? 28 : 0,
                  paddingTop: isFirst ? 8 : 0,
                  paddingBottom: isLast ? 8 : 0,
                },
              ]}
            >
              {letter !== prevLetter ? (
                <Text style={[styles.letter, { color: colors.accentText, fontFamily: fonts.displaySemibold }]}>
                  {letter}
                </Text>
              ) : null}
              <ScalePressable
                scaleTo={0.985}
                onPress={() => openProfile(person)}
                accessibilityRole="button"
                accessibilityLabel={`${person.name}, ${person.statusLabel}`}
                style={styles.contactRow}
              >
                {renderAvatar(person, 46)}
                <View style={styles.rowTextWrap}>
                  <Text
                    numberOfLines={1}
                    style={[styles.rowName, { color: colors.text, fontFamily: fonts.semibold }]}
                  >
                    {person.name}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.rowSub,
                      {
                        color: person.online ? colors.onlineText : colors.muted,
                        fontFamily: fonts.regular,
                      },
                    ]}
                  >
                    {person.username && !person.online
                      ? `@${person.username} · ${person.statusLabel}`
                      : person.statusLabel}
                  </Text>
                </View>
              </ScalePressable>
            </View>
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
            <View style={[styles.emptyCard, { backgroundColor: cardBg }]}>
              <UserPlus size={28} color={colors.accentText} strokeWidth={2} />
              <Text style={[styles.emptyTitle, { color: colors.text, fontFamily: fonts.bold }]}>
                {search.trim() ? 'No matching contacts' : 'No contacts yet'}
              </Text>
              <Text style={[styles.emptySub, { color: colors.muted, fontFamily: fonts.regular }]}>
                {search.trim()
                  ? 'Try searching another name or @username.'
                  : 'Search registered Textlio users to start chatting.'}
              </Text>
              <ScalePressable
                onPress={() => router.push('/contacts/add')}
                accessibilityRole="button"
                style={[styles.findBtn, { backgroundColor: colors.accent }]}
              >
                <Text style={[styles.findBtnText, { color: colors.onAccent, fontFamily: fonts.semibold }]}>
                  Find people
                </Text>
              </ScalePressable>
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: {
    paddingTop: 14,
    paddingBottom: 120,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: -0.7,
    includeFontPadding: false,
    fontFamily: tf.display,
  },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 46,
    marginTop: 18,
    marginHorizontal: 20,
    paddingHorizontal: 16,
    borderRadius: 16,
    gap: 10,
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
  tiles: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
    marginHorizontal: 20,
  },
  tile: {
    flex: 1,
    height: 92,
    borderRadius: 22,
    padding: 14,
    justifyContent: 'space-between',
  },
  tileText: {
    fontSize: 15,
    includeFontPadding: false,
    fontFamily: tf.semibold,
  },
  sectionLabel: {
    fontSize: 13,
    letterSpacing: 0.5,
    marginTop: 20,
    marginBottom: 10,
    marginHorizontal: 20,
    includeFontPadding: false,
    fontFamily: tf.semibold,
  },
  onlineRow: {
    gap: 14,
    paddingHorizontal: 20,
  },
  onlineItem: {
    width: 58,
    alignItems: 'center',
    gap: 6,
  },
  onlineDotLarge: {
    position: 'absolute',
    right: 1,
    bottom: 1,
    width: 13,
    height: 13,
    borderRadius: 7,
    borderWidth: 2.5,
  },
  onlineName: {
    fontSize: 12,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarInitials: {
    includeFontPadding: false,
    fontFamily: tf.semibold,
  },
  cardSlice: {
    marginHorizontal: 12,
  },
  letter: {
    paddingTop: 8,
    paddingBottom: 2,
    paddingHorizontal: 18,
    fontSize: 13,
    includeFontPadding: false,
    fontFamily: tf.displaySemibold,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 16,
    minHeight: 62,
  },
  rowTextWrap: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  rowName: {
    fontSize: 16,
    includeFontPadding: false,
    fontFamily: tf.semibold,
  },
  rowSub: {
    fontSize: 13,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  emptyCard: {
    marginHorizontal: 12,
    borderRadius: 28,
    alignItems: 'center',
    paddingVertical: 38,
    paddingHorizontal: 24,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 17,
    marginTop: 4,
    fontFamily: tf.bold,
  },
  emptySub: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 10,
    lineHeight: 20,
    fontFamily: tf.regular,
  },
  findBtn: {
    minHeight: 46,
    borderRadius: 23,
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  findBtnText: {
    fontSize: 15,
    fontFamily: tf.semibold,
  },
});
