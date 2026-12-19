import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { BellOff } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import {
  SoundAndSmsModal,
  type SoundModalInitialTab,
} from '@/features/notifications/SoundAndSmsModal';
import {
  hydrateSoundPreferences,
  resolveSoundLabel,
  useSoundPreferences,
} from '@/features/notifications/soundPreferences';
import {
  Container,
  SectionHeader,
  SettingsCard,
  SettingsRow,
} from '@/features/settings/components/SettingsList';
import {
  SettingsScreenContainer,
  SettingsTitle,
} from '@/features/settings/components/SettingsUI';
import { Sheet } from '@/features/settings/components/Sheet';
import {
  hydrateSettingsPreferences,
  setSettingsPreference,
  useSettingsPreferences,
} from '@/features/settings/preferences';
import { getChatClient } from '@/services/stream-chat';
import { useTheme } from '@/theme/useTheme';
import { fonts as tf } from '@/theme/tokens';

interface MutedChannelEntry {
  cid: string;
  name: string;
}

export default function NotificationsSettingsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const prefs = useSettingsPreferences();
  const soundPrefs = useSoundPreferences();

  const [mutedChats, setMutedChats] = useState<MutedChannelEntry[]>([]);
  const [loadingMuted, setLoadingMuted] = useState(false);
  const [mutedSheetOpen, setMutedSheetOpen] = useState(false);
  const [unmutingCid, setUnmutingCid] = useState<string | null>(null);
  const [soundModalOpen, setSoundModalOpen] = useState(false);
  const [soundModalTab, setSoundModalTab] = useState<SoundModalInitialTab>('sms');

  useEffect(() => {
    void hydrateSettingsPreferences();
    void hydrateSoundPreferences();
  }, []);

  const refreshMutedChats = useCallback(async () => {
    const client = getChatClient();
    const userId = client?.userID;
    if (!client || !userId) {
      setMutedChats([]);
      return;
    }

    setLoadingMuted(true);
    try {
      const channels = await client.queryChannelsAndHydrate({
        filter_conditions: { type: 'messaging', members: { $in: [userId] } },
        sort: [{ field: 'last_message_at', direction: -1 }],
        limit: 30,
        watch: false,
        state: true,
      });

      const nextMuted: MutedChannelEntry[] = [];
      for (const channel of channels) {
        if (!channel.muteStatus().muted) continue;

        const data = (channel.data ?? {}) as Record<string, unknown>;
        const explicitName =
          typeof data.name === 'string' && data.name.trim()
            ? data.name.trim()
            : '';

        let label = explicitName;
        if (!label) {
          const members = Object.values(channel.state?.members ?? {});
          const otherMember = members.find(
            (m) => m.user_id && m.user_id !== userId
          );
          label =
            otherMember?.user?.name?.trim() ||
            otherMember?.user_id ||
            'Conversation';
        }

        nextMuted.push({ cid: channel.cid, name: label });
      }
      setMutedChats(nextMuted);
    } catch {
      // Keep previous list if offline.
    } finally {
      setLoadingMuted(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refreshMutedChats();
    }, [refreshMutedChats])
  );

  const handleUnmute = async (cid: string) => {
    const client = getChatClient();
    if (!client) return;
    setUnmutingCid(cid);
    try {
      const [type, id] = cid.split(':');
      if (type && id) {
        const channel = client.channel(type, id);
        await channel.unmute();
        setMutedChats((prev) => prev.filter((item) => item.cid !== cid));
      }
    } catch {
      // Ignore unmute errors silently here.
    } finally {
      setUnmutingCid(null);
    }
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/settings');
    }
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SettingsScreenContainer onBack={handleBack}>
        <Container>
          <SettingsTitle>Notifications</SettingsTitle>

          <SectionHeader title="NOTIFICATION SMS & RINGTONE TOOLS" />
          <SettingsCard>
            <SettingsRow
              label="Notification SMS pop-up"
              subtitle={
                soundPrefs.smsMode === 'in-app-popup'
                  ? 'Pop-up SMS alert active'
                  : 'Using phone notification mode'
              }
              value={resolveSoundLabel(
                soundPrefs.smsToneId,
                soundPrefs.customSounds
              )}
              onPress={() => {
                setSoundModalTab('sms');
                setSoundModalOpen(true);
              }}
            />
            <SettingsRow
              label="Incoming call ringtone"
              value={resolveSoundLabel(
                soundPrefs.ringtoneId,
                soundPrefs.customSounds
              )}
              onPress={() => {
                setSoundModalTab('ringtone');
                setSoundModalOpen(true);
              }}
            />
            <SettingsRow
              label="Muted chats"
              value={String(mutedChats.length)}
              showChevron={false}
              onPress={() => {
                void refreshMutedChats();
                setMutedSheetOpen(true);
              }}
            />
          </SettingsCard>

          <View style={styles.groupGap} />

          <SectionHeader title="ALERT PREFERENCES" />
          <SettingsCard>
            <SettingsRow
              label="Message notifications"
              subtitle="Push for every new message"
              switchValue={prefs.messageNotifications}
              onSwitchChange={(value) => {
                void setSettingsPreference('messageNotifications', value);
              }}
            />
            <SettingsRow
              label="Group notifications"
              switchValue={prefs.groupNotifications}
              onSwitchChange={(value) => {
                void setSettingsPreference('groupNotifications', value);
              }}
            />
            <SettingsRow
              label="Show message previews"
              subtitle="Hide text in alerts"
              switchValue={prefs.showMessagePreviews}
              onSwitchChange={(value) => {
                void setSettingsPreference('showMessagePreviews', value);
              }}
            />
            <SettingsRow
              label="In-app banners"
              switchValue={prefs.inAppBanners}
              onSwitchChange={(value) => {
                void setSettingsPreference('inAppBanners', value);
              }}
            />
            <SettingsRow
              label="Sounds"
              switchValue={prefs.sounds}
              onSwitchChange={(value) => {
                void setSettingsPreference('sounds', value);
              }}
            />
          </SettingsCard>
        </Container>
      </SettingsScreenContainer>

      <SoundAndSmsModal
        key={soundModalOpen ? soundModalTab : 'closed'}
        visible={soundModalOpen}
        initialTab={soundModalTab}
        onClose={() => setSoundModalOpen(false)}
      />

      <Sheet
        visible={mutedSheetOpen}
        title="Muted chats"
        onClose={() => setMutedSheetOpen(false)}
      >
        <Text style={[styles.mutedDesc, { color: colors.muted }]}>
          {mutedChats.length > 0
            ? 'Tap Unmute to re-enable alerts for a conversation.'
            : 'No conversations are currently muted.'}
        </Text>
        {loadingMuted ? (
          <View style={styles.mutedEmpty}>
            <ActivityIndicator size="small" color={colors.accentText} />
            <Text style={[styles.mutedEmptyText, { color: colors.muted }]}>
              Checking muted chats…
            </Text>
          </View>
        ) : mutedChats.length === 0 ? (
          <View style={styles.mutedEmpty}>
            <BellOff size={28} color={colors.muted} />
            <Text style={[styles.mutedEmptyText, { color: colors.muted }]}>
              You have not muted any chats.
            </Text>
          </View>
        ) : (
          <View style={styles.mutedList}>
            {mutedChats.map((entry) => (
              <View
                key={entry.cid}
                style={[styles.mutedRow, { borderBottomColor: colors.line }]}
              >
                <Text
                  style={[styles.mutedName, { color: colors.text }]}
                  numberOfLines={1}
                >
                  {entry.name}
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    void handleUnmute(entry.cid);
                  }}
                  disabled={unmutingCid === entry.cid}
                  style={[
                    styles.unmutePill,
                    { borderColor: colors.accentText },
                  ]}
                >
                  <Text
                    style={[styles.unmuteText, { color: colors.accentText }]}
                  >
                    {unmutingCid === entry.cid ? 'Unmuting…' : 'Unmute'}
                  </Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  groupGap: {
    height: 16,
  },
  mutedEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    gap: 8,
  },
  mutedEmptyText: {
    fontSize: 14,
    textAlign: 'center',
    fontFamily: tf.regular,
  },
  mutedList: {
    gap: 2,
  },
  mutedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  mutedName: {
    fontSize: 16,
    fontFamily: tf.semibold,
    flex: 1,
    marginRight: 12,
  },
  unmutePill: {
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  unmuteText: {
    fontSize: 13,
    fontFamily: tf.bold,
  },
  mutedDesc: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
    fontFamily: tf.regular,
  },
});
