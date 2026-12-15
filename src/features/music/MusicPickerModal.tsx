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

import { GlassSurface } from '@/components/GlassUI';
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
  const { colors, glass, isDark } = useTheme();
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

  const renderTrackRow = (track: MusicTrack, inLibrary: boolean) => {
    const isPlayingThis =
      activeTrack?.audioUrl === track.audioUrl && playback.playing;
    const isSelected = selectedTrackUrl === track.audioUrl;

    return (
      <View
        key={track.id}
        style={[
          styles.trackRow,
          { borderBottomColor: colors.line },
          isSelected && { backgroundColor: glass.activePillBg },
        ]}
      >
        <Pressable
          onPress={() => {
            void handleTogglePlay(track);
          }}
          style={[styles.coverBox, { backgroundColor: colors.accentSoft }]}
        >
          {track.coverUrl ? (
            <Image
              source={{ uri: track.coverUrl }}
              style={styles.coverImg}
              contentFit="cover"
            />
          ) : (
            <Music2 size={20} color={colors.accentText} />
          )}
          <View style={styles.playBadgeOverlay}>
            {isPlayingThis ? (
              <Pause size={15} color="#FFFFFF" fill="#FFFFFF" />
            ) : (
              <Play size={15} color="#FFFFFF" fill="#FFFFFF" />
            )}
          </View>
        </Pressable>

        <View style={styles.trackMeta}>
          <Text style={[styles.trackTitle, { color: colors.text }]} numberOfLines={1}>
            {track.title}
          </Text>
          <Text style={[styles.trackArtist, { color: colors.muted }]} numberOfLines={1}>
            {track.artist}
            {track.durationSec ? ` · ${track.durationSec}s` : ''}
          </Text>
        </View>

        <View style={styles.trackActions}>
          {!inLibrary ? (
            <Pressable
              disabled={savingId === track.id}
              onPress={() => {
                void handleSaveOnlineToLibrary(track);
              }}
              style={[styles.iconPill, { backgroundColor: colors.accentSoft }]}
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
              style={[
                styles.useBtn,
                { backgroundColor: isSelected ? colors.online : colors.accent },
              ]}
            >
              {isSelected ? (
                <Check size={14} color="#FFFFFF" />
              ) : (
                <Text style={[styles.useBtnText, { color: colors.onAccent }]}>
                  Use
                </Text>
              )}
            </Pressable>
          ) : null}
        </View>
      </View>
    );
  };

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
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Disc3 size={22} color={colors.accentText} />
            <Text style={[styles.headerTitle, { color: colors.text }]}>
              Real-Time Music
            </Text>
          </View>
          <Pressable
            onPress={handleClose}
            style={[styles.closeBtn, { backgroundColor: colors.surfaceStrong }]}
          >
            <X size={18} color={colors.text} />
          </Pressable>
        </View>

        <View
          style={[
            styles.tabSwitch,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}
        >
          <Pressable
            onPress={() => setTab('online')}
            style={[
              styles.tabBtn,
              tab === 'online' && { backgroundColor: colors.accent },
            ]}
          >
            <Text
              style={[
                styles.tabBtnText,
                { color: tab === 'online' ? colors.onAccent : colors.muted },
              ]}
            >
              Free Online Music
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setTab('library')}
            style={[
              styles.tabBtn,
              tab === 'library' && { backgroundColor: colors.accent },
            ]}
          >
            <Text
              style={[
                styles.tabBtnText,
                { color: tab === 'library' ? colors.onAccent : colors.muted },
              ]}
            >
              My Library ({libraryTracks.length})
            </Text>
          </Pressable>
        </View>

        {errorText ? (
          <Text style={[styles.errorText, { color: colors.danger }]}>
            {errorText}
          </Text>
        ) : null}

        {tab === 'online' ? (
          <>
            <View style={styles.searchBarRow}>
              <View
                style={[
                  styles.searchBox,
                  { backgroundColor: colors.surface, borderColor: colors.line },
                ]}
              >
                <Search size={17} color={colors.muted} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  onSubmitEditing={() => {
                    void runOnlineSearch(query);
                  }}
                  returnKeyType="search"
                  placeholder="Search songs, artists, lofi, jazz..."
                  placeholderTextColor={colors.muted}
                  style={[styles.searchInput, { color: colors.text }]}
                />
              </View>
              <Pressable
                onPress={() => {
                  void runOnlineSearch(query);
                }}
                style={[styles.searchGoBtn, { backgroundColor: colors.accent }]}
              >
                <Text style={[styles.searchGoText, { color: colors.onAccent }]}>
                  Go
                </Text>
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
            >
              {loadingOnline ? (
                <ActivityIndicator
                  size="small"
                  color={colors.accentText}
                  style={{ marginTop: 28 }}
                />
              ) : onlineTracks.length === 0 ? (
                <Text style={[styles.emptyMsg, { color: colors.muted }]}>
                  Search for any free song preview above.
                </Text>
              ) : (
                <GlassSurface borderRadius={20}>
                  {onlineTracks.map((t) => renderTrackRow(t, false))}
                </GlassSurface>
              )}
            </ScrollView>
          </>
        ) : (
          <ScrollView
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.libraryActions}>
              <Pressable
                disabled={uploading}
                onPress={() => {
                  void handleUploadFromDevice();
                }}
                style={[styles.actionTile, { backgroundColor: colors.surface, borderColor: colors.line }]}
              >
                <Upload size={18} color={colors.accentText} />
                <Text style={[styles.actionTileText, { color: colors.text }]}>
                  Device File
                </Text>
              </Pressable>

              <Pressable
                disabled={uploading}
                onPress={() => {
                  void handleRecordMusicToggle();
                }}
                style={[
                  styles.actionTile,
                  {
                    backgroundColor: recorderState.isRecording
                      ? colors.danger
                      : colors.surface,
                    borderColor: colors.line,
                  },
                ]}
              >
                {recorderState.isRecording ? (
                  <Square size={17} color="#FFFFFF" fill="#FFFFFF" />
                ) : (
                  <Mic size={18} color={colors.accentText} />
                )}
                <Text
                  style={[
                    styles.actionTileText,
                    { color: recorderState.isRecording ? '#FFFFFF' : colors.text },
                  ]}
                >
                  {recorderState.isRecording ? `Stop (${recordingSec}s)` : 'Record Clip'}
                </Text>
              </Pressable>

              <Pressable
                disabled={uploading}
                onPress={() => setShowUrlForm((v) => !v)}
                style={[styles.actionTile, { backgroundColor: colors.surface, borderColor: colors.line }]}
              >
                <Link2 size={18} color={colors.accentText} />
                <Text style={[styles.actionTileText, { color: colors.text }]}>
                  Audio URL
                </Text>
              </Pressable>
            </View>

            {showUrlForm ? (
              <GlassSurface style={styles.urlCard} borderRadius={18}>
                <TextInput
                  value={customTitle}
                  onChangeText={setCustomTitle}
                  placeholder="Track title"
                  placeholderTextColor={colors.muted}
                  style={[
                    styles.urlInput,
                    {
                      color: colors.text,
                      backgroundColor: colors.background,
                      borderColor: colors.line,
                    },
                  ]}
                />
                <TextInput
                  value={customUrl}
                  onChangeText={setCustomUrl}
                  placeholder="https://example.com/song.mp3"
                  placeholderTextColor={colors.muted}
                  autoCapitalize="none"
                  style={[
                    styles.urlInput,
                    {
                      color: colors.text,
                      backgroundColor: colors.background,
                      borderColor: colors.line,
                    },
                  ]}
                />
                <Pressable
                  disabled={uploading}
                  onPress={() => {
                    void handleSaveCustomUrl();
                  }}
                  style={[styles.saveUrlBtn, { backgroundColor: colors.accent }]}
                >
                  <Text style={[styles.saveUrlText, { color: colors.onAccent }]}>
                    {uploading ? 'Saving…' : 'Save to Library'}
                  </Text>
                </Pressable>
              </GlassSurface>
            ) : null}

            {uploading ? (
              <View style={styles.uploadingRow}>
                <ActivityIndicator size="small" color={colors.accentText} />
                <Text style={[styles.emptyMsg, { color: colors.muted }]}>
                  Uploading track…
                </Text>
              </View>
            ) : null}

            {loadingLibrary ? (
              <ActivityIndicator
                size="small"
                color={colors.accentText}
                style={{ marginTop: 28 }}
              />
            ) : libraryTracks.length === 0 ? (
              <Text style={[styles.emptyMsg, { color: colors.muted }]}>
                Your library is empty. Save online songs, record audio, or upload from your device.
              </Text>
            ) : (
              <GlassSurface borderRadius={20}>
                {libraryTracks.map((t) => renderTrackRow(t, true))}
              </GlassSurface>
            )}
          </ScrollView>
        )}

        {activeTrack ? (
          <GlassSurface
            style={[
              styles.miniPlayer,
              { backgroundColor: isDark ? 'rgba(30,27,50,0.94)' : 'rgba(255,255,255,0.95)' },
            ]}
            borderRadius={20}
          >
            <Music2 size={18} color={colors.accentText} />
            <View style={styles.miniMeta}>
              <Text style={[styles.miniTitle, { color: colors.text }]} numberOfLines={1}>
                {activeTrack.title}
              </Text>
              <Text style={[styles.miniSub, { color: colors.muted }]} numberOfLines={1}>
                {playback.playing ? 'Playing live' : 'Paused'} · {activeTrack.artist}
              </Text>
            </View>
            <Pressable
              onPress={() => {
                void handleTogglePlay(activeTrack);
              }}
              style={[styles.miniPlayBtn, { backgroundColor: colors.accent }]}
            >
              {playback.playing ? (
                <Pause size={16} color={colors.onAccent} fill={colors.onAccent} />
              ) : (
                <Play size={16} color={colors.onAccent} fill={colors.onAccent} />
              )}
            </Pressable>
          </GlassSurface>
        ) : null}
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
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerTitle: { fontSize: 21, fontWeight: '800' },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabSwitch: {
    flexDirection: 'row',
    marginHorizontal: 18,
    padding: 4,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 12,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    alignItems: 'center',
  },
  tabBtnText: { fontSize: 13.5, fontWeight: '700' },
  errorText: {
    marginHorizontal: 18,
    marginBottom: 8,
    fontSize: 13,
    fontWeight: '600',
  },
  searchBarRow: {
    flexDirection: 'row',
    paddingHorizontal: 18,
    gap: 8,
    marginBottom: 12,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 14.5, paddingVertical: 0 },
  searchGoBtn: {
    borderRadius: 14,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  searchGoText: { fontSize: 14, fontWeight: '700' },
  listContent: { paddingHorizontal: 18, paddingBottom: 100 },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 11,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  coverBox: {
    width: 46,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  coverImg: { width: '100%', height: '100%' },
  playBadgeOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(14, 12, 24, 0.36)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackMeta: { flex: 1, minWidth: 0 },
  trackTitle: { fontSize: 14.5, fontWeight: '700' },
  trackArtist: { fontSize: 12.5, marginTop: 2 },
  trackActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  iconPill: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  useBtn: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    minWidth: 46,
    alignItems: 'center',
  },
  useBtnText: { fontSize: 12.5, fontWeight: '700' },
  libraryActions: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  actionTile: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 11,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 5,
  },
  actionTileText: { fontSize: 12, fontWeight: '700' },
  urlCard: { padding: 14, gap: 10, marginBottom: 12 },
  urlInput: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  saveUrlBtn: {
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  saveUrlText: { fontSize: 14, fontWeight: '700' },
  uploadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginVertical: 10,
  },
  emptyMsg: {
    textAlign: 'center',
    fontSize: 14,
    marginVertical: 20,
    lineHeight: 20,
  },
  miniPlayer: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 12,
  },
  miniMeta: { flex: 1, minWidth: 0 },
  miniTitle: { fontSize: 14, fontWeight: '700' },
  miniSub: { fontSize: 12, marginTop: 1 },
  miniPlayBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
