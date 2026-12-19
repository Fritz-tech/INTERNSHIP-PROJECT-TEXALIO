import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { Image } from 'expo-image';
import {
  ArrowRight,
  BookmarkPlus,
  Check,
  Disc3,
  Link2,
  Mic,
  Music2,
  Pause,
  Play,
  Search,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/useTheme';

import {
  type MusicTrack,
  deleteLibraryTrack,
  fetchMyMusicLibrary,
  pickAndUploadLocalAudioFile,
  saveTrackToLibrary,
  searchOnlineMusic,
  uploadAudioToLibrary,
} from './musicService';
import { fonts as tf } from '@/theme/tokens';

export interface MusicPickerModalProps {
  visible: boolean;
  onClose: () => void;
  /** When provided, rows include a "Use" / select action (e.g. for attaching to Status). */
  onSelectTrack?: (track: MusicTrack) => void;
  selectedTrackUrl?: string | null;
}

export function MusicPickerModal({
  visible,
  onClose,
  onSelectTrack,
  selectedTrackUrl,
}: MusicPickerModalProps) {
  const { colors, glass, isDark, isGlassTheme, fonts } = useTheme();
  const [tab, setTab] = useState<'online' | 'library'>('online');
  const [query, setQuery] = useState('');
  const [onlineTracks, setOnlineTracks] = useState<MusicTrack[]>([]);
  const [libraryTracks, setLibraryTracks] = useState<MusicTrack[]>([]);
  const [loadingOnline, setLoadingOnline] = useState(false);
  const [loadingLibrary, setLoadingLibrary] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  // Custom URL entry for adding direct streams
  const [showUrlForm, setShowUrlForm] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customUrl, setCustomUrl] = useState('');

  // Custom device audio recording (works immediately in existing APK via expo-audio)
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 200);
  const [recordingSec, setRecordingSec] = useState(0);

  // Active real-time audio player
  const [activeTrack, setActiveTrack] = useState<MusicTrack | null>(null);
  const player = useAudioPlayer(
    activeTrack?.audioUrl ? { uri: activeTrack.audioUrl } : null,
    { updateInterval: 250 }
  );
  const playback = useAudioPlayerStatus(player);

  const handleClose = () => {
    try {
      player.pause();
    } catch {
      // ignore cleanup error
    }
    setActiveTrack(null);
    onClose();
  };

  useEffect(() => {
    if (playback.didJustFinish) {
      try {
        player.pause();
        player.seekTo(0).catch(() => {});
      } catch {
        // ignore reset error
      }
    }
  }, [playback.didJustFinish, player]);

  useEffect(() => {
    if (!recorderState.isRecording) {
      return;
    }
    const started = Date.now();
    const timer = setInterval(() => {
      setRecordingSec(Math.max(1, Math.round((Date.now() - started) / 1000)));
    }, 300);
    return () => clearInterval(timer);
  }, [recorderState.isRecording]);

  const loadLibrary = useCallback(async () => {
    setLoadingLibrary(true);
    try {
      const tracks = await fetchMyMusicLibrary();
      setLibraryTracks(tracks);
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : 'Could not load music library.'
      );
    } finally {
      setLoadingLibrary(false);
    }
  }, []);

  const runOnlineSearch = useCallback(async (q: string) => {
    setLoadingOnline(true);
    setErrorText(null);
    try {
      const tracks = await searchOnlineMusic(q);
      setOnlineTracks(tracks);
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : 'Could not load online music.'
      );
    } finally {
      setLoadingOnline(false);
    }
  }, []);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    const task = Promise.resolve().then(async () => {
      if (!active) return;
      await Promise.all([loadLibrary(), runOnlineSearch('')]);
    });
    void task;
    return () => {
      active = false;
    };
  }, [loadLibrary, runOnlineSearch, visible]);

  const handleTogglePlay = async (track: MusicTrack) => {
    setErrorText(null);
    if (activeTrack?.audioUrl === track.audioUrl) {
      if (playback.playing) {
        player.pause();
      } else {
        await setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        }).catch(() => {});
        player.play();
      }
      return;
    }

    await setAudioModeAsync({
      allowsRecording: false,
      playsInSilentMode: true,
    }).catch(() => {});
    setActiveTrack(track);
    setTimeout(() => {
      try {
        player.play();
      } catch {
        // plays on load
      }
    }, 80);
  };

  const handleSaveOnlineToLibrary = async (track: MusicTrack) => {
    setSavingId(track.id);
    setErrorText(null);
    try {
      const saved = await saveTrackToLibrary({
        title: track.title,
        artist: track.artist,
        sourceType: 'online',
        audioUrl: track.audioUrl,
        coverUrl: track.coverUrl,
        durationSec: track.durationSec,
      });
      setLibraryTracks((prev) => [saved, ...prev]);
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : 'Could not save to library.'
      );
    } finally {
      setSavingId(null);
    }
  };

  const handleUploadFromDevice = async () => {
    setUploading(true);
    setErrorText(null);
    try {
      const track = await pickAndUploadLocalAudioFile();
      if (track) {
        setLibraryTracks((prev) => [track, ...prev]);
      }
    } catch (err) {
      Alert.alert(
        'Library upload',
        err instanceof Error && err.message
          ? err.message
          : 'Could not upload audio file.'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleRecordMusicToggle = async () => {
    setErrorText(null);
    if (recorderState.isRecording) {
      try {
        await recorder.stop();
        await setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        }).catch(() => {});
        const uri = recorder.uri;
        if (!uri) return;
        setUploading(true);
        const saved = await uploadAudioToLibrary({
          uri,
          fileName: `recording-${Date.now()}.m4a`,
          mimeType: 'audio/mp4',
          title: `My Recording (${new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })})`,
          artist: 'My Recording',
          durationSec: Math.max(1, recordingSec),
        });
        setLibraryTracks((prev) => [saved, ...prev]);
      } catch (err) {
        setErrorText(
          err instanceof Error ? err.message : 'Failed to save audio clip.'
        );
      } finally {
        setUploading(false);
      }
      return;
    }

    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Microphone required',
        'Allow microphone permission to record music or audio into your library.'
      );
      return;
    }

    await setAudioModeAsync({
      allowsRecording: true,
      playsInSilentMode: true,
    });
    await recorder.prepareToRecordAsync();
    recorder.record();
  };

  const handleSaveCustomUrl = async () => {
    const t = customTitle.trim();
    const u = customUrl.trim();
    if (!t || !/^https?:\/\//i.test(u)) {
      setErrorText('Enter a title and a valid http/https audio URL.');
      return;
    }

    setUploading(true);
    setErrorText(null);
    try {
      const saved = await saveTrackToLibrary({
        title: t,
        artist: 'My Library',
        sourceType: 'library',
        audioUrl: u,
      });
      setLibraryTracks((prev) => [saved, ...prev]);
      setCustomTitle('');
      setCustomUrl('');
      setShowUrlForm(false);
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : 'Could not save audio link.'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteLibrary = async (trackId: string) => {
    try {
      await deleteLibraryTrack(trackId);
      setLibraryTracks((prev) => prev.filter((item) => item.id !== trackId));
    } catch {
      // ignore delete errors
    }
  };

  const ink = isDark ? '#F4F4F8' : '#111116';
  const onInk = isDark ? '#111116' : '#FFFFFF';
  const cardBg = isGlassTheme ? glass.cardBg : colors.surface;

  const renderTrackRow = (track: MusicTrack, inLibrary: boolean) => {
    const isThis = activeTrack?.audioUrl === track.audioUrl;
    const isPlayingThis = isThis && playback.playing;
    const isSelected = selectedTrackUrl === track.audioUrl;

    return (
      <View
        key={track.id}
        style={[
          styles.trackRow,
          { backgroundColor: cardBg },
          isSelected && { borderColor: colors.accent, borderWidth: 1.5 },
        ]}
      >
        <Pressable
          onPress={() => {
            void handleTogglePlay(track);
          }}
          style={[styles.coverBox, { backgroundColor: colors.accentSoft }]}
          accessibilityRole="button"
          accessibilityLabel={`${isPlayingThis ? 'Pause' : 'Play'} ${track.title}`}
        >
          {track.coverUrl ? (
            <Image source={{ uri: track.coverUrl }} style={styles.coverImg} contentFit="cover" />
          ) : (
            <Music2 size={20} color={colors.accentText} />
          )}
          <View style={[styles.playBadgeOverlay, isThis && styles.playBadgeActive]}>
            {isPlayingThis ? (
              <Pause size={16} color="#FFFFFF" fill="#FFFFFF" />
            ) : (
              <Play size={16} color="#FFFFFF" fill="#FFFFFF" />
            )}
          </View>
        </Pressable>

        <View style={styles.trackMeta}>
          <Text
            style={[styles.trackTitle, { color: colors.text, fontFamily: fonts.semibold }]}
            numberOfLines={1}
          >
            {track.title}
          </Text>
          <View style={styles.trackSubRow}>
            {isPlayingThis ? <View style={styles.liveDot} /> : null}
            <Text
              style={[styles.trackArtist, { color: colors.muted, fontFamily: fonts.regular }]}
              numberOfLines={1}
            >
              {isPlayingThis ? 'Playing · ' : ''}
              {track.artist}
              {track.durationSec ? ` · ${formatDuration(track.durationSec)}` : ''}
            </Text>
          </View>
        </View>

        <View style={styles.trackActions}>
          {!inLibrary ? (
            <Pressable
              disabled={savingId === track.id}
              onPress={() => {
                void handleSaveOnlineToLibrary(track);
              }}
              style={[styles.iconPill, { backgroundColor: colors.accentSoft }]}
              accessibilityRole="button"
              accessibilityLabel="Save track to my library"
            >
              {savingId === track.id ? (
                <ActivityIndicator size="small" color={colors.accentText} />
              ) : (
                <BookmarkPlus size={16} color={colors.accentText} />
              )}
            </Pressable>
          ) : (
            <Pressable
              onPress={() => {
                void handleDeleteLibrary(track.id);
              }}
              style={[styles.iconPill, { backgroundColor: colors.surfaceStrong }]}
              accessibilityRole="button"
              accessibilityLabel="Remove from library"
            >
              <Trash2 size={15} color={colors.danger} />
            </Pressable>
          )}

          {onSelectTrack ? (
            <Pressable
              onPress={() => {
                onSelectTrack(track);
                handleClose();
              }}
              style={[styles.useBtn, { backgroundColor: isSelected ? '#D7F25A' : colors.accent }]}
              accessibilityRole="button"
              accessibilityLabel={isSelected ? 'Selected' : `Use ${track.title}`}
            >
              {isSelected ? (
                <Check size={15} color="#111116" strokeWidth={2.6} />
              ) : (
                <Text style={[styles.useBtnText, { color: colors.onAccent, fontFamily: fonts.bold }]}>Use</Text>
              )}
            </Pressable>
          ) : null}
        </View>
      </View>
    );
  };

  const actionTiles = [
    { key: 'file', label: 'Device file', icon: Upload, tint: '#5B4EF5', onPress: () => void handleUploadFromDevice() },
    {
      key: 'rec',
      label: recorderState.isRecording ? `Stop · ${recordingSec}s` : 'Record clip',
      icon: recorderState.isRecording ? Square : Mic,
      tint: '#E5484D',
      onPress: () => void handleRecordMusicToggle(),
    },
    { key: 'url', label: 'Audio link', icon: Link2, tint: '#1E9E6A', onPress: () => setShowUrlForm((v) => !v) },
  ];

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={[styles.headerTitle, { color: colors.text, fontFamily: fonts.display }]}>Music</Text>
            <Text style={[styles.headerSub, { color: colors.muted, fontFamily: fonts.regular }]}>
              {onSelectTrack ? 'Pick a soundtrack for your status' : 'Discover songs and build your library'}
            </Text>
          </View>
          <Pressable
            onPress={handleClose}
            style={[styles.closeBtn, { backgroundColor: cardBg }]}
            accessibilityRole="button"
            accessibilityLabel="Close music"
          >
            <X size={20} color={colors.text} />
          </Pressable>
        </View>

        <View style={[styles.tabSwitch, { backgroundColor: cardBg }]}>
          {(['online', 'library'] as const).map((key) => {
            const on = tab === key;
            return (
              <Pressable
                key={key}
                onPress={() => setTab(key)}
                style={[styles.tabBtn, on && { backgroundColor: ink }]}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.tabBtnText, { color: on ? onInk : colors.muted, fontFamily: fonts.semibold }]}>
                  {key === 'online' ? 'Discover' : `Library · ${libraryTracks.length}`}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {errorText ? (
          <Text style={[styles.errorText, { color: colors.danger, fontFamily: fonts.medium }]}>{errorText}</Text>
        ) : null}

        {tab === 'online' ? (
          <>
            <View style={[styles.searchBox, { backgroundColor: cardBg }]}>
              <Search size={18} color={colors.muted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                onSubmitEditing={() => {
                  void runOnlineSearch(query);
                }}
                returnKeyType="search"
                placeholder="Songs, artists, lofi, jazz"
                placeholderTextColor={colors.muted}
                style={[styles.searchInput, { color: colors.text, fontFamily: fonts.regular }]}
              />
              <Pressable
                onPress={() => {
                  void runOnlineSearch(query);
                }}
                style={[styles.searchGoBtn, { backgroundColor: colors.accent }]}
                accessibilityRole="button"
                accessibilityLabel="Search"
              >
                <ArrowRight size={17} color={colors.onAccent} strokeWidth={2.4} />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
              <Text style={[styles.sectionLabel, { color: colors.muted, fontFamily: fonts.semibold }]}>
                {query.trim() ? `RESULTS FOR “${query.trim().toUpperCase()}”` : 'FREE PREVIEWS'}
              </Text>
              {loadingOnline ? (
                <ActivityIndicator size="small" color={colors.accentText} style={styles.loader} />
              ) : onlineTracks.length === 0 ? (
                <Text style={[styles.emptyMsg, { color: colors.muted, fontFamily: fonts.regular }]}>
                  Search for any song above.
                </Text>
              ) : (
                onlineTracks.map((t) => renderTrackRow(t, false))
              )}
            </ScrollView>
          </>
        ) : (
          <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
            <View style={styles.libraryActions}>
              {actionTiles.map((a) => {
                const Icon = a.icon;
                const recording = a.key === 'rec' && recorderState.isRecording;
                return (
                  <Pressable
                    key={a.key}
                    disabled={uploading}
                    onPress={a.onPress}
                    style={({ pressed }) => [
                      styles.actionTile,
                      {
                        backgroundColor: recording ? colors.danger : cardBg,
                        transform: [{ scale: pressed ? 0.97 : 1 }],
                        opacity: uploading ? 0.6 : 1,
                      },
                    ]}
                    accessibilityRole="button"
                  >
                    <View
                      style={[
                        styles.actionIcon,
                        { backgroundColor: recording ? 'rgba(255,255,255,0.2)' : `${a.tint}1F` },
                      ]}
                    >
                      <Icon
                        size={18}
                        color={recording ? '#FFFFFF' : a.tint}
                        fill={recording ? '#FFFFFF' : 'transparent'}
                      />
                    </View>
                    <Text
                      style={[
                        styles.actionTileText,
                        { color: recording ? '#FFFFFF' : colors.text, fontFamily: fonts.semibold },
                      ]}
                    >
                      {a.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {showUrlForm ? (
              <View style={[styles.urlCard, { backgroundColor: cardBg }]}>
                <TextInput
                  value={customTitle}
                  onChangeText={setCustomTitle}
                  placeholder="Track title"
                  placeholderTextColor={colors.muted}
                  style={[styles.urlInput, { color: colors.text, backgroundColor: colors.background, fontFamily: fonts.regular }]}
                />
                <TextInput
                  value={customUrl}
                  onChangeText={setCustomUrl}
                  placeholder="https://example.com/song.mp3"
                  placeholderTextColor={colors.muted}
                  autoCapitalize="none"
                  style={[styles.urlInput, { color: colors.text, backgroundColor: colors.background, fontFamily: fonts.regular }]}
                />
                <Pressable
                  disabled={uploading}
                  onPress={() => {
                    void handleSaveCustomUrl();
                  }}
                  style={[styles.saveUrlBtn, { backgroundColor: colors.accent }]}
                  accessibilityRole="button"
                >
                  <Text style={[styles.saveUrlText, { color: colors.onAccent, fontFamily: fonts.bold }]}>
                    {uploading ? 'Saving…' : 'Save to library'}
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {uploading ? (
              <View style={styles.uploadingRow}>
                <ActivityIndicator size="small" color={colors.accentText} />
                <Text style={[styles.emptyMsg, { color: colors.muted, fontFamily: fonts.regular }]}>Uploading track…</Text>
              </View>
            ) : null}

            <Text style={[styles.sectionLabel, { color: colors.muted, fontFamily: fonts.semibold }]}>YOUR TRACKS</Text>
            {loadingLibrary ? (
              <ActivityIndicator size="small" color={colors.accentText} style={styles.loader} />
            ) : libraryTracks.length === 0 ? (
              <View style={[styles.emptyCard, { backgroundColor: cardBg }]}>
                <View style={[styles.emptyIcon, { backgroundColor: colors.accentSoft }]}>
                  <Disc3 size={24} color={colors.accentText} />
                </View>
                <Text style={[styles.emptyTitle, { color: colors.text, fontFamily: fonts.display }]}>No tracks yet</Text>
                <Text style={[styles.emptyMsg, styles.emptyMsgTight, { color: colors.muted, fontFamily: fonts.regular }]}>
                  Save songs from Discover, record a clip, or upload from your phone.
                </Text>
              </View>
            ) : (
              libraryTracks.map((t) => renderTrackRow(t, true))
            )}
          </ScrollView>
        )}

        {activeTrack ? (
          <View style={[styles.miniPlayer, { backgroundColor: '#111116' }]}>
            <View style={styles.miniCover}>
              {activeTrack.coverUrl ? (
                <Image source={{ uri: activeTrack.coverUrl }} style={styles.coverImg} contentFit="cover" />
              ) : (
                <Music2 size={18} color="#D7F25A" />
              )}
            </View>
            <View style={styles.miniMeta}>
              <Text style={[styles.miniTitle, { fontFamily: fonts.semibold }]} numberOfLines={1}>
                {activeTrack.title}
              </Text>
              <Text style={[styles.miniSub, { fontFamily: fonts.regular }]} numberOfLines={1}>
                {playback.playing ? 'Now playing' : 'Paused'} · {activeTrack.artist}
              </Text>
            </View>
            <Pressable
              onPress={() => {
                void handleTogglePlay(activeTrack);
              }}
              style={styles.miniPlayBtn}
              accessibilityRole="button"
              accessibilityLabel={playback.playing ? 'Pause' : 'Play'}
            >
              {playback.playing ? (
                <Pause size={17} color="#111116" fill="#111116" />
              ) : (
                <Play size={17} color="#111116" fill="#111116" />
              )}
            </Pressable>
          </View>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const r = Math.round(sec % 60);
  return m > 0 ? `${m}:${String(r).padStart(2, '0')}` : `${r}s`;
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 14,
    gap: 12,
  },
  headerText: { flex: 1, gap: 2 },
  headerTitle: { fontSize: 30, lineHeight: 34, letterSpacing: -1, fontFamily: tf.regular },
  headerSub: { fontSize: 14, fontFamily: tf.regular },
  closeBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  tabSwitch: { flexDirection: 'row', marginHorizontal: 20, padding: 4, borderRadius: 999, marginBottom: 14, gap: 4 },
  tabBtn: { flex: 1, height: 38, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  tabBtnText: { fontSize: 14, fontFamily: tf.regular },
  errorText: { marginHorizontal: 20, marginBottom: 8, fontSize: 13, fontFamily: tf.regular },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 14,
    borderRadius: 999,
    paddingLeft: 16,
    paddingRight: 5,
    height: 50,
    gap: 10,
  },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 0, fontFamily: tf.regular },
  searchGoBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  listContent: { paddingHorizontal: 16, paddingBottom: 120, gap: 8 },
  sectionLabel: { fontSize: 11, letterSpacing: 1.2, marginTop: 4, marginBottom: 2, marginLeft: 4, fontFamily: tf.regular },
  loader: { marginTop: 28 },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    paddingRight: 12,
    gap: 12,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  coverBox: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  coverImg: { width: '100%', height: '100%' },
  playBadgeOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(17,17,22,0.32)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBadgeActive: { backgroundColor: 'rgba(91,78,245,0.72)' },
  trackMeta: { flex: 1, minWidth: 0, gap: 3 },
  trackTitle: { fontSize: 15, fontFamily: tf.regular },
  trackSubRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#21A366' },
  trackArtist: { fontSize: 13, flexShrink: 1, fontFamily: tf.regular },
  trackActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  iconPill: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  useBtn: { borderRadius: 999, paddingHorizontal: 14, height: 34, minWidth: 52, alignItems: 'center', justifyContent: 'center' },
  useBtnText: { fontSize: 13, fontFamily: tf.regular },
  libraryActions: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  actionTile: { flex: 1, borderRadius: 22, paddingVertical: 14, paddingHorizontal: 8, alignItems: 'center', gap: 8 },
  actionIcon: { width: 38, height: 38, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  actionTileText: { fontSize: 12.5, textAlign: 'center', fontFamily: tf.regular },
  urlCard: { padding: 14, gap: 10, marginBottom: 6, borderRadius: 22 },
  urlInput: { borderRadius: 16, paddingHorizontal: 14, height: 46, fontSize: 14, fontFamily: tf.regular },
  saveUrlBtn: { borderRadius: 999, height: 46, alignItems: 'center', justifyContent: 'center' },
  saveUrlText: { fontSize: 14, fontFamily: tf.regular },
  uploadingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginVertical: 6 },
  emptyMsg: { textAlign: 'center', fontSize: 14, marginVertical: 20, lineHeight: 20, fontFamily: tf.regular },
  emptyMsgTight: { marginVertical: 0 },
  emptyCard: { borderRadius: 28, padding: 24, alignItems: 'center', gap: 8 },
  emptyIcon: { width: 52, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  emptyTitle: { fontSize: 18, letterSpacing: -0.4, fontFamily: tf.regular },
  miniPlayer: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    padding: 6,
    paddingRight: 8,
    gap: 12,
    shadowColor: '#111116',
    shadowOpacity: 0.25,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  miniCover: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  miniMeta: { flex: 1, minWidth: 0 },
  miniTitle: { fontSize: 14, color: '#FFFFFF', fontFamily: tf.regular },
  miniSub: { fontSize: 12, marginTop: 1, color: 'rgba(255,255,255,0.65)', fontFamily: tf.regular },
  miniPlayBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: '#D7F25A' },
});
