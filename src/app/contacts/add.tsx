import { Image } from 'expo-image';
import { Stack, useRouter } from 'expo-router';
import {
  ChevronLeft,
  MessageSquare,
  Search,
  Users,
  X,
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ElegantBackdrop, GlassSurface } from '@/components/GlassUI';
import {
  ChatsSkeletonCard,
  ConnectionErrorState,
} from '@/components/LoadingStates';
import { ScalePressable } from '@/components/ScalePressable';
import {
  type DiscoveredUser,
  fetchDiscoveredUsers,
  openDirectChannel,
} from '@/services/stream-chat';
import { useTheme } from '@/theme/useTheme';
import { fonts as tf } from '@/theme/tokens';

export default function AddContactScreen() {
  const router = useRouter();
  const { colors, fonts, glass, isDark, isGlassTheme, radius, TOUCH } =
    useTheme();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<DiscoveredUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [openingId, setOpeningId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setLoadError(null);
      void fetchDiscoveredUsers({ query: query.trim(), limit: 40 })
        .then((list) => {
          if (active) setResults(list);
        })
        .catch((err) => {
          if (active) {
            setResults([]);
            setLoadError(
              err instanceof Error && err.message
                ? err.message
                : 'Could not search Textlio users.'
            );
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 220);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, reloadNonce]);

  const handleMessage = async (person: DiscoveredUser) => {
    if (openingId) return;
    setOpeningId(person.id);
    try {
      const { channelId } = await openDirectChannel(person.id);
      router.replace({
        pathname: '/chat/[id]',
        params: { id: channelId, name: person.name, peerId: person.id },
      });
    } catch (err) {
      Alert.alert(
        'Could not open chat',
        err instanceof Error && err.message ? err.message : 'Please try again.'
      );
    } finally {
      setOpeningId(null);
    }
  };

  const surfaceColor = isGlassTheme ? glass.cardBg : colors.surface;
  const borderColor = isGlassTheme ? glass.border : colors.line;

  const listHeader = (
    <View>
      <ScalePressable
        onPress={() =>
          router.canGoBack() ? router.back() : router.replace('/(tabs)/contacts')
        }
        scaleTo={0.94}
        accessibilityRole="button"
        accessibilityLabel="Back"
        style={[
          styles.backBtn,
          {
            minWidth: TOUCH,
            minHeight: TOUCH,
            backgroundColor: surfaceColor,
            borderColor,
          },
        ]}
      >
        <ChevronLeft size={22} color={colors.text} strokeWidth={2.2} />
      </ScalePressable>

      <Text
        style={[
          styles.title,
          { color: colors.text, fontFamily: fonts.bold },
        ]}
      >
        Find people
      </Text>
      <Text
        style={[
          styles.subtitle,
          { color: colors.muted, fontFamily: fonts.regular },
        ]}
      >
        Message anyone on Textlio by name or @username
      </Text>

      <View
        style={[
          styles.searchWrap,
          {
            backgroundColor: surfaceColor,
            borderColor,
            borderRadius: radius.md,
          },
        ]}
      >
        <Search size={17} color={colors.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search name or @username"
          placeholderTextColor={colors.muted}
          autoFocus
          returnKeyType="search"
          style={[
            styles.searchInput,
            { color: colors.text, fontFamily: fonts.regular },
          ]}
        />
        {query.length > 0 ? (
          <ScalePressable
            onPress={() => setQuery('')}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            style={styles.clearBtn}
          >
            <X size={16} color={colors.muted} />
          </ScalePressable>
        ) : null}
      </View>

      {!query.trim() ? (
        <ScalePressable
          scaleTo={0.985}
          onPress={() => router.push('/groups/create')}
          style={[
            styles.groupPromptCard,
            {
              backgroundColor: colors.accentTint5,
              borderColor: colors.accentBorder5,
              borderRadius: radius.md,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Start a new group chat"
        >
          <Users size={18} color={colors.accentText} strokeWidth={2} />
          <View style={{ flex: 1 }}>
            <Text
              style={[
                styles.groupPromptTitle,
                { color: colors.text, fontFamily: fonts.semibold },
              ]}
            >
              Start a group chat
            </Text>
            <Text
              style={[
                styles.groupPromptSub,
                { color: colors.muted, fontFamily: fonts.regular },
              ]}
            >
              Select multiple people into one conversation
            </Text>
          </View>
        </ScalePressable>
      ) : null}

      <Text
        style={[
          styles.sectionLabel,
          { color: colors.muted, fontFamily: fonts.semibold },
        ]}
      >
        {query.trim() ? `RESULTS (${results.length})` : 'SUGGESTED ON TEXTLIO'}
      </Text>
    </View>
  );

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView
        style={[styles.safe, { backgroundColor: colors.background }]}
        edges={['top', 'bottom']}
      >
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
        <ElegantBackdrop />

        <FlatList
          data={loading || loadError ? [] : results}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scroll}
          ListHeaderComponent={listHeader}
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
            const isLast = index === results.length - 1;
            return (
              <ScalePressable
                scaleTo={0.985}
                onPress={() =>
                  router.push({
                    pathname: '/contacts/[id]',
                    params: { id: person.id, name: person.name },
                  })
                }
                style={[
                  styles.row,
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
                <View
                  style={[styles.avatar, { backgroundColor: colors.accentSoft }]}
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
                    <Text
                      style={[
                        styles.avatarText,
                        { color: colors.text, fontFamily: fonts.bold },
                      ]}
                    >
                      {(person.name[0] || 'T').toUpperCase()}
                    </Text>
                  )}
                </View>

                <View style={styles.body}>
                  <Text
                    style={[
                      styles.name,
                      { color: colors.text, fontFamily: fonts.bold },
                    ]}
                    numberOfLines={1}
                  >
                    {person.name}
                  </Text>
                  {person.username || person.phone ? (
                    <Text
                      style={[
                        styles.sub,
                        { color: colors.muted, fontFamily: fonts.regular },
                      ]}
                      numberOfLines={1}
                    >
                      {[
                        person.username ? `@${person.username}` : '',
                        person.phone || '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  ) : null}
                </View>

                <ScalePressable
                  scaleTo={0.95}
                  disabled={openingId === person.id}
                  onPress={() => {
                    void handleMessage(person);
                  }}
                  style={[
                    styles.msgBtn,
                    { backgroundColor: colors.accent, minHeight: TOUCH },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Message ${person.name}`}
                >
                  <MessageSquare size={14} color={colors.onAccent} />
                  <Text
                    maxFontSizeMultiplier={1.3}
                    style={[
                      styles.msgBtnText,
                      { color: colors.onAccent, fontFamily: fonts.bold },
                    ]}
                  >
                    {openingId === person.id ? '...' : 'Message'}
                  </Text>
                </ScalePressable>
              </ScalePressable>
            );
          }}
          ListEmptyComponent={() => {
            if (loading) {
              return <ChatsSkeletonCard rows={5} />;
            }
            if (loadError) {
              return (
                <ConnectionErrorState
                  title="Search unavailable"
                  subtitle={loadError}
                  retrying={loading}
                  onRetry={() => setReloadNonce((n) => n + 1)}
                />
              );
            }
            return (
              <GlassSurface borderRadius={radius.card} style={styles.emptyCard} elevated={false}>
                <Text
                  style={[
                    styles.emptyTitle,
                    { color: colors.text, fontFamily: fonts.bold },
                  ]}
                >
                  No matching people
                </Text>
                <Text
                  style={[
                    styles.hint,
                    { color: colors.muted, fontFamily: fonts.regular },
                  ]}
                >
                  Try searching another first name, full name, or @username.
                </Text>
              </GlassSurface>
            );
          }}
        />
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32 },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 30,
    letterSpacing: -0.7,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  subtitle: {
    fontSize: 14,
    marginTop: 4,
    marginBottom: 16,
    fontFamily: tf.regular,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 14,
    height: 44,
    gap: 10,
    marginBottom: 16,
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
  groupPromptCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 24,
  },
  groupPromptTitle: { fontSize: 15, includeFontPadding: false, fontFamily: tf.regular },
  groupPromptSub: { fontSize: 13, marginTop: 2, fontFamily: tf.regular },
  sectionLabel: {
    fontSize: 12,
    letterSpacing: 0.9,
    marginLeft: 2,
    marginBottom: 8,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 68,
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: 44, height: 44, borderRadius: 22 },
  avatarText: { fontSize: 16, fontFamily: tf.regular },
  body: { flex: 1, minWidth: 0 },
  name: { fontSize: 15.5, includeFontPadding: false, fontFamily: tf.regular },
  sub: { fontSize: 12.5, marginTop: 2, fontFamily: tf.regular },
  msgBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  msgBtnText: { fontSize: 13, includeFontPadding: false, fontFamily: tf.regular },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 72 },
  emptyCard: {
    paddingVertical: 32,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { fontSize: 16, fontFamily: tf.regular },
  hint: { textAlign: 'center', fontSize: 14, lineHeight: 20, fontFamily: tf.regular },
});
