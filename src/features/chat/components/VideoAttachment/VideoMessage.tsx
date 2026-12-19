import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import {
  type VideoPlayerStatus,
  useVideoPlayer,
  VideoView,
} from 'expo-video';
import { Play, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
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

import { useTheme } from '../../../../theme/useTheme';
import { ReadReceiptTicks } from '../ReadReceiptTicks';
import { formatVideoDuration, type ChatVideoAttachment } from './videoTypes';
import { fonts as tf } from '@/theme/tokens';

export interface VideoMessageProps {
  video: ChatVideoAttachment;
  isOutgoing: boolean;
  caption?: string;
  time: string;
  status?: string;
}

function getResolutionBadge(video: ChatVideoAttachment): string {
  const maxDim = Math.max(video.width || 0, video.height || 0);
  if (maxDim >= 2160) return '4K';
  if (maxDim >= 1080) return '1080p HD';
  if (maxDim >= 720) return '720p HD';
  return 'HD';
}

function FullscreenHDVideoPlayer({
  uri,
  title,
  durationLabel,
  resolutionBadge,
  onClose,
}: {
  uri: string;
  title: string;
  durationLabel: string;
  resolutionBadge: string;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const [status, setStatus] = useState<VideoPlayerStatus>('loading');
  const [errorText, setErrorText] = useState<string | null>(null);

  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = false;
    instance.play();
  });

  useEffect(() => {
    const sub = player.addListener('statusChange', (event) => {
      setStatus(event.status);
      if (event.status === 'error') {
        setErrorText(
          event.error?.message ?? 'Could not stream video in HD quality.'
        );
      } else {
        setErrorText(null);
      }
    });
    return () => {
      sub.remove();
    };
  }, [player]);

  const handleRetry = async () => {
    setErrorText(null);
    setStatus('loading');
    try {
      await player.replaceAsync(uri);
      player.play();
    } catch {
      setStatus('error');
      setErrorText('Could not reload this video.');
    }
  };

  return (
    <SafeAreaView style={styles.viewerSafe} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" />

      <View style={styles.viewerHeader}>
        <Pressable
          onPress={onClose}
          hitSlop={10}
          style={styles.closeBtn}
          accessibilityRole="button"
          accessibilityLabel="Close HD video player"
        >
          <X size={22} color="#FFFFFF" strokeWidth={2.2} />
        </Pressable>

        <View style={styles.viewerTitleWrap}>
          <Text style={styles.viewerTitle} numberOfLines={1}>
            {title || 'Video'}
          </Text>
          <Text style={styles.viewerSub} numberOfLines={1}>
            {durationLabel} · {resolutionBadge}
          </Text>
        </View>

        <View style={[styles.hdPill, { backgroundColor: colors.accent }]}>
          <Text style={styles.hdPillText}>{resolutionBadge}</Text>
        </View>
      </View>

      <View style={styles.viewerStage}>
        <VideoView
          player={player}
          style={styles.fullscreenVideo}
          contentFit="contain"
          nativeControls
          fullscreenOptions={{ enable: true }}
        />

        {(status === 'loading' || status === 'idle') && !errorText ? (
          <View style={styles.statusOverlay} pointerEvents="none">
            <ActivityIndicator size="large" color="#FFFFFF" />
            <Text style={styles.statusOverlayText}>Loading HD video…</Text>
          </View>
        ) : null}

        {status === 'error' ? (
          <View style={styles.statusOverlay}>
            <Text style={styles.errorTitle}>Couldn&apos;t play video</Text>
            <Text style={styles.errorSub}>
              {errorText ?? 'Check your connection and try again.'}
            </Text>
            <Pressable
              onPress={() => {
                void handleRetry();
              }}
              style={[styles.retryBtn, { backgroundColor: colors.accent }]}
            >
              <Text style={styles.retryBtnText}>Retry</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

/**
 * Renders an incoming or outgoing video message bubble with thumbnail poster,
 * duration + HD badges, tap-to-open full-screen HD player modal, and caption.
 */
export function VideoMessage({
  video,
  isOutgoing,
  caption,
  time,
  status,
}: VideoMessageProps) {
  const { colors, radius } = useTheme();
  const [viewerOpen, setViewerOpen] = useState(false);

  const sourceUri = video.remoteUrl ?? video.uri;
  const durationLabel = video.durationMs
    ? formatVideoDuration(video.durationMs)
    : 'Video';
  const resolutionBadge = getResolutionBadge(video);

  const bubbleBackground = isOutgoing ? colors.accent : colors.bubbleIn;
  const captionColor = isOutgoing ? colors.onAccent : colors.text;
  const metaColor = isOutgoing ? colors.onAccent : colors.muted;

  return (
    <>
      <View
        style={[
          styles.bubble,
          {
            alignSelf: isOutgoing ? 'flex-end' : 'flex-start',
            backgroundColor: bubbleBackground,
            borderRadius: radius.bubble,
            borderBottomRightRadius: isOutgoing ? 5 : radius.bubble,
            borderBottomLeftRadius: isOutgoing ? radius.bubble : 5,
          },
        ]}
      >
        <View
          style={[styles.mediaContainer, { backgroundColor: colors.background }]}
        >
          <Pressable
            onPress={() => setViewerOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`Open HD video ${video.fileName}`}
            style={({ pressed }) => [
              styles.posterPressable,
              pressed && { opacity: 0.9 },
            ]}
          >
            {video.thumbnail || video.thumbnailUri ? (
              <Image
                source={video.thumbnail ?? { uri: video.thumbnailUri! }}
                style={styles.videoFrame}
                contentFit="cover"
                cachePolicy="memory-disk"
              />
            ) : (
              <View
                style={[
                  styles.fallbackPoster,
                  { backgroundColor: colors.accentSoft },
                ]}
              >
                <SymbolView
                  name={{
                    ios: 'video.fill',
                    android: 'videocam',
                    web: 'videocam',
                  }}
                  size={36}
                  tintColor={colors.accentText}
                />
                <Text
                  style={[styles.fallbackTitle, { color: colors.text }]}
                  numberOfLines={1}
                >
                  {video.fileName}
                </Text>
              </View>
            )}

            <View style={styles.playOverlay}>
              <Play size={22} color="#FFFFFF" fill="#FFFFFF" />
            </View>

            <View style={styles.durationPill}>
              <Text style={styles.durationText}>{durationLabel}</Text>
            </View>

            <View style={styles.qualityBadge}>
              <Text style={styles.qualityBadgeText}>{resolutionBadge}</Text>
            </View>
          </Pressable>
        </View>

        {caption && caption.trim().length > 0 ? (
          <Text style={[styles.caption, { color: captionColor }]}>
            {caption}
          </Text>
        ) : null}

        <View style={styles.metaRow}>
          {time ? <Text style={[styles.meta, { color: metaColor }]}>{time}</Text> : null}
          {isOutgoing && status ? (
            <ReadReceiptTicks status={status} onAccentSurface={isOutgoing} />
          ) : null}
        </View>
      </View>

      <Modal
        visible={viewerOpen}
        animationType="fade"
        presentationStyle="fullScreen"
        onRequestClose={() => setViewerOpen(false)}
      >
        {viewerOpen ? (
          <FullscreenHDVideoPlayer
            uri={sourceUri}
            title={video.fileName}
            durationLabel={durationLabel}
            resolutionBadge={resolutionBadge}
            onClose={() => setViewerOpen(false)}
          />
        ) : null}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  bubble: {
    maxWidth: '80%',
    padding: 6,
  },
  mediaContainer: {
    width: 230,
    height: 164,
    borderRadius: 14,
    overflow: 'hidden',
  },
  posterPressable: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoFrame: {
    width: '100%',
    height: '100%',
  },
  fallbackPoster: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    gap: 6,
  },
  fallbackTitle: {
    fontSize: 12,
    fontFamily: tf.semibold,
  },
  playOverlay: {
    position: 'absolute',
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(18, 17, 29, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 3,
  },
  durationPill: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(18, 17, 29, 0.72)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  durationText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: tf.bold,
  },
  qualityBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(108, 92, 231, 0.88)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  qualityBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: tf.bold,
  },
  caption: {
    fontSize: 15,
    lineHeight: 21,
    paddingHorizontal: 8,
    paddingTop: 6,
    fontFamily: tf.regular,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    paddingHorizontal: 8,
    marginTop: 4,
  },
  meta: {
    fontSize: 12,
    opacity: 0.9,
    fontFamily: tf.regular,
  },
  viewerSafe: {
    flex: 1,
    backgroundColor: '#0B0A12',
  },
  viewerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerTitleWrap: {
    flex: 1,
  },
  viewerTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: tf.bold,
  },
  viewerSub: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 12.5,
    marginTop: 2,
    fontFamily: tf.regular,
  },
  hdPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  hdPillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: tf.bold,
  },
  viewerStage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000000',
  },
  fullscreenVideo: {
    width: '100%',
    height: '100%',
  },
  statusOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.56)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 10,
  },
  statusOverlayText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontFamily: tf.semibold,
  },
  errorTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontFamily: tf.bold,
  },
  errorSub: {
    color: 'rgba(255, 255, 255, 0.75)',
    fontSize: 14,
    textAlign: 'center',
    fontFamily: tf.regular,
  },
  retryBtn: {
    marginTop: 6,
    paddingHorizontal: 24,
    paddingVertical: 11,
    borderRadius: 12,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: tf.bold,
  },
});
