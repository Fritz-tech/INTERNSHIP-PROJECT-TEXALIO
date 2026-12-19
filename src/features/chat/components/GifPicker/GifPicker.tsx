import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';

import { useTheme } from '../../../../theme/useTheme';
import {
  GIF_QUICK_FILTERS,
  fetchGifs,
  isGifProviderConfigured,
  type GifItem,
} from './gifTypes';
import { fonts as tf } from '@/theme/tokens';

/**
 * GifPicker: UI ONLY.
 * Displays trending and searched GIFs in a themed grid, lets the user preview
 * a selected GIF (with Cancel or Send), and emits the confirmed GifItem.
 */

export interface GifPickerProps {
  /** Called when the user confirms sending the previewed GIF. */
  onSend: (gif: GifItem) => void;
  /** Called when the user closes the GIF picker panel. */
  onClose: () => void;
  /** Panel height. Defaults to 340. */
  height?: number;
}

const COLUMNS = 2;
const GRID_PADDING = 12;
const GRID_GAP = 8;

export function GifPicker({ onSend, onClose, height = 340 }: GifPickerProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const { width } = useWindowDimensions();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilterId, setActiveFilterId] = useState<string>('trending');
  const [gifs, setGifs] = useState<GifItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPlaceholder, setIsPlaceholder] = useState(!isGifProviderConfigured());
  const [selectedGif, setSelectedGif] = useState<GifItem | null>(null);

  const effectiveQuery =
    searchQuery.trim().length > 0
      ? searchQuery
      : GIF_QUICK_FILTERS.find((f) => f.id === activeFilterId)?.query ?? '';

  // Load trending or searched GIFs with a short debounce so typing feels smooth.
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(
      async () => {
        setIsLoading(true);
        setErrorMessage(null);
        try {
          const result = await fetchGifs(effectiveQuery, controller.signal);
          setGifs(result.items);
          setIsPlaceholder(result.isPlaceholder);
        } catch (error) {
          if (!controller.signal.aborted) {
            setErrorMessage(
              error instanceof Error ? error.message : 'Unable to load GIFs.'
            );
          }
        } finally {
          if (!controller.signal.aborted) {
            setIsLoading(false);
          }
        }
      },
      searchQuery.trim().length > 0 ? 250 : 0
    );

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [effectiveQuery, searchQuery]);

  const tileWidth = Math.floor(
    (width - GRID_PADDING * 2 - GRID_GAP * (COLUMNS - 1)) / COLUMNS
  );
  const tileHeight = Math.round(tileWidth * 0.68);

  const handleConfirmSend = useCallback(() => {
    if (!selectedGif) return;
    onSend(selectedGif);
    setSelectedGif(null);
  }, [onSend, selectedGif]);

  const handleCancelPreview = useCallback(() => {
    setSelectedGif(null);
  }, []);

  return (
    <View
      style={[
        styles.container,
        {
          height,
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
        },
      ]}
    >
      {/* Selected GIF preview mode (before sending) */}
      {selectedGif ? (
        <View style={[styles.previewContainer, { padding: GRID_PADDING, gap: spacing.md }]}>
          <View style={styles.previewHeader}>
            <Text style={[typography.label, { color: colors.muted }]}>
              GIF PREVIEW
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close GIF picker"
              hitSlop={8}
            >
              <SymbolView
                name={{ ios: 'xmark', android: 'close', web: 'close' }}
                size={20}
                tintColor={colors.muted}
              />
            </Pressable>
          </View>

          <View
            style={[
              styles.previewCard,
              {
                borderRadius: radius.bubble,
                backgroundColor: selectedGif.url
                  ? colors.background
                  : selectedGif.placeholderColor ?? colors.accentSoft,
                borderColor: colors.line,
              },
            ]}
          >
            {selectedGif.url ? (
              <Image
                source={{ uri: selectedGif.url }}
                style={styles.previewImage}
                contentFit="contain"
              />
            ) : (
              <View style={styles.placeholderContent}>
                <Text style={styles.previewEmoji}>
                  {selectedGif.placeholderEmoji ?? '🎞️'}
                </Text>
                <Text style={[typography.title, styles.placeholderTitle]}>
                  {selectedGif.title}
                </Text>
              </View>
            )}
            <View style={styles.gifBadge}>
              <Text style={styles.gifBadgeText}>GIF</Text>
            </View>
          </View>

          <View style={[styles.previewActions, { gap: spacing.sm }]}>
            <Pressable
              onPress={handleCancelPreview}
              accessibilityRole="button"
              accessibilityLabel="Cancel selected GIF"
              style={({ pressed }) => [
                styles.actionButton,
                {
                  backgroundColor: colors.accentSoft,
                  borderRadius: radius.button,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <Text style={[typography.title, { fontSize: 15, color: colors.accentText }]}>
                Cancel
              </Text>
            </Pressable>

            <Pressable
              onPress={handleConfirmSend}
              accessibilityRole="button"
              accessibilityLabel="Send GIF"
              style={({ pressed }) => [
                styles.actionButton,
                {
                  backgroundColor: colors.accent,
                  borderRadius: radius.button,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <SymbolView
                name={{ ios: 'paperplane.fill', android: 'send', web: 'send' }}
                size={16}
                tintColor={colors.onAccent}
              />
              <Text style={[typography.title, { fontSize: 15, color: colors.onAccent }]}>
                Send GIF
              </Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <>
          {/* Search bar + close button */}
          <View
            style={[
              styles.topBar,
              { paddingHorizontal: GRID_PADDING, paddingTop: spacing.sm, gap: spacing.sm },
            ]}
          >
            <View
              style={[
                styles.searchBox,
                {
                  backgroundColor: colors.accentSoft,
                  borderRadius: radius.input,
                  paddingHorizontal: spacing.md,
                },
              ]}
            >
              <SymbolView
                name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
                size={16}
                tintColor={colors.muted}
              />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search GIFs"
                placeholderTextColor={colors.muted}
                returnKeyType="search"
                style={[styles.searchInput, { color: colors.text }]}
              />
              {searchQuery.length > 0 && (
                <Pressable
                  onPress={() => setSearchQuery('')}
                  accessibilityRole="button"
                  accessibilityLabel="Clear GIF search"
                  hitSlop={8}
                >
                  <SymbolView
                    name={{ ios: 'xmark', android: 'close', web: 'close' }}
                    size={14}
                    tintColor={colors.muted}
                  />
                </Pressable>
              )}
            </View>

            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close GIF picker"
              style={({ pressed }) => [
                styles.closeButton,
                {
                  borderRadius: radius.circle,
                  backgroundColor: pressed ? colors.accentSoft : 'transparent',
                },
              ]}
            >
              <SymbolView
                name={{ ios: 'xmark', android: 'close', web: 'close' }}
                size={20}
                tintColor={colors.muted}
              />
            </Pressable>
          </View>

          {/* Trending / quick filter chips */}
          {searchQuery.trim().length === 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.filterScroll}
              contentContainerStyle={{
                paddingHorizontal: GRID_PADDING,
                paddingVertical: spacing.sm,
                gap: spacing.xs,
              }}
            >
              {GIF_QUICK_FILTERS.map((filter) => {
                const selected = filter.id === activeFilterId;
                return (
                  <Pressable
                    key={filter.id}
                    onPress={() => setActiveFilterId(filter.id)}
                    style={[
                      styles.filterChip,
                      {
                        borderRadius: radius.circle,
                        backgroundColor: selected
                          ? colors.accent
                          : colors.accentSoft,
                        paddingHorizontal: spacing.md,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 13,
                        fontFamily: tf.semibold,
                        color: selected ? colors.onAccent : colors.accentText,
                      }}
                    >
                      {filter.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          {/* Section header + demo indicator */}
          <View
            style={[
              styles.sectionRow,
              { marginHorizontal: GRID_PADDING + 2, marginBottom: spacing.xs },
            ]}
          >
            <Text style={[typography.label, { color: colors.muted }]}>
              {searchQuery.trim().length > 0 ? 'SEARCH RESULTS' : 'TRENDING GIFS'}
            </Text>
            {isPlaceholder && (
              <Text style={[typography.meta, { fontSize: 12, color: colors.muted }]}>
                Placeholder GIFs
              </Text>
            )}
          </View>

          {/* Grid / loading / empty states */}
          {isLoading ? (
            <View style={styles.centerState}>
              <ActivityIndicator color={colors.accent} />
            </View>
          ) : errorMessage ? (
            <View style={styles.centerState}>
              <Text style={[typography.body, { color: colors.danger, textAlign: 'center' }]}>
                {errorMessage}
              </Text>
            </View>
          ) : gifs.length === 0 ? (
            <View style={styles.centerState}>
              <Text style={[typography.body, { color: colors.muted, textAlign: 'center' }]}>
                No GIFs found for &quot;{searchQuery.trim()}&quot;.
              </Text>
            </View>
          ) : (
            <FlatList
              data={gifs}
              numColumns={COLUMNS}
              keyExtractor={(item) => item.id}
              contentContainerStyle={{
                paddingHorizontal: GRID_PADDING,
                paddingBottom: spacing.md,
                gap: GRID_GAP,
              }}
              columnWrapperStyle={{ gap: GRID_GAP }}
              keyboardShouldPersistTaps="always"
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => setSelectedGif(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`Preview ${item.title} GIF`}
                  style={({ pressed }) => [
                    styles.gifTile,
                    {
                      width: tileWidth,
                      height: tileHeight,
                      borderRadius: radius.bubble,
                      backgroundColor: item.previewUrl || item.url
                        ? colors.background
                        : item.placeholderColor ?? colors.accentSoft,
                      opacity: pressed ? 0.78 : 1,
                    },
                  ]}
                >
                  {item.previewUrl || item.url ? (
                    <Image
                      source={{ uri: item.previewUrl ?? item.url }}
                      style={styles.tileImage}
                      contentFit="cover"
                    />
                  ) : (
                    <View style={styles.placeholderContent}>
                      <Text style={styles.tileEmoji}>
                        {item.placeholderEmoji ?? '🎞️'}
                      </Text>
                      <Text style={styles.tileTitle} numberOfLines={1}>
                        {item.title}
                      </Text>
                    </View>
                  )}

                  <View style={styles.gifBadge}>
                    <Text style={styles.gifBadgeText}>GIF</Text>
                  </View>
                </Pressable>
              )}
            />
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchBox: {
    flex: 1,
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
    fontFamily: tf.regular,
  },
  closeButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterScroll: {
    flexGrow: 0,
  },
  filterChip: {
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  gifTile: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileImage: {
    width: '100%',
    height: '100%',
  },
  placeholderContent: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    gap: 4,
  },
  tileEmoji: {
    fontSize: 32,
    fontFamily: tf.regular,
  },
  tileTitle: {
    fontSize: 12,
    fontFamily: tf.semibold,
    color: '#1E1B2E',
  },
  gifBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(30, 27, 46, 0.72)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  gifBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: tf.bold,
    letterSpacing: 0.5,
  },
  previewContainer: {
    flex: 1,
    justifyContent: 'space-between',
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  previewCard: {
    flex: 1,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  previewEmoji: {
    fontSize: 56,
    fontFamily: tf.regular,
  },
  placeholderTitle: {
    color: '#1E1B2E',
  },
  previewActions: {
    flexDirection: 'row',
  },
  actionButton: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
