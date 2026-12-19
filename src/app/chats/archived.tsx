import { Image } from 'expo-image';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { ArchiveRestore, ChevronLeft, Search } from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ElegantBackdrop, GlassSurface } from '@/components/GlassUI';
import {
  type ConversationItem,
  useChatsDirectory,
} from '@/features/chat/useChatsDirectory';
import {
  refreshArchivedChats,
  unarchiveChat,
  useArchivedChats,
} from '@/services/archiving';
import { useTheme } from '@/theme/useTheme';
import { fonts as tf } from '@/theme/tokens';

export default function ArchivedChatsScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { conversations, refreshing, refresh } = useChatsDirectory();
  const { archivedCids } = useArchivedChats();
  const [search, setSearch] = useState('');
  const [busyCid, setBusyCid] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      void refreshArchivedChats();
    }, [])
  );

  const archivedSet = useMemo(() => new Set(archivedCids), [archivedCids]);

  const archivedList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations
      .filter((c) => archivedSet.has(c.cid))
      .filter((c) =>
        q ? `${c.name} ${c.lastMessage}`.toLowerCase().includes(q) : true
      );
  }, [archivedSet, conversations, search]);

  const handleOpen = (item: ConversationItem) => {
    router.push({
      pathname: '/chat/[id]',
      params: {
        id: item.id,
        name: item.name,
        isGroup: item.otherUserId ? '0' : '1',
        ...(item.otherUserId ? { peerId: item.otherUserId } : {}),
      },
    });
  };

  const handleUnarchive = async (item: ConversationItem) => {
    setBusyCid(item.cid);
    try {
      await unarchiveChat(item.cid);
    } catch (err) {
      Alert.alert(
        'Could not unarchive',
        err instanceof Error && err.message ? err.message : 'Please try again.'
      );
    } finally {
      setBusyCid(null);
    }
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView
        style={[styles.safe, { backgroundColor: colors.background }]}
        edges={['top', 'bottom']}
      >
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
        <ElegantBackdrop />

        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                void refresh();
                void refreshArchivedChats();
              }}
              tintColor={colors.accentText}
            />
          }
        >
          <TouchableOpacity
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace('/(tabs)/chats')
            }
            style={[
              styles.backBtn,
              { backgroundColor: colors.surface, borderColor: colors.line },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Back to chats"
          >
            <ChevronLeft size={22} color={colors.text} strokeWidth={2.2} />
          </TouchableOpacity>

          <Text style={[styles.title, { color: colors.text }]}>Archived</Text>
          <Text style={[styles.sub, { color: colors.muted }]}>
            Archived conversations stay tucked away until you unarchive them.
          </Text>

          <View
            style={[
              styles.searchWrap,
              { backgroundColor: colors.surface, borderColor: colors.line },
            ]}
          >
            <Search size={18} color={colors.muted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search archived chats"
              placeholderTextColor={colors.muted}
              style={[styles.searchInput, { color: colors.text }]}
            />
          </View>

          {archivedList.length === 0 ? (
            <GlassSurface style={styles.emptyCard} borderRadius={24}>
              <ArchiveRestore size={34} color={colors.accentText} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                No archived chats
              </Text>
              <Text style={[styles.emptySub, { color: colors.muted }]}>
                Long-press any conversation on Chats to move it here.
              </Text>
            </GlassSurface>
          ) : (
            <GlassSurface borderRadius={22}>
              {archivedList.map((item, idx) => (
                <View key={item.cid}>
                  <Pressable
                    onPress={() => handleOpen(item)}
                    style={({ pressed }) => [
                      styles.row,
                      pressed && { opacity: 0.78 },
                    ]}
                  >
                    <View
                      style={[
                        styles.avatar,
                        { backgroundColor: colors.accentSoft },
                      ]}
                    >
                      {item.image ? (
                        <Image
                          source={{ uri: item.image }}
                          style={styles.avatarImg}
                          contentFit="cover"
                        />
                      ) : (
                        <Text style={[styles.avatarText, { color: colors.text }]}>
                          {(item.name[0] || 'C').toUpperCase()}
                        </Text>
                      )}
                    </View>

                    <View style={styles.rowBody}>
                      <Text
                        style={[styles.rowName, { color: colors.text }]}
                        numberOfLines={1}
                      >
                        {item.name}
                      </Text>
                      <Text
                        style={[styles.rowPreview, { color: colors.muted }]}
                        numberOfLines={1}
                      >
                        {item.lastMessage}
                      </Text>
                    </View>

                    <TouchableOpacity
                      disabled={busyCid === item.cid}
                      onPress={() => {
                        void handleUnarchive(item);
                      }}
                      style={[
                        styles.unarchivePill,
                        { borderColor: colors.accentText },
                      ]}
                    >
                      <Text
                        style={[styles.unarchiveText, { color: colors.accentText }]}
                      >
                        {busyCid === item.cid ? '...' : 'Unarchive'}
                      </Text>
                    </TouchableOpacity>
                  </Pressable>
                  {idx < archivedList.length - 1 ? (
                    <View style={[styles.divider, { backgroundColor: colors.line }]} />
                  ) : null}
                </View>
              ))}
            </GlassSurface>
          )}
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 32,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 30,
    fontFamily: tf.display,
    letterSpacing: -0.6,
  },
  sub: {
    fontSize: 14,
    marginTop: 4,
    marginBottom: 16,
    fontFamily: tf.regular,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    height: 46,
    gap: 10,
    marginBottom: 18,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 0,
    fontFamily: tf.regular,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 24,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontFamily: tf.bold,
    marginTop: 6,
  },
  emptySub: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    fontFamily: tf.regular,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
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
  avatarText: {
    fontSize: 17,
    fontFamily: tf.bold,
  },
  rowBody: {
    flex: 1,
    minWidth: 0,
  },
  rowName: {
    fontSize: 16,
    fontFamily: tf.bold,
  },
  rowPreview: {
    fontSize: 13.5,
    marginTop: 2,
    fontFamily: tf.regular,
  },
  unarchivePill: {
    borderWidth: 1.4,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 6,
  },
  unarchiveText: {
    fontSize: 12.5,
    fontFamily: tf.bold,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 74,
  },
});
