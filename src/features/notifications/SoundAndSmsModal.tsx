import {
  type AudioSource,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
} from 'expo-audio';
import {
  BellRing,
  Check,
  MessageSquare,
  PhoneCall,
  Play,
  Smartphone,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GlassSurface } from '@/components/GlassUI';
import { useTheme } from '@/theme/useTheme';

import { triggerDemoSmsPopup } from './SmsPopupBannerHost';
import {
  BUILTIN_SOUNDS,
  type SmsNotificationMode,
  hydrateSoundPreferences,
  importSoundFileFromPhone,
  removeCustomPhoneSound,
  resolveAudioSourceById,
  setRingtoneSelection,
  setSmsNotificationMode,
  setSmsToneSelection,
  useSoundPreferences,
} from './soundPreferences';
import { fonts as tf } from '@/theme/tokens';

export type SoundModalInitialTab = 'sms' | 'ringtone';

function AudioPreviewRunner({
  source,
  onEnded,
}: {
  source: AudioSource;
  onEnded: () => void;
}) {
  const player = useAudioPlayer(source, { updateInterval: 200 });
  const playback = useAudioPlayerStatus(player);

  useEffect(() => {
    void setAudioModeAsync({
      allowsRecording: false,
      playsInSilentMode: true,
    }).catch(() => {});
    try {
      player.play();
    } catch {
      // play triggered when source loads
    }
    return () => {
      try {
        player.pause();
      } catch {
        // ignore cleanup error
      }
    };
  }, [player]);

  useEffect(() => {
    if (playback.didJustFinish) {
      onEnded();
    }
  }, [onEnded, playback.didJustFinish]);

  return null;
}

export function SoundAndSmsModal({
  visible,
  initialTab = 'sms',
  onClose,
}: {
  visible: boolean;
  initialTab?: SoundModalInitialTab;
  onClose: () => void;
}) {
  const { colors, glass } = useTheme();
  const prefs = useSoundPreferences();

  const [tab, setTab] = useState<SoundModalInitialTab>(initialTab);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    void hydrateSoundPreferences();
  }, []);

  const handleClose = () => {
    setPreviewId(null);
    onClose();
  };

  const handleTogglePreview = (id: string) => {
    if (previewId === id) {
      setPreviewId(null);
      return;
    }
    const src = resolveAudioSourceById(id, prefs.customSounds);
    if (!src) {
      Alert.alert(
        'Phone / System Default',
        'Uses your phone’s native notification / ringtone setting when alerts arrive.'
      );
      return;
    }
    setPreviewId(id);
  };

  const handleImport = async () => {
    if (importing) return;
    setImporting(true);
    setPreviewId(null);
    try {
      const target = tab === 'ringtone' ? 'ringtone' : 'sms';
      const added = await importSoundFileFromPhone(target);
      if (added) {
        Alert.alert(
          'Sound imported',
          `"${added.label}" is now set as your ${
            target === 'ringtone' ? 'incoming call ringtone' : 'SMS alert sound'
          }.`
        );
      }
    } catch (err) {
      Alert.alert(
        'Import audio',
        err instanceof Error && err.message
          ? err.message
          : 'Could not import audio from phone.'
      );
    } finally {
      setImporting(false);
    }
  };

  const handleTestSmsPopup = () => {
    const activeToneSource = resolveAudioSourceById(
      prefs.smsToneId,
      prefs.customSounds
    );
    triggerDemoSmsPopup({
      senderName: 'Textlio Messages',
      messageText: 'New SMS style notification pop-up active!',
      soundSource: activeToneSource,
    });
  };

  const previewSource = previewId
    ? resolveAudioSourceById(previewId, prefs.customSounds)
    : null;

  const selectedId = tab === 'ringtone' ? prefs.ringtoneId : prefs.smsToneId;

  const selectSound = (id: string) => {
    if (tab === 'ringtone') {
      void setRingtoneSelection(id);
    } else {
      void setSmsToneSelection(id);
    }
  };

  const orderedBuiltins =
    tab === 'ringtone'
      ? BUILTIN_SOUNDS
      : [...BUILTIN_SOUNDS].sort((a, b) => {
          if (a.id === 'cute-pop-sms') return -1;
          if (b.id === 'cute-pop-sms') return 1;
          return 0;
        });

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <SafeAreaView
        style={[styles.safe, { backgroundColor: colors.background }]}
        edges={['top', 'bottom']}
      >
        {visible && previewSource ? (
          <AudioPreviewRunner
            key={previewId!}
            source={previewSource}
            onEnded={() => setPreviewId(null)}
          />
        ) : null}

        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>
            Ringtones & Notification SMS
          </Text>
          <Pressable
            onPress={handleClose}
            style={[styles.closeBtn, { backgroundColor: colors.surfaceStrong }]}
          >
            <X size={18} color={colors.text} />
          </Pressable>
        </View>

        <View
          style={[
            styles.segment,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}
        >
          <Pressable
            onPress={() => {
              setPreviewId(null);
              setTab('sms');
            }}
            style={[
              styles.segBtn,
              tab === 'sms' && { backgroundColor: colors.accent },
            ]}
          >
            <MessageSquare
              size={15}
              color={tab === 'sms' ? colors.onAccent : colors.muted}
            />
            <Text
              style={[
                styles.segText,
                { color: tab === 'sms' ? colors.onAccent : colors.muted },
              ]}
            >
              Notification SMS
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              setPreviewId(null);
              setTab('ringtone');
            }}
            style={[
              styles.segBtn,
              tab === 'ringtone' && { backgroundColor: colors.accent },
            ]}
          >
            <PhoneCall
              size={15}
              color={tab === 'ringtone' ? colors.onAccent : colors.muted}
            />
            <Text
              style={[
                styles.segText,
                { color: tab === 'ringtone' ? colors.onAccent : colors.muted },
              ]}
            >
              Call Ringtone
            </Text>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}
        >
          {tab === 'sms' ? (
            <>
              {/* POP-UP STYLE SMS NOTIFICATION PREVIEW */}
              <GlassSurface style={styles.smsPreviewWrap} borderRadius={22}>
                <View style={styles.smsPreviewTop}>
                  <Text style={[styles.smsSectionLabel, { color: colors.muted }]}>
                    POP-UP SMS NOTIFICATION STYLE
                  </Text>
                  <Pressable
                    onPress={handleTestSmsPopup}
                    style={[
                      styles.testPill,
                      { backgroundColor: colors.accentSoft },
                    ]}
                  >
                    <BellRing size={13} color={colors.accentText} />
                    <Text style={[styles.testPillText, { color: colors.accentText }]}>
                      Preview Pop-Up
                    </Text>
                  </Pressable>
                </View>

                <View
                  style={[
                    styles.mockPopupCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: glass.border,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.mockSmsIcon,
                      { backgroundColor: colors.accent },
                    ]}
                  >
                    <MessageSquare size={17} color={colors.onAccent} />
                  </View>
                  <View style={styles.mockPopupText}>
                    <View style={styles.mockPopupHead}>
                      <Text style={[styles.mockSender, { color: colors.text }]}>
                        Sarah · SMS Alert
                      </Text>
                      <Text style={[styles.mockNow, { color: colors.muted }]}>
                        now
                      </Text>
                    </View>
                    <Text
                      style={[styles.mockMsg, { color: colors.muted }]}
                      numberOfLines={1}
                    >
                      Hey! Are we still meeting at 5?
                    </Text>
                  </View>
                </View>

                {/* CHOOSE POP-UP NOTIFICATION VS PHONE DEFAULT */}
                <View style={styles.modeRow}>
                  {[
                    {
                      key: 'in-app-popup' as SmsNotificationMode,
                      label: 'Use Textlio SMS Pop-Up',
                      Icon: MessageSquare,
                    },
                    {
                      key: 'phone-system' as SmsNotificationMode,
                      label: 'Use Phone SMS Alert',
                      Icon: Smartphone,
                    },
                  ].map(({ key, label, Icon }) => {
                    const active = prefs.smsMode === key;
                    return (
                      <Pressable
                        key={key}
                        onPress={() => {
                          void setSmsNotificationMode(key);
                        }}
                        style={[
                          styles.modePill,
                          {
                            backgroundColor: active
                              ? colors.accent
                              : colors.background,
                            borderColor: active ? colors.accent : colors.line,
                          },
                        ]}
                      >
                        <Icon
                          size={14}
                          color={active ? colors.onAccent : colors.text}
                        />
                        <Text
                          style={[
                            styles.modeText,
                            { color: active ? colors.onAccent : colors.text },
                          ]}
                          numberOfLines={1}
                        >
                          {label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </GlassSurface>
            </>
          ) : null}

          {/* IMPORT FROM PHONE */}
          <Pressable
            disabled={importing}
            onPress={() => {
              void handleImport();
            }}
            style={[
              styles.importBtn,
              {
                backgroundColor: colors.accentSoft,
                borderColor: glass.border,
              },
            ]}
          >
            {importing ? (
              <ActivityIndicator size="small" color={colors.accentText} />
            ) : (
              <Upload size={18} color={colors.accentText} />
            )}
            <Text style={[styles.importText, { color: colors.accentText }]}>
              {importing
                ? 'Importing audio…'
                : tab === 'ringtone'
                  ? 'Import Ringtone Audio from Phone'
                  : 'Import SMS / Notification Tone from Phone'}
            </Text>
          </Pressable>

          {/* CUSTOM IMPORTED PHONE SOUNDS */}
          {prefs.customSounds.length > 0 ? (
            <View style={styles.group}>
              <Text style={[styles.groupTitle, { color: colors.muted }]}>
                FROM YOUR PHONE ({prefs.customSounds.length})
              </Text>
              <GlassSurface borderRadius={20}>
                {prefs.customSounds.map((sound, idx) => {
                  const selected = selectedId === sound.id;
                  const playing = previewId === sound.id;
                  return (
                    <View
                      key={sound.id}
                      style={[
                        styles.soundRow,
                        idx > 0 && {
                          borderTopWidth: StyleSheet.hairlineWidth,
                          borderTopColor: colors.line,
                        },
                      ]}
                    >
                      <Pressable
                        onPress={() => handleTogglePreview(sound.id)}
                        style={[
                          styles.playCircle,
                          { backgroundColor: colors.accentSoft },
                        ]}
                      >
                        {playing ? (
                          <Square
                            size={14}
                            color={colors.accentText}
                            fill={colors.accentText}
                          />
                        ) : (
                          <Play
                            size={14}
                            color={colors.accentText}
                            fill={colors.accentText}
                          />
                        )}
                      </Pressable>

                      <Pressable
                        style={styles.soundBody}
                        onPress={() => selectSound(sound.id)}
                      >
                        <Text
                          style={[styles.soundLabel, { color: colors.text }]}
                          numberOfLines={1}
                        >
                          {sound.label}
                        </Text>
                        <Text style={[styles.soundDesc, { color: colors.muted }]}>
                          Imported from phone
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => {
                          if (previewId === sound.id) setPreviewId(null);
                          void removeCustomPhoneSound(sound.id);
                        }}
                        hitSlop={8}
                        style={{ marginRight: 8 }}
                      >
                        <Trash2 size={15} color={colors.danger} />
                      </Pressable>

                      <Pressable
                        onPress={() => selectSound(sound.id)}
                        style={[
                          styles.radio,
                          {
                            borderColor: selected
                              ? colors.accent
                              : colors.muted,
                            backgroundColor: selected
                              ? colors.accent
                              : 'transparent',
                          },
                        ]}
                      >
                        {selected ? (
                          <Check size={13} color="#FFFFFF" strokeWidth={3} />
                        ) : null}
                      </Pressable>
                    </View>
                  );
                })}
              </GlassSurface>
            </View>
          ) : null}

          {/* INCLUDED / BUILT-IN RINGTONE & SMS AUDIO */}
          <View style={styles.group}>
            <Text style={[styles.groupTitle, { color: colors.muted }]}>
              INCLUDED AUDIO & PHONE DEFAULT
            </Text>
            <GlassSurface borderRadius={20}>
              {orderedBuiltins.map((item, idx) => {
                const selected = selectedId === item.id;
                const playing = previewId === item.id;
                return (
                  <View
                    key={item.id}
                    style={[
                      styles.soundRow,
                      idx > 0 && {
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderTopColor: colors.line,
                      },
                    ]}
                  >
                    <Pressable
                      onPress={() => handleTogglePreview(item.id)}
                      style={[
                        styles.playCircle,
                        { backgroundColor: colors.accentSoft },
                      ]}
                    >
                      {item.source === null ? (
                        <Smartphone size={15} color={colors.accentText} />
                      ) : playing ? (
                        <Square
                          size={14}
                          color={colors.accentText}
                          fill={colors.accentText}
                        />
                      ) : (
                        <Play
                          size={14}
                          color={colors.accentText}
                          fill={colors.accentText}
                        />
                      )}
                    </Pressable>

                    <Pressable
                      style={styles.soundBody}
                      onPress={() => selectSound(item.id)}
                    >
                      <Text
                        style={[styles.soundLabel, { color: colors.text }]}
                        numberOfLines={1}
                      >
                        {item.label}
                      </Text>
                      <Text
                        style={[styles.soundDesc, { color: colors.muted }]}
                        numberOfLines={1}
                      >
                        {item.description}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => selectSound(item.id)}
                      style={[
                        styles.radio,
                        {
                          borderColor: selected ? colors.accent : colors.muted,
                          backgroundColor: selected
                            ? colors.accent
                            : 'transparent',
                        },
                      ]}
                    >
                      {selected ? (
                        <Check size={13} color="#FFFFFF" strokeWidth={3} />
                      ) : null}
                    </Pressable>
                  </View>
                );
              })}
            </GlassSurface>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  title: { fontSize: 20, fontFamily: tf.display, flex: 1, marginRight: 10 },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segment: {
    flexDirection: 'row',
    marginHorizontal: 18,
    padding: 4,
    borderRadius: 999,
    marginBottom: 14,
    gap: 4,
  },
  segBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 999,
  },
  segText: { fontSize: 13.5, fontFamily: tf.bold },
  body: { paddingHorizontal: 18, paddingBottom: 32, gap: 14 },
  smsPreviewWrap: { padding: 14, gap: 12 },
  smsPreviewTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  smsSectionLabel: { fontSize: 12, fontFamily: tf.bold, letterSpacing: 0.6 },
  testPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  testPillText: { fontSize: 12, fontFamily: tf.bold },
  mockPopupCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: 1,
    padding: 12,
    gap: 11,
  },
  mockSmsIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mockPopupText: { flex: 1, minWidth: 0 },
  mockPopupHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mockSender: { fontSize: 14, fontFamily: tf.bold },
  mockNow: { fontSize: 12, fontFamily: tf.regular },
  mockMsg: { fontSize: 13, marginTop: 2, fontFamily: tf.regular },
  modeRow: { flexDirection: 'row', gap: 8 },
  modePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  modeText: { fontSize: 12, fontFamily: tf.bold },
  importBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    borderRadius: 999,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  importText: { fontSize: 14, fontFamily: tf.bold },
  group: { gap: 8 },
  groupTitle: {
    fontSize: 12,
    fontFamily: tf.bold,
    letterSpacing: 0.7,
    marginLeft: 4,
  },
  soundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
  },
  playCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  soundBody: { flex: 1, minWidth: 0 },
  soundLabel: { fontSize: 15, fontFamily: tf.bold },
  soundDesc: { fontSize: 12.5, marginTop: 2, fontFamily: tf.regular },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
