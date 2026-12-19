import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import {
  AtSign,
  ChevronLeft,
  MessageSquare,
  Phone,
  ShieldBan,
  Video,
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ElegantBackdrop, GlassSurface } from '@/components/GlassUI';
import { useCallCoordinator } from '@/features/calls/CallContext';
import { useChannelPeerPresence } from '@/features/chat/useChannelPeerPresence';
import { formatJoinedDate } from '@/features/profile/types';
import {
  blockUserAccount,
  refreshBlockingState,
  unblockUserAccount,
  useBlockingState,
} from '@/services/blocking';
import {
  type DiscoveredUser,
  fetchUserProfile,
  openDirectChannel,
} from '@/services/stream-chat';
import { useTheme } from '@/theme/useTheme';
import { fonts as tf } from '@/theme/tokens';

export default function ContactDetailScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const router = useRouter();
  const { colors, glass, isDark, isGlassTheme, TOUCH } = useTheme();
  const { startOneToOneCall } = useCallCoordinator();

  const peerId = id && id !== 'sample-user' ? id : null;
  const [profile, setProfile] = useState<DiscoveredUser | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(Boolean(peerId));
  const [openingChat, setOpeningChat] = useState(false);
  const [blockBusy, setBlockBusy] = useState(false);

  const { blockedIds } = useBlockingState();
  const isBlocked = Boolean(peerId && blockedIds.includes(peerId));

  const presence = useChannelPeerPresence({
    peerId: peerId ?? undefined,
  });

  useEffect(() => {
    if (!peerId) {
      return;
    }

    let active = true;
    void refreshBlockingState();
    void fetchUserProfile(peerId)
      .then((res) => {
        if (active && res) setProfile(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingProfile(false);
      });

    return () => {
      active = false;
    };
  }, [peerId]);

  const displayName =
    profile?.name ||
    (typeof name === 'string' && name.trim() ? name.trim() : 'Contact');
  const avatarUri = profile?.image ?? presence.peerImage ?? null;

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/contacts');
    }
  };

  const handleOpenChat = async () => {
    if (!peerId || openingChat) return;
    setOpeningChat(true);
    try {
      const { channelId } = await openDirectChannel(peerId);
      router.replace({
        pathname: '/chat/[id]',
        params: { id: channelId, name: displayName, peerId },
      });
    } catch (err) {
      Alert.alert(
        'Could not open chat',
        err instanceof Error && err.message ? err.message : 'Please try again.'
      );
    } finally {
      setOpeningChat(false);
    }
  };

  const handleToggleBlock = () => {
    if (!peerId || blockBusy) return;
    if (isBlocked) {
      Alert.alert(
        `Unblock ${displayName}?`,
        `${displayName} will be removed from your blocked list.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Unblock',
            onPress: () => {
              setBlockBusy(true);
              void unblockUserAccount(peerId)
                .catch((err) => {
                  Alert.alert(
                    'Could not unblock contact',
                    err instanceof Error ? err.message : 'Please try again.'
                  );
                })
                .finally(() => setBlockBusy(false));
            },
          },
        ]
      );
      return;
    }

    Alert.alert(
      `Block ${displayName}?`,
      `You can unblock ${displayName} later from Settings > Privacy > Blocked users.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: () => {
            setBlockBusy(true);
            void blockUserAccount({
              id: peerId,
              name: displayName,
              image: avatarUri,
            })
              .catch((err) => {
                Alert.alert(
                  'Could not block contact',
                  err instanceof Error ? err.message : 'Please try again.'
                );
              })
              .finally(() => setBlockBusy(false));
          },
        },
      ]
    );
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

        <View
          style={[
            styles.topBar,
            {
              backgroundColor: isGlassTheme ? glass.barBg : colors.surface,
              borderBottomColor: isGlassTheme ? glass.border : colors.line,
            },
          ]}
        >
          <TouchableOpacity
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Back"
            style={[
              styles.backBtn,
              {
                minWidth: TOUCH,
                minHeight: TOUCH,
                backgroundColor: colors.background,
                borderColor: colors.line,
              },
            ]}
          >
            <ChevronLeft size={22} color={colors.text} strokeWidth={2.2} />
          </TouchableOpacity>
          <Text style={[styles.topTitle, { color: colors.text }]}>
            Contact
          </Text>
          <View style={styles.topSpacer} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <GlassSurface style={styles.card} borderRadius={22}>
            <View
              style={[styles.avatar, { backgroundColor: colors.accentSoft }]}
            >
              {avatarUri ? (
                <Image
                  source={{ uri: avatarUri }}
                  style={styles.avatarImg}
                  contentFit="cover"
                />
              ) : (
                <Text style={[styles.avatarText, { color: colors.text }]}>
                  {(displayName[0] || 'T').toUpperCase()}
                </Text>
              )}
            </View>

            <Text style={[styles.title, { color: colors.text }]}>
              {displayName}
            </Text>

            {profile?.username ? (
              <View style={styles.handleRow}>
                <AtSign size={14} color={colors.accentText} />
                <Text style={[styles.handleText, { color: colors.accentText }]}>
                  {profile.username}
                </Text>
              </View>
            ) : null}

            <View style={styles.presenceRow}>
              {presence.isOnline ? (
                <View
                  style={[styles.onlineDot, { backgroundColor: colors.online }]}
                />
              ) : null}
              <Text
                style={[
                  styles.sub,
                  {
                    color: presence.isOnline ? colors.onlineText : colors.muted,
                  },
                ]}
              >
                {peerId
                  ? presence.statusLabel
                  : 'Select a user from Contacts or Chats to message or call.'}
              </Text>
            </View>

            {peerId ? (
              <View style={styles.actions}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  disabled={openingChat}
                  accessibilityRole="button"
                  accessibilityLabel="Message contact"
                  style={[
                    styles.primaryBtn,
                    { backgroundColor: colors.accent, minHeight: TOUCH },
                  ]}
                  onPress={() => {
                    void handleOpenChat();
                  }}
                >
                  {openingChat ? (
                    <ActivityIndicator size="small" color={colors.onAccent} />
                  ) : (
                    <>
                      <MessageSquare size={18} color={colors.onAccent} />
                      <Text
                        style={[
                          styles.btnText,
                          { color: colors.onAccent },
                        ]}
                      >
                        Message
                      </Text>
                    </>
                  )}
                </TouchableOpacity>

                <View style={styles.secondaryRow}>
                  <TouchableOpacity
                    activeOpacity={0.82}
                    accessibilityRole="button"
                    accessibilityLabel="Voice Call"
                    style={[
                      styles.secondaryBtn,
                      {
                        backgroundColor: colors.accentSoft,
                        minHeight: TOUCH,
                      },
                    ]}
                    onPress={() => {
                      void startOneToOneCall({
                        peerId,
                        peerName: displayName,
                        peerImage: avatarUri,
                        video: false,
                      });
                    }}
                  >
                    <Phone size={18} color={colors.accentText} />
                    <Text
                      style={[
                        styles.btnText,
                        { color: colors.accentText },
                      ]}
                    >
                      Voice Call
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.82}
                    accessibilityRole="button"
                    accessibilityLabel="Video Call"
                    style={[
                      styles.secondaryBtn,
                      {
                        backgroundColor: colors.accentSoft,
                        minHeight: TOUCH,
                      },
                    ]}
                    onPress={() => {
                      void startOneToOneCall({
                        peerId,
                        peerName: displayName,
                        peerImage: avatarUri,
                        video: true,
                      });
                    }}
                  >
                    <Video size={18} color={colors.accentText} />
                    <Text
                      style={[
                        styles.btnText,
                        { color: colors.accentText },
                      ]}
                    >
                      Video Call
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}
          </GlassSurface>

          {peerId ? (
            <>
              <GlassSurface style={styles.detailsCard} borderRadius={20}>
                {loadingProfile && !profile ? (
                  <View style={styles.loadingRow}>
                    <ActivityIndicator size="small" color={colors.accentText} />
                    <Text style={[styles.detailText, { color: colors.muted }]}>
                      Loading profile…
                    </Text>
                  </View>
                ) : (
                  <>
                    <View style={styles.detailRow}>
                      <Text style={[styles.detailKey, { color: colors.muted }]}>
                        About
                      </Text>
                      <Text style={[styles.detailText, { color: colors.text }]}>
                        {profile?.about || 'Hey there! I am using Textlio.'}
                      </Text>
                    </View>
                    <View
                      style={[styles.divider, { backgroundColor: colors.line }]}
                    />
                    <View style={styles.detailRow}>
                      <Text style={[styles.detailKey, { color: colors.muted }]}>
                        Phone number
                      </Text>
                      <Text style={[styles.detailText, { color: colors.text }]}>
                        {profile?.phone || 'Not shared'}
                      </Text>
                    </View>
                    {profile?.joinedAt ? (
                      <>
                        <View
                          style={[
                            styles.divider,
                            { backgroundColor: colors.line },
                          ]}
                        />
                        <View style={styles.detailRow}>
                          <Text
                            style={[styles.detailKey, { color: colors.muted }]}
                          >
                            Joined
                          </Text>
                          <Text
                            style={[styles.detailText, { color: colors.text }]}
                          >
                            {formatJoinedDate(profile.joinedAt)}
                          </Text>
                        </View>
                      </>
                    ) : null}
                  </>
                )}
              </GlassSurface>

              <GlassSurface style={styles.detailsCard} borderRadius={20}>
                <TouchableOpacity
                  onPress={handleToggleBlock}
                  disabled={blockBusy}
                  activeOpacity={0.78}
                  accessibilityRole="button"
                  accessibilityLabel={
                    isBlocked ? `Unblock ${displayName}` : `Block ${displayName}`
                  }
                  style={[styles.blockRow, { minHeight: TOUCH }]}
                >
                  <ShieldBan
                    size={19}
                    color={isBlocked ? colors.accentText : colors.danger}
                  />
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.blockTitle,
                        {
                          color: isBlocked ? colors.accentText : colors.danger,
                        },
                      ]}
                    >
                      {isBlocked
                        ? `Unblock ${displayName}`
                        : `Block ${displayName}`}
                    </Text>
                    <Text style={[styles.detailKey, { color: colors.muted }]}>
                      {isBlocked
                        ? 'Currently blocked · Tap to unblock'
                        : 'Block user from their profile'}
                    </Text>
                  </View>
                  {blockBusy ? (
                    <ActivityIndicator
                      size="small"
                      color={isBlocked ? colors.accentText : colors.danger}
                    />
                  ) : null}
                </TouchableOpacity>
              </GlassSurface>
            </>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontSize: 18,
    fontFamily: tf.bold,
  },
  topSpacer: {
    width: 44,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 32,
    gap: 14,
  },
  card: {
    padding: 20,
    alignItems: 'center',
    gap: 6,
  },
  avatar: {
    width: 86,
    height: 86,
    borderRadius: 43,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: 4,
  },
  avatarImg: {
    width: 86,
    height: 86,
    borderRadius: 43,
  },
  avatarText: {
    fontSize: 32,
    fontFamily: tf.display,
  },
  title: {
    fontSize: 22,
    fontFamily: tf.display,
    textAlign: 'center',
  },
  handleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  handleText: {
    fontSize: 14,
    fontFamily: tf.semibold,
  },
  presenceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  onlineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  sub: {
    fontSize: 14,
    fontFamily: tf.medium,
    textAlign: 'center',
  },
  actions: {
    width: '100%',
    marginTop: 14,
    gap: 10,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 999,
    paddingVertical: 13,
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderRadius: 999,
    paddingVertical: 12,
  },
  btnText: {
    fontSize: 15,
    fontFamily: tf.bold,
  },
  detailsCard: {
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
  },
  detailRow: {
    paddingVertical: 12,
    gap: 4,
  },
  detailKey: {
    fontSize: 12,
    fontFamily: tf.semibold,
  },
  detailText: {
    fontSize: 15,
    lineHeight: 21,
    fontFamily: tf.regular,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  blockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  blockTitle: {
    fontSize: 15,
    fontFamily: tf.bold,
  },
});
