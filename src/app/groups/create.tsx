import { Stack, useRouter } from 'expo-router';
import { Check, ChevronLeft } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  createGroupChannel,
  type DiscoveredUser,
  fetchDiscoveredUsers,
} from '../../services/stream-chat';
import { useTheme } from '../../theme/useTheme';
import { fonts as tf } from '@/theme/tokens';

function UserAvatarCircle({
  name,
  image,
  size = 46,
  bg,
}: {
  name: string;
  image: string | null;
  size?: number;
  bg: string;
}) {
  const [failed, setFailed] = useState(false);
  const initial = (name.trim()[0] || 'T').toUpperCase();

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      {image && !failed ? (
        <Image
          source={{ uri: image }}
          style={{ width: size, height: size, borderRadius: size / 2 }}
          onError={() => setFailed(true)}
        />
      ) : (
        <Text style={styles.avatarText}>{initial}</Text>
      )}
    </View>
  );
}

export default function CreateGroupScreen() {
  const router = useRouter();
  const { isDark, colors } = useTheme();

  const [groupName, setGroupName] = useState('');
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState<DiscoveredUser[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const fetched = await fetchDiscoveredUsers({ limit: 100 });
        if (active) {
          setUsers(fetched);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error && err.message
              ? err.message
              : 'Could not load Textlio users'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) => u.name.toLowerCase().includes(q));
  }, [search, users]);

  const selectedUsers = useMemo(
    () => users.filter((u) => selectedIds.includes(u.id)),
    [selectedIds, users]
  );

  const toggleMember = (userId: string) => {
    setSelectedIds((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId]
    );
  };

  const handleCreate = async () => {
    if (creating) return;
    const trimmedName = groupName.trim();
    if (!trimmedName) {
      setError('Enter a group name.');
      return;
    }
    if (selectedIds.length === 0) {
      setError('Select at least one person to add.');
      return;
    }

    setCreating(true);
    setError(null);

    try {
      const { channelId } = await createGroupChannel({
        name: trimmedName,
        memberIds: selectedIds,
      });

      router.replace({
        pathname: '/chat/[id]',
        params: {
          id: channelId,
          name: trimmedName,
          isGroup: '1',
        },
      });
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not create group'
      );
      setCreating(false);
    }
  };

  const canCreate =
    !creating && groupName.trim().length > 0 && selectedIds.length > 0;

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
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            New Group
          </Text>
          <Text style={[styles.headerSubtitle, { color: colors.muted }]}>
            {selectedIds.length} selected
          </Text>
        </View>

        <Pressable
          onPress={() => {
            void handleCreate();
          }}
          disabled={!canCreate}
          style={[
            styles.createPill,
            {
              backgroundColor: colors.accent,
              opacity: canCreate ? 1 : 0.45,
            },
          ]}
        >
          {creating ? (
            <ActivityIndicator size="small" color={colors.onAccent} />
          ) : (
            <Text style={[styles.createPillText, { color: colors.onAccent }]}>
              Create
            </Text>
          )}
        </Pressable>
      </View>

      <View style={styles.formSection}>
        <TextInput
          style={[
            styles.nameInput,
            {
              backgroundColor: colors.surface,
              borderColor: colors.line,
              color: colors.text,
            },
          ]}
          placeholder="Group name"
          placeholderTextColor={colors.muted}
          value={groupName}
          onChangeText={setGroupName}
          maxLength={60}
        />

        <TextInput
          style={[
            styles.searchInput,
            {
              backgroundColor: colors.surface,
              borderColor: colors.line,
              color: colors.text,
            },
          ]}
          placeholder="Search registered users"
          placeholderTextColor={colors.muted}
          value={search}
          onChangeText={setSearch}
        />

        {error ? (
          <Text style={[styles.errorText, { color: colors.danger }]}>
            {error}
          </Text>
        ) : null}

        {selectedUsers.length > 0 ? (
          <FlatList
            horizontal
            data={selectedUsers}
            keyExtractor={(item) => item.id}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.selectedChipsRow}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => toggleMember(item.id)}
                style={[
                  styles.selectedChip,
                  { backgroundColor: colors.surfaceStrong },
                ]}
              >
                <Text
                  style={[styles.selectedChipText, { color: colors.accentText }]}
                  numberOfLines={1}
                >
                  {item.name} ×
                </Text>
              </Pressable>
            )}
          />
        ) : null}
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="small" color={colors.accentText} />
          <Text style={[styles.helperText, { color: colors.muted }]}>
            Loading Textlio users...
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredUsers}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.centerBox}>
              <Text style={[styles.helperText, { color: colors.muted }]}>
                No matching registered users found.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isSelected = selectedIds.includes(item.id);
            return (
              <Pressable
                onPress={() => toggleMember(item.id)}
                style={[
                  styles.userRow,
                  {
                    backgroundColor: colors.surface,
                    borderColor: isSelected ? colors.accent : colors.line,
                  },
                ]}
              >
                <UserAvatarCircle
                  name={item.name}
                  image={item.image}
                  bg={colors.surfaceStrong}
                />
                <Text
                  style={[styles.userName, { color: colors.text }]}
                  numberOfLines={1}
                >
                  {item.name}
                </Text>

                <View
                  style={[
                    styles.checkbox,
                    {
                      backgroundColor: isSelected
                        ? colors.accent
                        : 'transparent',
                      borderColor: isSelected ? colors.accent : colors.muted,
                    },
                  ]}
                >
                  {isSelected ? (
                    <Check size={14} color={colors.onAccent} strokeWidth={3} />
                  ) : null}
                </View>
              </Pressable>
            );
          }}
        />
      )}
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
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 44,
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
  createPill: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 78,
  },
  createPillText: {
    fontSize: 14,
    fontFamily: tf.bold,
  },
  formSection: {
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 10,
  },
  nameInput: {
    height: 50,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 16,
    fontFamily: tf.semibold,
  },
  searchInput: {
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 15,
    fontFamily: tf.regular,
  },
  errorText: {
    fontSize: 13,
    fontFamily: tf.medium,
  },
  selectedChipsRow: {
    gap: 8,
    paddingVertical: 4,
  },
  selectedChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  selectedChipText: {
    fontSize: 13,
    fontFamily: tf.semibold,
    maxWidth: 140,
  },
  listContent: {
    padding: 16,
    gap: 10,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 20,
    gap: 12,
  },
  avatarText: {
    color: '#1E1B2E',
    fontSize: 17,
    fontFamily: tf.bold,
  },
  userName: {
    flex: 1,
    fontSize: 16,
    fontFamily: tf.semibold,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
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
