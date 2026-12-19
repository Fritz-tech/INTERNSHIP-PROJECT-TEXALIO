import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Music2, Trash2, Volume2, VolumeX, X } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  type UserStatusGroup,
  type UserStatusItem,
  deleteUserStatus,
  formatRemainingExpiry,
} from './statusService';
import { fonts as tf } from '@/theme/tokens';

function applyStatusVideoMuted(target: { muted: boolean }, muted: boolean) {
  target.muted = muted;
}

function StatusVideoStage({
  uri,
  muted,
}: {
  uri: string;
  muted: boolean;
}) {
  const [status, setStatus] = useState('loading');
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = true;
    instance.muted = muted;
    instance.play();
  });

  useEffect(() => {
    try {
      applyStatusVideoMuted(player, muted);
    } catch {
      // ignore if player is tearing down
    }
  }, [muted, player]);

  useEffect(() => {
    const sub = player.addListener('statusChange', (ev) => {
      setStatus(ev.status);
    });
    return () => sub.remove();
  }, [player]);

  return (
    <View style={styles.stageMedia}>
      <VideoView
        player={player}
        style={styles.fullMedia}
        contentFit="contain"
        nativeControls={false}
      />
      {status === 'loading' || status === 'idle' ? (
        <View style={styles.spinnerOverlay} pointerEvents="none">
          <ActivityIndicator size="large" color="#FFFFFF" />
        </View>
      ) : status === 'error' ? (
        <View style={styles.spinnerOverlay} pointerEvents="none">
          <Text style={styles.videoErrorText}>
            Could not play this video
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function StatusImageStage({ uri }: { uri: string }) {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  return (
    <View style={styles.stageMedia}>
      <Image
        source={{ uri }}
        style={styles.fullMedia}
        contentFit="contain"
        cachePolicy="memory-disk"
        transition={150}
        onLoad={() => setState('ready')}
        onError={() => setState('error')}
      />
      {state === 'loading' ? (
        <View style={styles.spinnerOverlay} pointerEvents="none">
          <ActivityIndicator size="large" color="#FFFFFF" />
        </View>
      ) : state === 'error' ? (
        <View style={styles.spinnerOverlay} pointerEvents="none">
          <Text style={styles.videoErrorText}>Could not load this photo</Text>
        </View>
      ) : null}
    </View>
  );
}

function StatusMusicPlayback({
  musicUrl,
  muted,
}: {
  musicUrl: string | null;
  muted: boolean;
}) {
  const player = useAudioPlayer(
    musicUrl ? { uri: musicUrl } : null,
    { updateInterval: 300 }
  );
  const playback = useAudioPlayerStatus(player);

  useEffect(() => {
    if (!musicUrl) return;
    void setAudioModeAsync({
      allowsRecording: false,
      playsInSilentMode: true,
    }).catch(() => {});
    try {
      if (!muted && !playback.playing) {
        player.play();
      } else if (muted && playback.playing) {
        player.pause();
      }
    } catch {
      // ignore setup timing issue
    }
  }, [musicUrl, muted, playback.playing, player]);

  useEffect(() => {
    if (playback.didJustFinish && !muted && musicUrl) {
      player
        .seekTo(0)
        .then(() => player.play())
        .catch(() => {});
    }
  }, [musicUrl, muted, playback.didJustFinish, player]);

  useEffect(() => {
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

function StatusViewerBody({
  group,
  onClose,
  onDeleted,
}: {
  group: UserStatusGroup;
  onClose: () => void;
  onDeleted: (statusId: string) => void;
}) {
  const [index, setIndex] = useState(0);
  const [muted, setMuted] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const items = group.items;
  const safeIndex = Math.min(index, Math.max(0, items.length - 1));
  const current: UserStatusItem | undefined = items[safeIndex];

  if (!current) {
    return null;
  }

  const handleNext = () => {
    if (safeIndex < items.length - 1) {
      setIndex(safeIndex + 1);
    } else {
      onClose();
    }
  };

  const handlePrev = () => {
    if (safeIndex > 0) {
      setIndex(safeIndex - 1);
    }
  };

  const handleDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await deleteUserStatus(current.id);
      onDeleted(current.id);
      if (items.length <= 1) {
        onClose();
      }
    } catch {
      // ignore delete errors
    } finally {
      setDeleting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" />

      <StatusMusicPlayback musicUrl={current.musicUrl} muted={muted} />

      {/* TOP PROGRESS BARS */}
      <View style={styles.progressRow}>
        {items.map((item, i) => (
          <View
            key={item.id}
            style={[
              styles.progressTrack,
              i <= safeIndex && styles.progressFilled,
            ]}
          />
        ))}
      </View>

      {/* TOP HEADER */}
      <View style={styles.header}>
        <View style={styles.authorMeta}>
          <Text style={styles.authorName} numberOfLines={1}>
            {group.isMine ? 'My Status' : group.userName}
          </Text>
          <Text style={styles.expiryLabel}>
            {current.durationHours}h · {formatRemainingExpiry(current.expiresAt)}
          </Text>
        </View>

        <View style={styles.headerActions}>
          {current.musicUrl || current.mediaType === 'video' ? (
            <Pressable
              onPress={() => setMuted((m) => !m)}
              style={styles.headerCircle}
            >
              {muted ? (
                <VolumeX size={18} color="#FFFFFF" />
              ) : (
                <Volume2 size={18} color="#FFFFFF" />
              )}
            </Pressable>
          ) : null}

          {group.isMine ? (
            <Pressable
              disabled={deleting}
              onPress={() => {
                void handleDelete();
              }}
              style={styles.headerCircle}
            >
              <Trash2 size={17} color="#FFFFFF" />
            </Pressable>
          ) : null}

          <Pressable onPress={onClose} style={styles.headerCircle}>
            <X size={20} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>

      {/* CONTENT */}
      <View style={styles.stage}>
        {current.mediaType === 'text' ? (
          <View
            style={[
              styles.textStage,
              { backgroundColor: current.bgColor || '#5B4EF5' },
            ]}
          >
            <Text style={styles.textStageBody}>{current.textContent}</Text>
          </View>
        ) : current.mediaType === 'video' && current.mediaUrl ? (
          <StatusVideoStage
            key={current.id}
            uri={current.mediaUrl}
            muted={muted || Boolean(current.musicUrl)}
          />
        ) : current.mediaUrl ? (
          <StatusImageStage key={current.id} uri={current.mediaUrl} />
        ) : null}

        {/* LEFT / RIGHT TAP ZONES */}
        <View style={styles.tapZones} pointerEvents="box-none">
          <Pressable style={styles.tapHalf} onPress={handlePrev} />
          <Pressable style={styles.tapHalf} onPress={handleNext} />
        </View>
      </View>

      {/* CAPTION & NOW PLAYING GLASS PILL */}
      <View style={styles.footer}>
        {current.mediaType !== 'text' && current.textContent ? (
          <View style={styles.captionPill}>
            <Text style={styles.captionText}>{current.textContent}</Text>
          </View>
        ) : null}

        {current.musicTitle ? (
          <View style={styles.musicGlassPill}>
            <Music2 size={15} color="#FFFFFF" />
            <Text style={styles.musicPillText} numberOfLines={1}>
              {current.musicTitle}
              {current.musicArtist ? ` · ${current.musicArtist}` : ''}
            </Text>
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

export function StatusViewerModal({
  visible,
  group,
  onClose,
  onDeleted,
}: {
  visible: boolean;
  group: UserStatusGroup | null;
  onClose: () => void;
  onDeleted: (statusId: string) => void;
}) {
  if (!visible || !group) {
    return null;
  }

  return (
    <Modal
      visible={visible}
      animationType="fade"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <StatusViewerBody
        key={group.userId}
        group={group}
        onClose={onClose}
        onDeleted={onDeleted}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0A0911' },
  progressRow: {
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 14,
    paddingTop: 8,
  },
  progressTrack: {
    flex: 1,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.28)',
  },
  progressFilled: {
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  authorMeta: { flex: 1, minWidth: 0 },
  authorName: { color: '#FFFFFF', fontSize: 16, fontFamily: tf.bold },
  expiryLabel: { color: 'rgba(255,255,255,0.72)', fontSize: 12.5, marginTop: 2, fontFamily: tf.regular },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stageMedia: { width: '100%', height: '100%' },
  fullMedia: { width: '100%', height: '100%' },
  spinnerOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoErrorText: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 14,
    fontFamily: tf.semibold,
  },
  textStage: {
    width: '92%',
    minHeight: 360,
    borderRadius: 28,
    paddingHorizontal: 26,
    paddingVertical: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textStageBody: {
    color: '#FFFFFF',
    fontSize: 26,
    fontFamily: tf.display,
    textAlign: 'center',
    lineHeight: 35,
  },
  tapZones: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
  },
  tapHalf: { flex: 1 },
  footer: {
    paddingHorizontal: 18,
    paddingBottom: 16,
    alignItems: 'center',
    gap: 8,
  },
  captionPill: {
    backgroundColor: 'rgba(18, 16, 28, 0.72)',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  captionText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    textAlign: 'center',
    fontFamily: tf.regular,
  },
  musicGlassPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    maxWidth: '90%',
  },
  musicPillText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: tf.semibold,
  },
});
