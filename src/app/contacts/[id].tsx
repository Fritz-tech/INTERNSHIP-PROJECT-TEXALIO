import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft, MessageSquare, Phone, ShieldBan, Video } from 'lucide-react-native';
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

import { ElegantBackdrop } from '@/components/GlassUI';
import { ScalePressable } from '@/components/ScalePressable';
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
import { getAvatarColors, getInitials } from '@/theme/avatarTints';
import { useTheme } from '@/theme/useTheme';
import { fonts as tf } from '@/theme/tokens';

export default function ContactDetailScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const router = useRouter();
  const { colors, glass, fonts, isDark, isGlassTheme } = useTheme();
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

  const tint = getAvatarColors(displayName, isDark);
  const cardBg = isGlassTheme ? glass.cardBg : colors.surface;
  const firstName = displayName.split(' ')[0];

  const startCall = (video: boolean) => {
    if (!peerId) return;
    void startOneToOneCall({ peerId, peerName: displayName, peerImage: avatarUri, video });
  };

  const actions = [
    { key: 'message', label: 'Message', Icon: MessageSquare, onPress: () => void handleOpenChat() },
    { key: 'voice', label: 'Voice', Icon: Phone, onPress: () => startCall(false) },
    { key: 'video', label: 'Video', Icon: Video, onPress: () => startCall(true) },
  ];

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
        <ElegantBackdrop />

        <View style={styles.topBar}>
          <TouchableOpacity
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Back"
            style={[styles.roundBtn, { backgroundColor: cardBg }]}
          >
            <ChevronLeft size={22} color={colors.text} strokeWidth={2.2} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.hero}>
            <View style={[styles.avatar, { backgroundColor: tint.bg }]}>
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.avatarImg} contentFit="cover" />
              ) : (
                <Text style={[styles.avatarText, { color: tint.fg, fontFamily: fonts.displaySemibold }]}>
                  {getInitials(displayName).slice(0, 1)}
                </Text>
              )}
            </View>
            <Text style={[styles.title, { color: colors.text, fontFamily: fonts.display }]} numberOfLines={2}>
              {displayName}
            </Text>
            <Text style={[styles.sub, { color: colors.muted, fontFamily: fonts.regular }]} numberOfLines={2}>
              {peerId ? (
                <>
                  <Text
                    style={{
                      color: presence.isOnline ? colors.onlineText : colors.muted,
                      fontFamily: fonts.medium,
                    }}
                  >
                    {presence.statusLabel}
                  </Text>
                  {profile?.username ? ` · @${profile.username}` : ''}
                </>
              ) : (
                'Select a user from Contacts or Chats to message or call.'
              )}
            </Text>
            {profile?.about ? (
              <Text style={[styles.about, { color: colors.text, fontFamily: fonts.regular }]} numberOfLines={3}>
                {profile.about}
              </Text>
            ) : null}
          </View>

          {peerId ? (
            <>
              <View style={styles.actionGrid}>
                {actions.map(({ key, label, Icon, onPress }) => (
                  <ScalePressable
                    key={key}
                    onPress={onPress}
                    disabled={key === 'message' && openingChat}
                    scaleTo={0.95}
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    style={[styles.actionTile, { backgroundColor: cardBg }]}
                  >
                    {key === 'message' && openingChat ? (
                      <ActivityIndicator size="small" color={colors.accentText} />
                    ) : (
                      <Icon size={20} color={colors.accentText} strokeWidth={2} />
                    )}
                    <Text style={[styles.actionLabel, { color: colors.text, fontFamily: fonts.medium }]}>
                      {label}
                    </Text>
                  </ScalePressable>
                ))}
              </View>

              <View style={[styles.card, { backgroundColor: cardBg }]}>
                {loadingProfile && !profile ? (
                  <View style={styles.row}>
                    <ActivityIndicator size="small" color={colors.accentText} />
                    <Text style={[styles.rowTitle, { color: colors.muted, fontFamily: fonts.regular }]}>
                      Loading profile…
                    </Text>
                  </View>
                ) : (
                  <>
                    <View
                      style={[
                        styles.row,
                        profile?.joinedAt ? [styles.rowDivider, { borderBottomColor: colors.line }] : null,
                      ]}
                    >
                      <Text style={[styles.rowTitle, { color: colors.text, fontFamily: fonts.regular }]}>Phone</Text>
                      <Text style={[styles.rowValue, { color: colors.muted, fontFamily: fonts.regular }]}>
                        {profile?.phone || 'Not shared'}
                      </Text>
                    </View>
                    {profile?.joinedAt ? (
                      <View style={styles.row}>
                        <Text style={[styles.rowTitle, { color: colors.text, fontFamily: fonts.regular }]}>
                          Joined
                        </Text>
                        <Text style={[styles.rowValue, { color: colors.muted, fontFamily: fonts.regular }]}>
                          {formatJoinedDate(profile.joinedAt)}
                        </Text>
                      </View>
                    ) : null}
                  </>
                )}
              </View>

              <View style={[styles.card, { backgroundColor: cardBg }]}>
                <TouchableOpacity
                  onPress={handleToggleBlock}
                  disabled={blockBusy}
                  activeOpacity={0.78}
                  accessibilityRole="button"
                  accessibilityLabel={isBlocked ? `Unblock ${displayName}` : `Block ${displayName}`}
                  style={styles.row}
                >
                  <ShieldBan size={19} color={isBlocked ? colors.accentText : colors.danger} strokeWidth={2} />
                  <Text
                    style={[
                      styles.rowTitle,
                      { color: isBlocked ? colors.accentText : colors.danger, fontFamily: fonts.medium },
                    ]}
                  >
                    {isBlocked ? `Unblock ${firstName}` : `Block ${firstName}`}
                  </Text>
                  {blockBusy ? (
                    <ActivityIndicator size="small" color={isBlocked ? colors.accentText : colors.danger} />
                  ) : null}
                </TouchableOpacity>
              </View>
            </>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: { flexDirection: 'row', paddingHorizontal: 12, paddingTop: 8 },
  roundBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  scrollContent: { paddingBottom: 32 },
  hero: { alignItems: 'center', marginTop: 4, paddingHorizontal: 24 },
  avatar: {
    width: 104,
    height: 104,
    borderRadius: 52,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: 104, height: 104, borderRadius: 52 },
  avatarText: { fontSize: 40, includeFontPadding: false, fontFamily: tf.displaySemibold },
  title: { marginTop: 14, fontSize: 26, lineHeight: 31, letterSpacing: -0.3, textAlign: 'center', fontFamily: tf.display },
  sub: { marginTop: 4, fontSize: 14, textAlign: 'center', fontFamily: tf.regular },
  about: { marginTop: 6, fontSize: 14, lineHeight: 20, textAlign: 'center', fontFamily: tf.regular },
  actionGrid: { flexDirection: 'row', gap: 8, marginTop: 18, marginHorizontal: 16 },
  actionTile: { flex: 1, height: 72, borderRadius: 20, alignItems: 'center', justifyContent: 'center', gap: 6 },
  actionLabel: { fontSize: 12, includeFontPadding: false, fontFamily: tf.medium },
  card: { marginTop: 12, marginHorizontal: 16, borderRadius: 24, paddingVertical: 4, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
  rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth },
  rowTitle: { flex: 1, fontSize: 15, fontFamily: tf.regular },
  rowValue: { fontSize: 14, maxWidth: '55%', fontFamily: tf.regular },
});
