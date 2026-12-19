import { Image } from 'expo-image';
import { useNavigation, useRouter } from 'expo-router';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Phone,
  PhoneCall,
  Video,
} from 'lucide-react-native';
import { memo, useLayoutEffect, useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ElegantBackdrop } from '@/components/GlassUI';
import {
  ChatsSkeletonCard,
  ConnectionErrorState,
} from '@/components/LoadingStates';
import { ScalePressable } from '@/components/ScalePressable';

import { useCallCoordinator } from '../../features/calls/CallContext';
import {
  type CallHistoryItem,
  useCallHistory,
} from '../../features/calls/useCallHistory';
import { getAvatarColors, getInitials } from '../../theme/avatarTints';
import { useTheme } from '../../theme/useTheme';
import { fonts as tf } from '@/theme/tokens';

const CallHistoryAvatar = memo(function CallHistoryAvatar({
  id,
  name,
  image,
  fallbackTint,
}: {
  id: string;
  name: string;
  image: string | null;
  fallbackTint: string;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const { isDark, fonts } = useTheme();
  const tint = getAvatarColors(name || id, isDark);
  const initial = getInitials(name || 'T');
  const showImage = Boolean(image) && !imageFailed;

  return (
    <View style={[styles.avatar, { backgroundColor: showImage ? fallbackTint : tint.bg }]}>
      {showImage && image ? (
        <Image
          source={{ uri: image }}
          recyclingKey={id}
          contentFit="cover"
          cachePolicy="memory-disk"
          style={styles.avatarImage}
          onError={() => setImageFailed(true)}
        />
      ) : (
        <Text style={[styles.avatarText, { color: tint.fg, fontFamily: fonts.semibold }]}>{initial}</Text>
      )}
    </View>
  );
});

function callMeta(item: CallHistoryItem): string {
  const kind = item.isVideo ? 'video' : 'voice';
  const lead = item.missed
    ? `Missed ${kind}`
    : item.isGroup
      ? `Group ${kind}`
      : `${item.direction === 'outgoing' ? 'Outgoing' : 'Incoming'} ${kind}`;
  return [lead, item.durationLabel, item.timeLabel].filter(Boolean).join(' · ');
}

const CallHistoryRow = memo(function CallHistoryRow({
  item,
  onCallBack,
}: {
  item: CallHistoryItem;
  onCallBack: (item: CallHistoryItem) => void;
}) {
  const { colors, fonts } = useTheme();
  const outgoing = item.direction === 'outgoing' && !item.missed;
  const DirectionIcon = outgoing ? ArrowUpRight : ArrowDownLeft;
  const arrowColor = item.missed
    ? colors.danger
    : outgoing
      ? colors.accentText
      : colors.onlineText;

  return (
    <View style={styles.row}>
      <CallHistoryAvatar
        id={item.cid}
        name={item.peerName}
        image={item.peerImage}
        fallbackTint={colors.surfaceStrong}
      />

      <View style={styles.rowDetails}>
        <Text
          style={[
            styles.peerName,
            { color: item.missed ? colors.danger : colors.text, fontFamily: fonts.semibold },
          ]}
          numberOfLines={1}
        >
          {item.peerName}
        </Text>
        <View style={styles.metaRow}>
          <DirectionIcon size={14} color={arrowColor} strokeWidth={2.2} />
          <Text
            style={[styles.metaText, { color: colors.muted, fontFamily: fonts.regular }]}
            numberOfLines={1}
          >
            {callMeta(item)}
          </Text>
        </View>
      </View>

      {item.peerId ? (
        <ScalePressable
          onPress={() => onCallBack(item)}
          scaleTo={0.93}
          style={[styles.callBackBtn, { backgroundColor: colors.accentSoft }]}
          accessibilityRole="button"
          accessibilityLabel={`${item.isVideo ? 'Video call' : 'Voice call'} ${item.peerName}`}
        >
          {item.isVideo ? (
            <Video size={19} color={colors.accentText} strokeWidth={2} />
          ) : (
            <Phone size={18} color={colors.accentText} strokeWidth={2} />
          )}
        </ScalePressable>
      ) : null}
    </View>
  );
});

export default function CallsTabScreen() {
  const navigation = useNavigation();
  const router = useRouter();
  const { isDark, isGlassTheme, colors, glass, fonts, radius } = useTheme();
  const { calls, loading, refreshing, error, refresh } = useCallHistory();
  const [filter, setFilter] = useState<'all' | 'missed'>('all');
  const shown = useMemo(
    () => (filter === 'missed' ? calls.filter((c) => c.missed) : calls),
    [calls, filter]
  );
  const { startOneToOneCall } = useCallCoordinator();

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
  }, [navigation]);

  const handleCallBack = (item: CallHistoryItem) => {
    if (!item.peerId) return;
    void startOneToOneCall({
      peerId: item.peerId,
      peerName: item.peerName,
      peerImage: item.peerImage,
      video: item.isVideo,
    });
  };

  const surfaceColor = isGlassTheme ? glass.cardBg : colors.surface;

  const listHeader = (
    <View>
      <View style={styles.header}>
        <Text
          accessibilityRole="header"
          style={[styles.pageTitle, { color: colors.text, fontFamily: fonts.display }]}
        >
          Calls
        </Text>
        <View
          accessibilityRole="tablist"
          style={[styles.segment, { backgroundColor: surfaceColor }]}
        >
          {(['all', 'missed'] as const).map((key) => {
            const active = filter === key;
            return (
              <ScalePressable
                key={key}
                onPress={() => setFilter(key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={[styles.segBtn, active && { backgroundColor: colors.ink }]}
              >
                <Text
                  style={[
                    styles.segText,
                    {
                      color: active ? colors.onInk : colors.muted,
                      fontFamily: active ? fonts.semibold : fonts.medium,
                    },
                  ]}
                >
                  {key === 'all' ? 'All' : 'Missed'}
                </Text>
              </ScalePressable>
            );
          })}
        </View>
      </View>

      {error && calls.length > 0 ? (
        <View
          style={[
            styles.errorBanner,
            {
              backgroundColor: surfaceColor,
              borderColor: colors.danger,
              borderRadius: radius.md,
            },
          ]}
        >
          <Text
            style={[
              styles.errorText,
              { color: colors.danger, fontFamily: fonts.medium },
            ]}
          >
            {error}
          </Text>
          <ScalePressable
            onPress={() => {
              void refresh();
            }}
          >
            <Text
              maxFontSizeMultiplier={1.3}
              style={[
                styles.retryLink,
                { color: colors.accentText, fontFamily: fonts.bold },
              ]}
            >
              Retry
            </Text>
          </ScalePressable>
        </View>
      ) : null}
      {shown.length > 0 ? (
        <Text style={[styles.sectionLabel, { color: colors.muted, fontFamily: fonts.semibold }]}>
          RECENT
        </Text>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <ElegantBackdrop />

      <FlatList
        data={
          loading && calls.length === 0
            ? []
            : error && calls.length === 0
              ? []
              : shown
        }
        keyExtractor={(item) => item.cid}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        ListHeaderComponent={listHeader}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              void refresh();
            }}
            tintColor={colors.accentText}
          />
        }
        renderItem={({ item, index }) => {
          const isFirst = index === 0;
          const isLast = index === shown.length - 1;
          return (
            <View
              style={{
                backgroundColor: surfaceColor,
                marginHorizontal: 12,
                borderTopLeftRadius: isFirst ? 28 : 0,
                borderTopRightRadius: isFirst ? 28 : 0,
                borderBottomLeftRadius: isLast ? 28 : 0,
                borderBottomRightRadius: isLast ? 28 : 0,
                paddingTop: isFirst ? 6 : 0,
                paddingBottom: isLast ? 6 : 0,
              }}
            >
              <CallHistoryRow item={item} onCallBack={handleCallBack} />
            </View>
          );
        }}
        ListEmptyComponent={() => {
          if (loading && calls.length === 0) {
            return <ChatsSkeletonCard rows={4} />;
          }
          if (error && calls.length === 0) {
            return (
              <ConnectionErrorState
                title="Could not load calls"
                subtitle={error}
                retrying={refreshing}
                onRetry={() => {
                  void refresh();
                }}
              />
            );
          }
          return (
            <View style={[styles.emptyCard, { backgroundColor: surfaceColor }]}>
              <View
                style={[
                  styles.emptyIconBadge,
                  {
                    backgroundColor: colors.accentTint5,
                    borderColor: colors.accentBorder5,
                  },
                ]}
              >
                <PhoneCall size={26} color={colors.accentText} strokeWidth={2} />
              </View>
              <Text
                style={[
                  styles.emptyTitle,
                  { color: colors.text, fontFamily: fonts.bold },
                ]}
              >
                {filter === 'missed' ? 'No missed calls' : 'No calls yet'}
              </Text>
              <Text
                style={[
                  styles.emptySub,
                  { color: colors.muted, fontFamily: fonts.regular },
                ]}
              >
                {filter === 'missed'
                  ? 'Calls you did not answer will show up here.'
                  : 'Start a voice, video, or screen-share call with any contact.'}
              </Text>
              <ScalePressable
                onPress={() => router.push('/contacts/add')}
                style={[
                  styles.emptyCta,
                  {
                    backgroundColor: colors.accent,
                    borderRadius: 23,
                  },
                ]}
              >
                <Text
                  maxFontSizeMultiplier={1.3}
                  style={[
                    styles.emptyCtaText,
                    { color: colors.onAccent, fontFamily: fonts.bold },
                  ]}
                >
                  Find People to Call
                </Text>
              </ScalePressable>
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 14,
    paddingBottom: 120,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 4,
  },
  segment: {
    flexDirection: 'row',
    gap: 4,
    padding: 3,
    borderRadius: 14,
  },
  segBtn: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segText: {
    fontSize: 14,
    includeFontPadding: false,
    fontFamily: tf.medium,
  },
  sectionLabel: {
    fontSize: 13,
    letterSpacing: 0.5,
    marginTop: 22,
    marginBottom: 10,
    marginHorizontal: 20,
    includeFontPadding: false,
    fontFamily: tf.semibold,
  },
  pageTitle: {
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: -0.7,
    includeFontPadding: false,
    fontFamily: tf.display,
  },
  errorBanner: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginTop: 16,
    marginHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    fontFamily: tf.regular,
  },
  retryLink: {
    fontSize: 13,
    fontFamily: tf.regular,
  },
  row: {
    minHeight: 66,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    gap: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  avatarText: {
    fontSize: 17,
    fontFamily: tf.bold,
  },
  rowDetails: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  peerName: {
    fontSize: 16,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    fontSize: 13,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  callBackBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    marginHorizontal: 12,
    marginTop: 18,
    borderRadius: 28,
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 24,
    gap: 8,
  },
  emptyIconBadge: {
    width: 60,
    height: 60,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 17,
    marginTop: 4,
    fontFamily: tf.regular,
  },
  emptySub: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 8,
    fontFamily: tf.regular,
  },
  emptyCta: {
    minHeight: 44,
    paddingHorizontal: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyCtaText: {
    fontSize: 14.5,
    fontFamily: tf.regular,
  },
});
