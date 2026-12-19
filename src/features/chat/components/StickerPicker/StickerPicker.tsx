import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { useCallback, useMemo, useState } from 'react';
import {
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
  ALL_STICKERS,
  STICKER_CATEGORIES,
  type StickerCategoryId,
  type StickerItem,
} from './stickerData';
import { useRecentStickers } from './useRecentStickers';
import { fonts as tf } from '@/theme/tokens';

/**
 * StickerPicker: UI ONLY.
 * Renders sticker categories, recent stickers, and search using the Textlio
 * theme system, and emits the selected StickerItem to its parent composer.
 */

type TabId = 'recent' | StickerCategoryId;

export interface StickerPickerProps {
  /** Called with the selected StickerItem when the user taps a sticker. */
  onSelect: (sticker: StickerItem) => void;
  /** Called when the user taps the close button in the picker header. */
  onClose: () => void;
  /** Panel height. Defaults to 320. */
  height?: number;
}

const COLUMNS = 4;
const GRID_PADDING = 12;
const GRID_GAP = 8;
const TAB_SIZE = 44;

export function StickerPicker({
  onSelect,
  onClose,
  height = 320,
}: StickerPickerProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const { width } = useWindowDimensions();
  const { recentStickers, addRecentSticker, clearRecentStickers } = useRecentStickers();

  // Default to Recent if the user already has recent stickers, otherwise Reactions.
  const [chosenTab, setChosenTab] = useState<TabId | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const activeTab: TabId =
    chosenTab ?? (recentStickers.length > 0 ? 'recent' : 'reactions');

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const isSearching = trimmedQuery.length > 0;

  // Tab bar items: Recent first, followed by each static sticker category.
  const tabs = useMemo(
    () => [
      { id: 'recent' as TabId, label: 'Recently used', icon: null as string | null },
      ...STICKER_CATEGORIES.map((category) => ({
        id: category.id as TabId,
        label: category.label,
        icon: category.icon,
      })),
    ],
    []
  );

  // Resolve stickers & section heading for either search mode or active tab.
  const { stickers, sectionLabel } = useMemo(() => {
    if (isSearching) {
      const matches = ALL_STICKERS.filter(
        (sticker) =>
          sticker.label.toLowerCase().includes(trimmedQuery) ||
          sticker.keywords.some((keyword) =>
            keyword.toLowerCase().includes(trimmedQuery)
          )
      );
      return { stickers: matches, sectionLabel: 'SEARCH RESULTS' };
    }

    if (activeTab === 'recent') {
      return { stickers: recentStickers, sectionLabel: 'RECENTLY USED' };
    }

    const category =
      STICKER_CATEGORIES.find((item) => item.id === activeTab) ??
      STICKER_CATEGORIES[0];
    return {
      stickers: category.stickers,
      sectionLabel: category.label.toUpperCase(),
    };
  }, [activeTab, isSearching, recentStickers, trimmedQuery]);

  // Compute responsive square cell width for 4 columns.
  const cellSize = Math.floor(
    (width - GRID_PADDING * 2 - GRID_GAP * (COLUMNS - 1)) / COLUMNS
  );

  const handleSelect = useCallback(
    (sticker: StickerItem) => {
      if (!sticker.id || (!sticker.image && !sticker.emoji)) return;
      addRecentSticker(sticker.id);
      onSelect(sticker);
    },
    [addRecentSticker, onSelect]
  );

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
      {/* Top search & close bar */}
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
            placeholder="Search stickers"
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            style={[
              styles.searchInput,
              {
                color: colors.text,
                fontSize: 14,
              },
            ]}
          />
          {isSearching && (
            <Pressable
              onPress={() => setSearchQuery('')}
              accessibilityRole="button"
              accessibilityLabel="Clear sticker search"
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
          accessibilityLabel="Close sticker picker"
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

      {/* Category tabs (hidden during search) */}
      {!isSearching && (
        <View style={styles.tabBar}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: GRID_PADDING, gap: spacing.xs }}
          >
            {tabs.map((tab) => {
              const selected = tab.id === activeTab;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => setChosenTab(tab.id)}
                  accessibilityRole="tab"
                  accessibilityLabel={tab.label}
                  accessibilityState={{ selected }}
                  style={[
                    styles.tab,
                    { borderRadius: radius.circle },
                    selected && { backgroundColor: colors.accentSoft },
                  ]}
                >
                  {tab.icon === null ? (
                    <SymbolView
                      name={{ ios: 'clock', android: 'schedule', web: 'schedule' }}
                      size={20}
                      tintColor={selected ? colors.accentText : colors.muted}
                    />
                  ) : (
                    <Text style={styles.tabEmoji}>{tab.icon}</Text>
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Section title + optional Clear action for Recents */}
      <View
        style={[
          styles.sectionRow,
          { marginHorizontal: GRID_PADDING + 4, marginBottom: spacing.xs },
        ]}
      >
        <Text style={[typography.label, { color: colors.muted }]}>
          {sectionLabel}
        </Text>
        {!isSearching && activeTab === 'recent' && recentStickers.length > 0 && (
          <Pressable onPress={clearRecentStickers} hitSlop={8}>
            <Text style={[typography.label, { color: colors.accentText }]}>
              Clear
            </Text>
          </Pressable>
        )}
      </View>

      {/* Sticker Grid */}
      {stickers.length === 0 ? (
        <View style={styles.empty}>
          <Text style={[typography.body, { color: colors.muted, textAlign: 'center' }]}>
            {isSearching
              ? 'No stickers match your search.'
              : 'Stickers you send will appear here.'}
          </Text>
        </View>
      ) : (
        <FlatList
          key={`${activeTab}-${isSearching ? 'search' : 'tab'}`}
          data={stickers}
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
              onPress={() => handleSelect(item)}
              accessibilityRole="button"
              accessibilityLabel={`Send ${item.label} sticker`}
              style={({ pressed }) => [
                styles.stickerCell,
                {
                  width: cellSize,
                  height: cellSize,
                  borderRadius: radius.bubble,
                  backgroundColor: item.image
                    ? colors.background
                    : item.badgeColor,
                  opacity: pressed ? 0.72 : 1,
                },
              ]}
            >
              {item.image ? (
                <Image
                  source={item.image}
                  style={styles.stickerImage}
                  contentFit="contain"
                />
              ) : (
                <>
                  <Text style={styles.stickerGlyph}>{item.emoji}</Text>
                  <Text
                    style={styles.stickerLabel}
                    numberOfLines={1}
                  >
                    {item.label}
                  </Text>
                </>
              )}
            </Pressable>
          )}
        />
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
    paddingVertical: 0,
  },
  closeButton: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  tab: {
    width: TAB_SIZE,
    height: TAB_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabEmoji: {
    fontSize: 20,
    fontFamily: tf.regular,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  stickerCell: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
    gap: 4,
  },
  stickerImage: {
    width: '82%',
    height: '82%',
  },
  stickerGlyph: {
    fontSize: 34,
    fontFamily: tf.regular,
  },
  stickerLabel: {
    fontSize: 12,
    fontFamily: tf.semibold,
    color: '#1E1B2E',
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
});
