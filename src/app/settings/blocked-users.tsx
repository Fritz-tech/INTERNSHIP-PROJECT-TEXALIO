import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { ShieldBan, UserPlus, UserX } from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Container,
  SectionHeader,
  SettingsCard,
} from '@/features/settings/components/SettingsList';
import { SettingsScreenContainer } from '@/features/settings/components/SettingsUI';
import {
  blockUserAccount,
  refreshBlockingState,
  unblockUserAccount,
  useBlockingState,
} from '@/services/blocking';
import { type DiscoveredUser, fetchDiscoveredUsers } from '@/services/stream-chat';
import { useTheme } from '@/theme/useTheme';
import { fonts as tf } from '@/theme/tokens';

function SmallUserAvatar({
  name,
  image,
  bg,
}: {
  name: string;
  image: string | null;
  bg: string;
}) {
  const [failed, setFailed] = useState(false);
  const initial = (name.trim()[0] || 'T').toUpperCase();

  return (
    <View style={[styles.avatar, { backgroundColor: bg }]}>
      {image && !failed ? (
        <Image
          source={{ uri: image }}
          style={styles.avatarImage}
          onError={() => setFailed(true)}
        />
      ) : (
        <Text style={styles.avatarText}>{initial}</Text>
      )}
    </View>
  );
}

export default function BlockedUsersScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { blockedUsers, blockedIds, loading } = useBlockingState();

  const [busyId, setBusyId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [candidates, setCandidates] = useState<DiscoveredUser[]>([]);
  const [search, setSearch] = useState('');

  useFocusEffect(
    useCallback(() => {
      void refreshBlockingState();
    }, [])
  );

  const openBlockPicker = async () => {
    setPickerOpen(true);
    setLoadingCandidates(true);
    try {
      const users = await fetchDiscoveredUsers({ limit: 100 });
      setCandidates(users);
    } catch (err) {
      Alert.alert(
        'Could not load users',
        err instanceof Error ? err.message : 'Please try again.'
      );
    } finally {
      setLoadingCandidates(false);
    }
  };

  const handleUnblock = async (userId: string, name: string) => {
    if (busyId) return;
    setBusyId(userId);
    try {
      await unblockUserAccount(userId);
    } catch (err) {
      Alert.alert(
        'Unblock failed',
        err instanceof Error ? err.message : `Could not unblock ${name}.`
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleBlock = async (user: DiscoveredUser) => {
    if (busyId) return;
    setBusyId(user.id);
    try {
      await blockUserAccount(user);
      setPickerOpen(false);
      setSearch('');
    } catch (err) {
      Alert.alert(
        'Block failed',
        err instanceof Error ? err.message : `Could not block ${user.name}.`
      );
    } finally {
      setBusyId(null);
    }
  };

  const availableToBlock = useMemo(() => {
    const q = search.trim().toLowerCase();
    return candidates.filter((u) => {
      if (blockedIds.includes(u.id)) return false;
      if (!q) return true;
      return u.name.toLowerCase().includes(q);
    });
  }, [blockedIds, candidates, search]);

  const avatarTint = isDark ? colors.surfaceStrong : '#F9D5DF';

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SettingsScreenContainer
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/(tabs)/settings')
        }
      >
        <Container>
          <View style={styles.titleRow}>
            <Text style={[styles.title, { color: colors.text }]}>
              Blocked users
            </Text>
            <TouchableOpacity
              onPress={() => {
                void openBlockPicker();
              }}
              style={[styles.addBtn, { backgroundColor: colors.accentSoft }]}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Block a user"
            >
              <UserPlus size={16} color={colors.accentText} />
              <Text style={[styles.addBtnText, { color: colors.accentText }]}>
                Block
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.subtitle, { color: colors.muted }]}>
            Blocked users cannot message you or reach you on voice or video calls.
          </Text>

          <SectionHeader title={`Blocked (${blockedUsers.length})`} />

          {loading && blockedUsers.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: colors.surface }]}>
              <ActivityIndicator size="small" color={colors.accentText} />
              <Text style={[styles.emptySub, { color: colors.muted }]}>
                Loading blocked users…
              </Text>
            </View>
          ) : blockedUsers.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: colors.surface }]}>
              <ShieldBan size={32} color={colors.muted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                No blocked users
              </Text>
              <Text style={[styles.emptySub, { color: colors.muted }]}>
                Blocked people cannot message or call you.
              </Text>
            </View>
          ) : (
            <>
              <SettingsCard>
                {blockedUsers.map((entry, idx) => (
                  <View
                    key={entry.id}
                    style={[
                      styles.row,
                      idx > 0 && {
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderTopColor: colors.line,
                      },
                    ]}
                  >
                    <SmallUserAvatar
                      name={entry.name}
                      image={entry.image}
                      bg={avatarTint}
                    />
                    <Text
                      style={[styles.rowName, { color: colors.text }]}
                      numberOfLines={1}
                    >
                      {entry.name}
                    </Text>
                    <TouchableOpacity
                      disabled={busyId === entry.id}
                      onPress={() => {
                        void handleUnblock(entry.id, entry.name);
                      }}
                      style={[
                        styles.unblockBtn,
                        { borderColor: colors.accentText },
                        busyId === entry.id && { opacity: 0.5 },
                      ]}
                    >
                      <Text
                        style={[styles.unblockText, { color: colors.accentText }]}
                      >
                        {busyId === entry.id ? 'Unblocking…' : 'Unblock'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </SettingsCard>
              <Text style={[styles.footerNote, { color: colors.muted }]}>
                Blocked people cannot message or call you.
              </Text>
            </>
          )}
        </Container>
      </SettingsScreenContainer>

      <Modal
        visible={pickerOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setPickerOpen(false)}
      >
        <SafeAreaView
          style={[styles.modalSafe, { backgroundColor: colors.background }]}
          edges={['top', 'bottom']}
        >
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Block a user
            </Text>
            <TouchableOpacity onPress={() => setPickerOpen(false)}>
              <Text style={[styles.closeText, { color: colors.accentText }]}>
                Close
              </Text>
            </TouchableOpacity>
          </View>

          <View
            style={[
              styles.searchWrap,
              { backgroundColor: colors.surface, borderColor: colors.line },
            ]}
          >
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search users"
              placeholderTextColor={colors.muted}
              style={[styles.searchInput, { color: colors.text }]}
            />
          </View>

          {loadingCandidates ? (
            <View style={styles.centered}>
              <ActivityIndicator size="small" color={colors.accentText} />
            </View>
          ) : (
            <ScrollView contentContainerStyle={styles.pickerList}>
              {availableToBlock.length === 0 ? (
                <Text style={[styles.emptySub, { color: colors.muted }]}>
                  No unblocked users match your search.
                </Text>
              ) : (
                availableToBlock.map((candidate) => (
                  <Pressable
                    key={candidate.id}
                    disabled={busyId === candidate.id}
                    onPress={() => {
                      void handleBlock(candidate);
                    }}
                    style={[
                      styles.candidateRow,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.line,
                      },
                    ]}
                  >
                    <SmallUserAvatar
                      name={candidate.name}
                      image={candidate.image}
                      bg={avatarTint}
                    />
                    <Text
                      style={[styles.rowName, { color: colors.text }]}
                      numberOfLines={1}
                    >
                      {candidate.name}
                    </Text>
                    <UserX size={18} color={colors.danger} />
                  </Pressable>
                ))
              )}
            </ScrollView>
          )}
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  title: {
    fontSize: 32,
    fontFamily: tf.display,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 16,
    fontFamily: tf.regular,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  addBtnText: {
    fontSize: 14,
    fontFamily: tf.bold,
  },
  emptyCard: {
    borderRadius: 28,
    paddingVertical: 32,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontFamily: tf.bold,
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
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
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
    fontSize: 16,
    fontFamily: tf.bold,
    color: '#1E1B2E',
  },
  rowName: {
    flex: 1,
    fontSize: 15,
    fontFamily: tf.semibold,
  },
  unblockBtn: {
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 7,
  },
  unblockText: {
    fontSize: 13.5,
    fontFamily: tf.bold,
  },
  footerNote: {
    fontSize: 13.5,
    marginTop: 12,
    marginLeft: 4,
    lineHeight: 20,
    fontFamily: tf.regular,
  },
  modalSafe: {
    flex: 1,
    paddingHorizontal: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
  },
  modalTitle: {
    fontSize: 22,
    fontFamily: tf.display,
  },
  closeText: {
    fontSize: 16,
    fontFamily: tf.bold,
  },
  searchWrap: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    height: 44,
    justifyContent: 'center',
    marginBottom: 14,
  },
  searchInput: {
    fontSize: 15,
    paddingVertical: 0,
    fontFamily: tf.regular,
  },
  centered: {
    paddingVertical: 32,
    alignItems: 'center',
  },
  pickerList: {
    gap: 10,
    paddingBottom: 32,
  },
  candidateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
});
