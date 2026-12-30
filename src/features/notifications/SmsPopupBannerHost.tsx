import {
  type AudioSource,
  setAudioModeAsync,
  useAudioPlayer,
} from 'expo-audio';
import { usePathname, useRouter } from 'expo-router';
import { MessageSquare, X } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isCallAudioActive } from '@/features/calls/callAudio';
import { GlassSurface } from '@/components/GlassUI';
import { useSettingsPreferences } from '@/features/settings/preferences';
import { isPairBlocked } from '@/services/blocking';
import {
  getChatClient,
  useStreamChatConnectionState,
} from '@/services/stream-chat';
import { useTheme } from '@/theme/useTheme';

import {
  getSoundPreferencesSnapshot,
  hydrateSoundPreferences,
  resolveAudioSourceById,
} from './soundPreferences';
import { fonts as tf } from '@/theme/tokens';

interface SmsBannerPayload {
  id: string;
  senderName: string;
  messageText: string;
  channelId?: string;
  peerId?: string;
  soundSource: AudioSource;
  audioOnly?: boolean;
}

type BannerListener = (payload: SmsBannerPayload) => void;
const bannerListeners = new Set<BannerListener>();

export function triggerDemoSmsPopup(params: {
  senderName: string;
  messageText: string;
  soundSource: AudioSource;
}) {
  const payload: SmsBannerPayload = {
    id: `demo-${Date.now()}`,
    senderName: params.senderName,
    messageText: params.messageText,
    soundSource: params.soundSource,
  };
  bannerListeners.forEach((l) => l(payload));
}

function SmsToneOneShotPlayer({ source }: { source: AudioSource }) {
  const player = useAudioPlayer(source);

  useEffect(() => {
    // A sound here would take over the call's audio and break up the voice.
    if (isCallAudioActive()) return;
    void setAudioModeAsync({
      allowsRecording: false,
      playsInSilentMode: true,
    }).catch(() => {});
    try {
      player.play();
    } catch {
      // ignore setup timing issue
    }
    return () => {
      try {
        player.pause();
      } catch {
        // ignore dispose error
      }
    };
  }, [player]);

  return null;
}

export function SmsPopupBannerHost() {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const chatState = useStreamChatConnectionState();
  const settingsPrefs = useSettingsPreferences();

  const [banner, setBanner] = useState<SmsBannerPayload | null>(null);

  useEffect(() => {
    void hydrateSoundPreferences();
  }, []);

  useEffect(() => {
    const listener: BannerListener = (payload) => {
      setBanner(payload);
    };
    bannerListeners.add(listener);
    return () => {
      bannerListeners.delete(listener);
    };
  }, []);

  useEffect(() => {
    if (!banner) return;
    const timer = setTimeout(() => {
      setBanner((cur) => (cur?.id === banner.id ? null : cur));
    }, 4500);
    return () => clearTimeout(timer);
  }, [banner]);

  useEffect(() => {
    const client = getChatClient();
    const myUserId = client?.userID;
    if (!client || !myUserId) return;

    const sub = client.on('message.new', (event) => {
      const msg = event.message;
      const senderId = msg?.user?.id;
      if (!msg || !senderId || senderId === myUserId) return;
      if (isPairBlocked(senderId)) return;

      const cid = event.cid || '';
      const channelId = cid.includes(':') ? cid.split(':')[1] : cid;

      // Avoid showing pop-up if user is already viewing this exact chat screen.
      if (channelId && pathname.includes(channelId)) {
        return;
      }

      if (!settingsPrefs.messageNotifications || !settingsPrefs.inAppBanners) {
        return;
      }

      const soundPrefs = getSoundPreferencesSnapshot();
      const soundSource =
        settingsPrefs.sounds && soundPrefs.smsToneId
          ? resolveAudioSourceById(soundPrefs.smsToneId, soundPrefs.customSounds)
          : null;

      if (soundPrefs.smsMode === 'phone-system') {
        if (soundSource) {
          setBanner({
            id: msg.id,
            senderName: msg.user?.name?.trim() || 'New Message',
            messageText: '',
            soundSource,
            audioOnly: true,
          });
        }
        return;
      }

      setBanner({
        id: msg.id,
        senderName: msg.user?.name?.trim() || 'Textlio',
        messageText: settingsPrefs.showMessagePreviews
          ? msg.text?.trim() || 'Sent an attachment'
          : 'New message received',
        channelId,
        peerId: senderId,
        soundSource,
      });
    });

    return () => {
      sub.unsubscribe();
    };
  }, [
    chatState.status,
    pathname,
    settingsPrefs.inAppBanners,
    settingsPrefs.messageNotifications,
    settingsPrefs.showMessagePreviews,
    settingsPrefs.sounds,
  ]);

  if (!banner) return null;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.overlay,
        { top: Math.max(insets.top, 8) + 6 },
      ]}
    >
      {banner.soundSource ? (
        <SmsToneOneShotPlayer key={banner.id} source={banner.soundSource} />
      ) : null}

      {banner.audioOnly ? null : (
        <GlassSurface style={styles.card} borderRadius={22}>
          <Pressable
            style={styles.cardPress}
            onPress={() => {
              const target = banner.channelId;
              const sender = banner.senderName;
              const pid = banner.peerId;
              setBanner(null);
              if (target) {
                router.push({
                  pathname: '/chat/[id]',
                  params: {
                    id: target,
                    name: sender,
                    ...(pid ? { peerId: pid } : {}),
                  },
                });
              }
            }}
          >
            <View style={[styles.iconBox, { backgroundColor: colors.accent }]}>
              <MessageSquare size={18} color={colors.onAccent} />
            </View>

            <View style={styles.textCol}>
              <View style={styles.topRow}>
                <Text style={[styles.sender, { color: colors.text }]} numberOfLines={1}>
                  {banner.senderName}
                </Text>
                <Text style={[styles.badgeLabel, { color: colors.muted }]}>
                  SMS · now
                </Text>
              </View>
              <Text style={[styles.msg, { color: colors.muted }]} numberOfLines={2}>
                {banner.messageText}
              </Text>
            </View>

            <Pressable
              onPress={() => setBanner(null)}
              hitSlop={8}
              style={[styles.closeCircle, { backgroundColor: colors.surfaceStrong }]}
            >
              <X size={14} color={colors.text} />
            </Pressable>
          </Pressable>
        </GlassSurface>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 9999,
  },
  card: {
    elevation: 12,
  },
  cardPress: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: { flex: 1, minWidth: 0 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sender: { fontSize: 15, fontFamily: tf.bold, flex: 1 },
  badgeLabel: { fontSize: 12, fontFamily: tf.semibold },
  msg: { fontSize: 13.5, marginTop: 2, lineHeight: 18, fontFamily: tf.regular },
  closeCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
