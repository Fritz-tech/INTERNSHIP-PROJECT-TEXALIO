import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Channel } from 'stream-chat';

import {
  connectToChat,
  type DiscoveredUser,
  fetchDiscoveredUsers,
  getChatClient,
} from '../../services/stream-chat';
import { useTheme } from '../../theme/useTheme';
import { fonts as tf } from '@/theme/tokens';

interface GroupMemberRow {
  id: string;
  name: string;
  image: string | null;
  online: boolean;
  isMe: boolean;
}

function MemberAvatar({
  name,
  image,
  online,
  bg,
  onlineColor,
  borderColor,
}: {
  name: string;
  image: string | null;
  online: boolean;
  bg: string;
  onlineColor: string;
  borderColor: string;
}) {
  const [failed, setFailed] = useState(false);
  const initial = (name.trim()[0] || 'T').toUpperCase();

  return (
    <View style={{ width: 46, height: 46, position: 'relative' }}>
      <View
        style={{
          width: 46,
          height: 46,
          borderRadius: 23,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        {image && !failed ? (
          <Image
            source={{ uri: image }}
            style={{ width: 46, height: 46, borderRadius: 23 }}
            onError={() => setFailed(true)}
          />
        ) : (
          <Text style={styles.avatarText}>{initial}</Text>
        )}
      </View>
      {online ? (
        <View
          style={[
            styles.onlineDot,
            { backgroundColor: onlineColor, borderColor },
          ]}
        />
      ) : null}
    </View>
  );
}

export default function GroupInfoScreen() {
  const router = useRouter();
  const { isDark, colors } = useTheme();
  const { id, name } = useLocalSearchParams<{ id?: string; name?: string }>();

  const [groupTitle, setGroupTitle] = useState(name || 'Group');
  const [members, setMembers] = useState<GroupMemberRow[]>([]);
  const [discoveredUsers, setDiscoveredUsers] = useState<DiscoveredUser[]>([]);
  const [addingMode, setAddingMode] = useState(false);
  const [selectedToAdd, setSelectedToAdd] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const channelId = typeof id === 'string' ? id.trim() : '';

  const readMembersFromChannel = useCallback(
    (channel: Channel, currentUserId: string) => {
      const customData = channel.data?.custom as
        | Record<string, unknown>
        | undefined;
      if (typeof customData?.name === 'string' && customData.name.trim()) {
        setGroupTitle(customData.name.trim());
      }

      const memberRows: GroupMemberRow[] = Object.values(
        channel.state?.members ?? {}
      )
        .filter((m) => Boolean(m.user_id))
        .map((m) => ({
          id: m.user_id!,
          name:
            typeof m.user?.name === 'string' && m.user.name.trim()
              ? m.user.name.trim()
              : 'Textlio User',
          image:
            typeof m.user?.image === 'string' && m.user.image.trim()
              ? m.user.image.trim()
              : null,
          online: m.user?.online === true,
          isMe: m.user_id === currentUserId,
        }))
        .sort((a, b) => {
          if (a.isMe) return -1;
          if (b.isMe) return 1;
          return a.name.localeCompare(b.name);
        });

      setMembers(memberRows);
    },
    []
  );

  useEffect(() => {
    let active = true;
    const unsubs: { unsubscribe: () => void }[] = [];

    const load = async () => {
      if (!channelId) {
        setError('Missing group identifier');
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const client = getChatClient() ?? (await connectToChat());
        const currentUserId = client?.userID;
        if (!client || !currentUserId) {
          throw new Error('Chat is not connected');
        }

        const channel = client.channel('messaging', channelId);
        await channel.watch({ state: true, presence: true });
        if (!active) return;

        readMembersFromChannel(channel, currentUserId);

        const refreshMembers = () => {
          if (active) readMembersFromChannel(channel, currentUserId);
        };

        unsubs.push(
          channel.on('member.added', refreshMembers),
          channel.on('member.removed', refreshMembers),
          channel.on('channel.updated', refreshMembers)
        );

        const directory = await fetchDiscoveredUsers({ limit: 100 });
        if (active) {
          setDiscoveredUsers(directory);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error && err.message
              ? err.message
              : 'Could not load group details'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();

    return () => {
      active = false;
      unsubs.forEach((s) => s.unsubscribe());
    };
  }, [channelId, readMembersFromChannel]);

  const addableUsers = useMemo(() => {
    const existingSet = new Set(members.map((m) => m.id));
    const q = search.trim().toLowerCase();
    return discoveredUsers.filter((u) => {
      if (existingSet.has(u.id)) return false;
      if (!q) return true;
      return u.name.toLowerCase().includes(q);
    });
  }, [discoveredUsers, members, search]);

  const toggleAddUser = (userId: string) => {
    setSelectedToAdd((prev) =>
      prev.includes(userId)
        ? prev.filter((item) => item !== userId)
        : [...prev, userId]
    );
  };

  const handleConfirmAddMembers = async () => {
    if (busy || selectedToAdd.length === 0 || !channelId) return;

    setBusy(true);
    setError(null);
    try {
      const client = getChatClient() ?? (await connectToChat());
      const currentUserId = client?.userID;
      if (!client || !currentUserId) throw new Error('Chat is not connected');

      const channel = client.channel('messaging', channelId);
      await channel.addMembers({ members: selectedToAdd });
      await channel.watch({ state: true, presence: true });
      readMembersFromChannel(channel, currentUserId);
      setSelectedToAdd([]);
      setAddingMode(false);
      setSearch('');
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not add members to group'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveGroup = () => {
    Alert.alert('Leave group', `Leave "${groupTitle}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Leave',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            if (!channelId) return;
            setBusy(true);
            try {
              const client = getChatClient() ?? (await connectToChat());
              const currentUserId = client?.userID;
              if (client && currentUserId) {
                const channel = client.channel('messaging', channelId);
                await channel.removeMembers({ members: [currentUserId] });
              }
              router.replace('/(tabs)/chats');
            } catch (err) {
              setBusy(false);
              setError(
                err instanceof Error && err.message
                  ? err.message
                  : 'Could not leave group'
              );
            }
          })();
        },
      },
    ]);
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top', 'bottom']}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <View
        style={[
          styles.header,
          { backgroundColor: colors.surface, borderBottomColor: colors.line },
        ]}
      >
        <Pressable
          onPress={() => router.back()}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <ChevronLeft size={24} color={colors.text} strokeWidth={2.2} />
        </Pressable>

        <View style={styles.headerTextWrap}>
          <Text
            style={[styles.headerTitle, { color: colors.text }]}
            numberOfLines={1}
          >
            {groupTitle}
          </Text>
          <Text style={[styles.headerSubtitle, { color: colors.muted }]}>
            {members.length} {members.length === 1 ? 'member' : 'members'}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {error ? (
          <View
            style={[
              styles.errorCard,
              { backgroundColor: colors.surface, borderColor: colors.danger },
            ]}
          >
            <Text style={[styles.errorText, { color: colors.danger }]}>
              {error}
            </Text>
          </View>
        ) : null}

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="small" color={colors.accentText} />
            <Text style={[styles.helperText, { color: colors.muted }]}>
              Loading group members...
            </Text>
          </View>
        ) : (
          <>
            {/* ADD PEOPLE SECTION */}
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionLabel, { color: colors.muted }]}>
                MEMBERS
              </Text>
              <Pressable
                onPress={() => {
                  setAddingMode((prev) => !prev);
                  setSelectedToAdd([]);
                  setSearch('');
                }}
              >
                <Text
                  style={[styles.actionLink, { color: colors.accentText }]}
                >
                  {addingMode ? 'Cancel' : '+ Add people'}
                </Text>
              </Pressable>
            </View>

            {addingMode ? (
              <View
                style={[
                  styles.addCard,
                  { backgroundColor: colors.surface, borderColor: colors.line },
                ]}
              >
                <TextInput
                  style={[
                    styles.searchInput,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.line,
                      color: colors.text,
                    },
                  ]}
                  placeholder="Search people to add"
                  placeholderTextColor={colors.muted}
                  value={search}
                  onChangeText={setSearch}
                />

                {addableUsers.length === 0 ? (
                  <Text style={[styles.helperText, { color: colors.muted }]}>
                    Everyone available is already in this group.
                  </Text>
                ) : (
                  addableUsers.map((user) => {
                    const selected = selectedToAdd.includes(user.id);
                    return (
                      <Pressable
                        key={user.id}
                        onPress={() => toggleAddUser(user.id)}
                        style={styles.memberRow}
                      >
                        <MemberAvatar
                          name={user.name}
                          image={user.image}
                          online={false}
                          bg={colors.surfaceStrong}
                          onlineColor={colors.online}
                          borderColor={colors.surface}
                        />
                        <Text
                          style={[styles.memberName, { color: colors.text }]}
                          numberOfLines={1}
                        >
                          {user.name}
                        </Text>
                        <View
                          style={[
                            styles.checkbox,
                            {
                              backgroundColor: selected
                                ? colors.accent
                                : 'transparent',
                              borderColor: selected
                                ? colors.accent
                                : colors.muted,
                            },
                          ]}
                        >
                          {selected ? (
                            <Text
                              style={{
                                color: colors.onAccent,
                                fontFamily: tf.bold,
                              }}
                            >
                              ✓
                            </Text>
                          ) : null}
                        </View>
                      </Pressable>
                    );
                  })
                )}

                {selectedToAdd.length > 0 ? (
                  <Pressable
                    onPress={() => {
                      void handleConfirmAddMembers();
                    }}
                    disabled={busy}
                    style={[
                      styles.addConfirmBtn,
                      { backgroundColor: colors.accent },
                    ]}
                  >
                    {busy ? (
                      <ActivityIndicator size="small" color={colors.onAccent} />
                    ) : (
                      <Text
                        style={[
                          styles.addConfirmText,
                          { color: colors.onAccent },
                        ]}
                      >
                        Add {selectedToAdd.length} to group
                      </Text>
                    )}
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {/* CURRENT MEMBERS LIST */}
            <View
              style={[styles.membersCard, { backgroundColor: colors.surface }]}
            >
              {members.map((member, index) => (
                <View key={member.id}>
                  <View style={styles.memberRow}>
                    <MemberAvatar
                      name={member.name}
                      image={member.image}
                      online={member.online}
                      bg={colors.surfaceStrong}
                      onlineColor={colors.online}
                      borderColor={colors.surface}
                    />
                    <View style={styles.memberDetails}>
                      <Text
                        style={[styles.memberName, { color: colors.text }]}
                        numberOfLines={1}
                      >
                        {member.isMe ? `${member.name} (You)` : member.name}
                      </Text>
                      <Text style={[styles.memberStatus, { color: colors.muted }]}>
                        {member.online ? 'Online' : 'Member'}
                      </Text>
                    </View>
                  </View>
                  {index !== members.length - 1 ? (
                    <View
                      style={[
                        styles.separator,
                        { backgroundColor: colors.line },
                      ]}
                    />
                  ) : null}
                </View>
              ))}
            </View>

            <Pressable
              onPress={handleLeaveGroup}
              disabled={busy}
              style={[
                styles.leaveButton,
                { backgroundColor: colors.surface, borderColor: colors.line },
              ]}
            >
              <Text style={[styles.leaveText, { color: colors.danger }]}>
                Leave group
              </Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 38,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: tf.bold,
  },
  headerSubtitle: {
    fontSize: 12,
    marginTop: 2,
    fontFamily: tf.regular,
  },
  content: {
    padding: 16,
    gap: 14,
  },
  errorCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 12,
  },
  errorText: {
    fontSize: 13,
    fontFamily: tf.medium,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  sectionLabel: {
    fontSize: 12,
    fontFamily: tf.bold,
    letterSpacing: 1,
  },
  actionLink: {
    fontSize: 14,
    fontFamily: tf.bold,
  },
  addCard: {
    borderRadius: 24,
    padding: 14,
    gap: 10,
  },
  searchInput: {
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 14,
    fontFamily: tf.regular,
  },
  membersCard: {
    borderRadius: 24,
    paddingHorizontal: 14,
    overflow: 'hidden',
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    gap: 12,
  },
  avatarText: {
    color: '#1E1B2E',
    fontSize: 16,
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
  memberDetails: {
    flex: 1,
    gap: 2,
  },
  memberName: {
    flex: 1,
    fontSize: 16,
    fontFamily: tf.semibold,
  },
  memberStatus: {
    fontSize: 12,
    fontFamily: tf.regular,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addConfirmBtn: {
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  addConfirmText: {
    fontSize: 15,
    fontFamily: tf.bold,
  },
  separator: {
    height: 1,
    marginLeft: 58,
  },
  leaveButton: {
    height: 48,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  leaveText: {
    fontSize: 15,
    fontFamily: tf.bold,
  },
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    gap: 8,
  },
  helperText: {
    fontSize: 14,
    fontFamily: tf.regular,
  },
});
