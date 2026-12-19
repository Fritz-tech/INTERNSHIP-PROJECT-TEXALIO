import { Image } from 'expo-image';
import { useNavigation, useRouter } from 'expo-router';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Phone,
  PhoneCall,
  Video,
} from 'lucide-react-native';
import { memo, useLayoutEffect, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ElegantBackdrop, GlassSurface } from '@/components/GlassUI';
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
import { getAvatarColors } from '../../theme/avatarTints';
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
  const initial = (name.trim()[0] || 'T').toUpperCase();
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

const CallHistoryRow = memo(function CallHistoryRow({
  item,
  surfaceBg,
  borderColor,
  radiusPx,
  isFirst,
  isLast,
  onCallBack,
}: {
  item: CallHistoryItem;
  surfaceBg: string;
  borderColor: string;
  radiusPx: number;
  isFirst: boolean;
  isLast: boolean;
  onCallBack: (item: CallHistoryItem) => void;
}) {
  const { colors, fonts } = useTheme();
  const DirectionIcon =
    item.direction === 'outgoing' ? ArrowUpRight : ArrowDownLeft;

  return (
    <View
      style={[
        styles.row,
        {
          backgroundColor: surfaceBg,
          borderColor,
          borderLeftWidth: 1,
          borderRightWidth: 1,
          borderTopWidth: isFirst ? 1 : 0,
          borderBottomWidth: isLast ? 1 : 0,
          borderTopLeftRadius: isFirst ? radiusPx : 0,
          borderTopRightRadius: isFirst ? radiusPx : 0,
          borderBottomLeftRadius: isLast ? radiusPx : 0,
          borderBottomRightRadius: isLast ? radiusPx : 0,
        },
      ]}
    >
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
            { color: colors.text, fontFamily: fonts.bold },
          ]}
          numberOfLines={1}
        >
          {item.peerName}
        </Text>

        <View style={styles.metaRow}>
          <DirectionIcon size={14} color={colors.muted} strokeWidth={2.1} />
          <Text
            style={[
              styles.metaText,
              { color: colors.muted, fontFamily: fonts.regular },
            ]}
            numberOfLines={1}
          >
            {item.direction === 'outgoing' ? 'Outgoing' : 'Incoming'} ·{' '}
            {item.isVideo ? 'Video' : 'Voice'}
            {item.timeLabel ? ` · ${item.timeLabel}` : ''}
          </Text>
        </View>
      </View>

      {item.peerId ? (
        <ScalePressable
          onPress={() => onCallBack(item)}
          scaleTo={0.93}
          style={[styles.callBackBtn, { backgroundColor: colors.accentSoft }]}
          accessibilityRole="button"
          accessibilityLabel={`Call ${item.peerName}`}
        >
          {item.isVideo ? (
            <Video size={18} color={colors.accentText} strokeWidth={2.1} />
          ) : (
            <Phone size={18} color={colors.accentText} strokeWidth={2.1} />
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
  const borderColor = isGlassTheme ? glass.border : colors.line;

  const listHeader = (
    <View>
      <View style={styles.header}>
        <Text
          style={[
            styles.pageTitle,
            { color: colors.text, fontFamily: fonts.display },
          ]}
        >
          Calls
        </Text>
        <Text
          style={[
            styles.pageSubtitle,
            { color: colors.muted, fontFamily: fonts.regular },
          ]}
        >
          Recent voice, video, and group calls
        </Text>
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
              : calls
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
        ItemSeparatorComponent={() => (
          <View
            style={{
              backgroundColor: surfaceColor,
              borderLeftWidth: 1,
              borderRightWidth: 1,
              borderColor,
            }}
          >
            <View
              style={[styles.separator, { backgroundColor: colors.line }]}
            />
          </View>
        )}
        renderItem={({ item, index }) => (
          <CallHistoryRow
            item={item}
            surfaceBg={surfaceColor}
            borderColor={borderColor}
            radiusPx={radius.card}
            isFirst={index === 0}
            isLast={index === calls.length - 1}
            onCallBack={handleCallBack}
          />
        )}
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
            <GlassSurface borderRadius={radius.card} style={styles.emptyCard} elevated={false}>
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
                No calls yet
              </Text>
              <Text
                style={[
                  styles.emptySub,
                  { color: colors.muted, fontFamily: fonts.regular },
                ]}
              >
                Start a voice, video, or screen-share call with any contact.
              </Text>
              <ScalePressable
                onPress={() => router.push('/contacts/add')}
                style={[
                  styles.emptyCta,
                  {
                    backgroundColor: colors.accent,
                    borderRadius: radius.button,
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
            </GlassSurface>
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
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 28,
  },
  header: {
    marginBottom: 18,
  },
  pageTitle: {
    fontSize: 34,
    letterSpacing: -0.6,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  pageSubtitle: {
    fontSize: 14,
    marginTop: 4,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  errorBanner: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 16,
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
    minHeight: 74,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 13,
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
    fontSize: 15.5,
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
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 75,
  },
  emptyCard: {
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
