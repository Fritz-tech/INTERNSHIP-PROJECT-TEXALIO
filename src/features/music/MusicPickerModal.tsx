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
  Bookmark,
  Link2,
  Mic,
  Pause,
  Play,
  Search,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FilterChip } from '@/components/GlassUI';
import { ScalePressable } from '@/components/ScalePressable';
import { EqualizerTile } from '@/features/status/statusCanvas';
import { fonts as tf } from '@/theme/tokens';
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
  /** When provided, the player shows a "Use song" action. */
  onSelectTrack?: (track: MusicTrack) => void;
  selectedTrackUrl?: string | null;
}

const errorMessage = (err: unknown, fallback: string) =>
  err instanceof Error && err.message ? err.message : fallback;

const playbackMode = () =>
  setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});

function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function Cover({ track, size, playing }: { track: MusicTrack; size: number; playing: boolean }) {
  if (!track.coverUrl || playing) return <EqualizerTile playing={playing} size={size} />;
  return (
    <Image
      source={{ uri: track.coverUrl }}
      recyclingKey={track.id}
      style={{ width: size, height: size, borderRadius: size * 0.3 }}
      contentFit="cover"
      transition={120}
    />
  );
}

function MusicBrowser({
  onClose,
  onSelectTrack,
  selectedTrackUrl,
}: Omit<MusicPickerModalProps, 'visible'>) {
  const { colors, glass, isGlassTheme } = useTheme();
  const card = isGlassTheme ? glass.cardBg : colors.surface;

  const [tab, setTab] = useState<'discover' | 'library'>('discover');
  const [query, setQuery] = useState('');
  const [online, setOnline] = useState<MusicTrack[]>([]);
  const [library, setLibrary] = useState<MusicTrack[]>([]);
  const [searching, setSearching] = useState(true);
  const [loadingLibrary, setLoadingLibrary] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');

  const [active, setActive] = useState<MusicTrack | null>(null);
  const player = useAudioPlayer(active ? { uri: active.audioUrl } : null, { updateInterval: 250 });
  const playback = useAudioPlayerStatus(player);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 250);
  const recording = recorderState.isRecording;

  // Start each newly chosen song once its player exists.
  useEffect(() => {
    if (!active) return;
    void playbackMode();
    player.play();
  }, [active, player]);

  useEffect(() => {
    if (playback.didJustFinish) {
      player.pause();
      void player.seekTo(0);
    }
  }, [playback.didJustFinish, player]);

  // Search as the person types; a slow, older search never replaces a newer one.
  const searchId = useRef(0);
  useEffect(() => {
    const id = ++searchId.current;
    const timer = setTimeout(
      () => {
        setSearching(true);
        searchOnlineMusic(query)
          .then((tracks) => {
            if (id !== searchId.current) return;
            setOnline(tracks);
            setError(null);
          })
          .catch((err) => {
            if (id === searchId.current) setError(errorMessage(err, 'Could not load songs.'));
          })
          .finally(() => {
            if (id === searchId.current) setSearching(false);
          });
      },
      query ? 400 : 0
    );
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let mounted = true;
    fetchMyMusicLibrary()
      .then((tracks) => {
        if (mounted) setLibrary(tracks);
      })
      .catch((err) => {
        if (mounted) setError(errorMessage(err, 'Could not load your library.'));
      })
      .finally(() => {
        if (mounted) setLoadingLibrary(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const toggle = (track: MusicTrack) => {
    if (recording) return;
    if (active?.audioUrl !== track.audioUrl) setActive(track);
    else if (playback.playing) player.pause();
    else player.play();
  };

  const run = useCallback(async (task: () => Promise<MusicTrack | null>, fallback: string) => {
    setBusy(true);
    setError(null);
    try {
      const track = await task();
      if (track) setLibrary((prev) => [track, ...prev]);
      return Boolean(track);
    } catch (err) {
      setError(errorMessage(err, fallback));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const savedCopy = (track: MusicTrack) => library.find((t) => t.audioUrl === track.audioUrl);

  const remove = async (track: MusicTrack) => {
    setError(null);
    try {
      await deleteLibraryTrack(track.id);
      setLibrary((prev) => prev.filter((t) => t.id !== track.id));
    } catch (err) {
      setError(errorMessage(err, 'Could not remove this song.'));
    }
  };

  const toggleSaved = (track: MusicTrack) => {
    const saved = savedCopy(track);
    if (saved) {
      void remove(saved);
      return;
    }
    void run(
      () => saveTrackToLibrary({ ...track, sourceType: 'online' }),
      'Could not save this song.'
    );
  };

  const toggleRecording = async () => {
    setError(null);
    if (!recording) {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        setError('Allow microphone access in your phone settings to record.');
        return;
      }
      player.pause();
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      return;
    }
    const seconds = Math.max(1, Math.round(recorderState.durationMillis / 1000));
    await recorder.stop();
    await playbackMode();
    const uri = recorder.uri;
    if (!uri) return;
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    await run(
      () =>
        uploadAudioToLibrary({
          uri,
          fileName: `recording-${Date.now()}.m4a`,
          mimeType: 'audio/mp4',
          title: `Recording ${time}`,
          artist: 'You',
          durationSec: seconds,
        }),
      'Could not save the recording.'
    );
  };

  const saveLink = async () => {
    const title = linkTitle.trim();
    const audioUrl = linkUrl.trim();
    if (!title || !/^https?:\/\//i.test(audioUrl)) {
      setError('Add a name and a full link that starts with https://');
      return;
    }
    const saved = await run(
      () => saveTrackToLibrary({ title, artist: 'My library', sourceType: 'library', audioUrl }),
      'Could not save this link.'
    );
    if (saved) {
      setLinkTitle('');
      setLinkUrl('');
      setLinkOpen(false);
    }
  };

  const tracks = tab === 'discover' ? online : library;
  const loading = tab === 'discover' ? searching && online.length === 0 : loadingLibrary;

  const renderTrack = ({ item, index }: { item: MusicTrack; index: number }) => {
    const isActive = active?.audioUrl === item.audioUrl;
    const isPlaying = isActive && playback.playing;
    const saved = tab === 'library' || Boolean(savedCopy(item));
    const first = index === 0;
    const last = index === tracks.length - 1;
    return (
      <View
        style={[
          styles.rowCard,
          { backgroundColor: card },
          first && styles.rowFirst,
          last && styles.rowLast,
        ]}
      >
        <ScalePressable
          onPress={() => toggle(item)}
          scaleTo={0.985}
          hitSlop={0}
          style={styles.row}
          accessibilityRole="button"
          accessibilityLabel={`${isPlaying ? 'Pause' : 'Play'} ${item.title} by ${item.artist}`}
          accessibilityState={{ selected: isActive }}
        >
          <Cover track={item} size={46} playing={isPlaying} />
          <View style={styles.rowText}>
            <Text
              numberOfLines={1}
              style={[styles.rowTitle, { color: isActive ? colors.accentText : colors.text }]}
            >
              {item.title}
            </Text>
            <Text numberOfLines={1} style={[styles.rowArtist, { color: colors.muted }]}>
              {item.artist}
              {item.durationSec ? ` · ${formatDuration(item.durationSec)}` : ''}
              {item.audioUrl === selectedTrackUrl ? ' · On your status' : ''}
            </Text>
          </View>
        </ScalePressable>
        <ScalePressable
          onPress={() => (tab === 'library' ? void remove(item) : toggleSaved(item))}
          disabled={busy}
          style={styles.rowAction}
          hitSlop={0}
          accessibilityRole="button"
          accessibilityLabel={
            tab === 'library' ? `Remove ${item.title}` : saved ? 'Remove from library' : 'Save to library'
          }
        >
          {tab === 'library' ? (
            <Trash2 size={19} color={colors.muted} strokeWidth={2} />
          ) : (
            <Bookmark
              size={20}
              color={saved ? colors.accentText : colors.muted}
              fill={saved ? colors.accentText : 'transparent'}
              strokeWidth={2}
            />
          )}
        </ScalePressable>
      </View>
    );
  };

  const libraryTools = (
    <View style={styles.tools}>
      <View style={styles.toolRow}>
        {[
          {
            key: 'file',
            label: 'Upload',
            Icon: Upload,
            onPress: () => void run(pickAndUploadLocalAudioFile, 'Could not upload this file.'),
          },
          {
            key: 'record',
            label: recording ? formatDuration(recorderState.durationMillis / 1000) : 'Record',
            Icon: recording ? Square : Mic,
            onPress: () => {
              toggleRecording().catch((err) =>
                setError(errorMessage(err, 'Could not use the microphone.'))
              );
            },
          },
          { key: 'link', label: 'Link', Icon: Link2, onPress: () => setLinkOpen((open) => !open) },
        ].map(({ key, label, Icon, onPress }) => {
          const on = (key === 'record' && recording) || (key === 'link' && linkOpen);
          return (
            <ScalePressable
              key={key}
              onPress={onPress}
              disabled={busy || (recording && key !== 'record')}
              style={[styles.tool, { backgroundColor: on ? colors.ink : card }]}
              accessibilityRole="button"
              accessibilityLabel={key === 'record' && recording ? 'Stop recording' : label}
            >
              <Icon size={18} color={on ? colors.onInk : colors.text} strokeWidth={2} />
              <Text
                maxFontSizeMultiplier={1.2}
                style={[styles.toolText, { color: on ? colors.onInk : colors.text }]}
              >
                {label}
              </Text>
            </ScalePressable>
          );
        })}
      </View>
      {linkOpen ? (
        <View style={[styles.linkCard, { backgroundColor: card }]}>
          <TextInput
            value={linkTitle}
            onChangeText={setLinkTitle}
            placeholder="Song name"
            placeholderTextColor={colors.muted}
            style={[styles.linkInput, { color: colors.text, backgroundColor: colors.background }]}
          />
          <TextInput
            value={linkUrl}
            onChangeText={setLinkUrl}
            placeholder="https://example.com/song.mp3"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            style={[styles.linkInput, { color: colors.text, backgroundColor: colors.background }]}
          />
          <ScalePressable
            onPress={() => {
              void saveLink();
            }}
            disabled={busy}
            style={[styles.linkSave, { backgroundColor: colors.accent }]}
            accessibilityRole="button"
          >
            <Text style={[styles.linkSaveText, { color: colors.onAccent }]}>Save to library</Text>
          </ScalePressable>
        </View>
      ) : null}
      {busy ? <ActivityIndicator size="small" color={colors.accentText} /> : null}
    </View>
  );

  const elapsed =
    playback.duration > 0 ? Math.min(1, playback.currentTime / playback.duration) : 0;

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
      edges={['top', 'bottom']}
    >
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
            Music
          </Text>
          <ScalePressable
            onPress={onClose}
            style={[styles.close, { backgroundColor: card }]}
            accessibilityRole="button"
            accessibilityLabel="Close music"
          >
            <X size={20} color={colors.text} strokeWidth={2} />
          </ScalePressable>
        </View>

        <View style={[styles.search, { backgroundColor: card }]}>
          <Search size={20} color={colors.muted} strokeWidth={2} />
          <TextInput
            value={query}
            onChangeText={(value) => {
              setQuery(value);
              setTab('discover');
            }}
            placeholder="Search songs or artists"
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            autoCorrect={false}
            accessibilityLabel="Search songs or artists"
            style={[styles.searchInput, { color: colors.text }]}
          />
          {query ? (
            <Pressable
              onPress={() => setQuery('')}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <X size={18} color={colors.muted} strokeWidth={2} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.tabs}>
          <FilterChip
            label="Discover"
            selected={tab === 'discover'}
            onPress={() => setTab('discover')}
          />
          <FilterChip
            label="My library"
            selected={tab === 'library'}
            onPress={() => setTab('library')}
          />
        </View>

        {error ? (
          <Text accessibilityLiveRegion="polite" style={[styles.error, { color: colors.danger }]}>
            {error}
          </Text>
        ) : null}

        <FlatList
          data={tracks}
          keyExtractor={(item) => item.id}
          renderItem={renderTrack}
          style={styles.screen}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={tab === 'library' ? libraryTools : undefined}
          ListEmptyComponent={
            loading ? (
              <ActivityIndicator size="small" color={colors.accentText} style={styles.loader} />
            ) : (
              <View style={styles.empty}>
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  {tab === 'library' ? 'Your library is empty' : 'No songs found'}
                </Text>
                <Text style={[styles.emptyText, { color: colors.muted }]}>
                  {tab === 'library'
                    ? 'Save a song from Discover, upload a file or record your own.'
                    : 'Try another song or artist.'}
                </Text>
              </View>
            )
          }
        />

        {active ? (
          <View style={styles.dock}>
            <View style={styles.dockRow}>
              <Cover track={active} size={44} playing={playback.playing} />
              <View style={styles.rowText}>
                <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.dockTitle}>
                  {active.title}
                </Text>
                <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.dockArtist}>
                  {active.artist}
                </Text>
              </View>
              <ScalePressable
                onPress={() => toggle(active)}
                style={styles.dockPlay}
                hitSlop={0}
                accessibilityRole="button"
                accessibilityLabel={playback.playing ? 'Pause' : 'Play'}
              >
                {playback.playing ? (
                  <Pause size={20} color="#FFFFFF" strokeWidth={2} />
                ) : (
                  <Play size={20} color="#FFFFFF" strokeWidth={2} />
                )}
              </ScalePressable>
              {onSelectTrack ? (
                <ScalePressable
                  onPress={() => {
                    onSelectTrack(active);
                    onClose();
                  }}
                  style={styles.useBtn}
                  accessibilityRole="button"
                  accessibilityLabel={`Use ${active.title}`}
                >
                  <Text maxFontSizeMultiplier={1.2} style={styles.useText}>
                    Use song
                  </Text>
                </ScalePressable>
              ) : null}
            </View>
            <View style={styles.dockTrack}>
              <View style={[styles.dockFill, { width: `${elapsed * 100}%` }]} />
            </View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function MusicPickerModal({ visible, onClose, ...rest }: MusicPickerModalProps) {
  // Unmounting on close stops the preview and any recording.
  if (!visible) return null;

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <MusicBrowser onClose={onClose} {...rest} />
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 14,
  },
  title: { fontSize: 34, lineHeight: 40, letterSpacing: -0.7, fontFamily: tf.display },
  close: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  search: {
    height: 50,
    borderRadius: 25,
    marginHorizontal: 16,
    marginTop: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchInput: { flex: 1, minWidth: 0, height: 50, padding: 0, fontSize: 15, fontFamily: tf.regular },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12 },
  error: { fontSize: 13, lineHeight: 18, paddingHorizontal: 20, paddingBottom: 10, fontFamily: tf.medium },
  list: { paddingHorizontal: 12, paddingBottom: 20 },
  rowCard: { flexDirection: 'row', alignItems: 'center', paddingRight: 8 },
  rowFirst: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 6 },
  rowLast: { borderBottomLeftRadius: 28, borderBottomRightRadius: 28, paddingBottom: 6 },
  row: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 9,
    paddingLeft: 16,
  },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { fontSize: 15, lineHeight: 19, fontFamily: tf.semibold },
  rowArtist: { fontSize: 13, lineHeight: 17, fontFamily: tf.regular },
  rowAction: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  tools: { gap: 10, paddingBottom: 14 },
  toolRow: { flexDirection: 'row', gap: 8 },
  tool: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  toolText: { fontSize: 14, fontFamily: tf.semibold, includeFontPadding: false },
  linkCard: { borderRadius: 24, padding: 14, gap: 10 },
  linkInput: { height: 48, borderRadius: 16, paddingHorizontal: 16, fontSize: 15, fontFamily: tf.regular },
  linkSave: { height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  linkSaveText: { fontSize: 15, fontFamily: tf.semibold },
  loader: { marginTop: 40 },
  empty: { alignItems: 'center', paddingTop: 44, paddingHorizontal: 32, gap: 6 },
  emptyTitle: { fontSize: 20, lineHeight: 26, fontFamily: tf.displaySemibold },
  emptyText: { fontSize: 14, lineHeight: 20, textAlign: 'center', fontFamily: tf.regular },
  dock: {
    marginHorizontal: 12,
    marginBottom: 8,
    borderRadius: 28,
    padding: 10,
    gap: 9,
    backgroundColor: '#111116',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  dockRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dockTitle: { color: '#FFFFFF', fontSize: 14, lineHeight: 18, fontFamily: tf.semibold },
  dockArtist: { color: '#B8B8C4', fontSize: 12, lineHeight: 15, fontFamily: tf.regular },
  dockPlay: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  useBtn: {
    height: 44,
    borderRadius: 22,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D7F25A',
  },
  useText: { color: '#111116', fontSize: 14, fontFamily: tf.semibold, includeFontPadding: false },
  dockTrack: {
    height: 3,
    borderRadius: 2,
    marginHorizontal: 8,
    backgroundColor: 'rgba(255,255,255,0.24)',
    overflow: 'hidden',
  },
  dockFill: { height: '100%', backgroundColor: '#D7F25A' },
});
