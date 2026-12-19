import { SymbolView } from 'expo-symbols';
import { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import { useTheme } from '../../../../theme/useTheme';
import { EMOJI_CATEGORIES, EmojiCategoryId } from './emojiData';
import { useRecentEmojis } from './useRecentEmojis';
import { fonts as tf } from '@/theme/tokens';

/**
 * EmojiPicker: UI ONLY.
 * It never touches the message input or the chat backend. It just tells
 * its parent which emoji was tapped (onSelect). The Chat Composer decides
 * what to do with it (insert it into the text at the cursor).
 */

type TabId = 'recent' | EmojiCategoryId;

export interface EmojiPickerProps {
  /** Called with the emoji character when the user taps one. */
  onSelect: (emoji: string) => void;
  /** Optional backspace key, so the picker can replace the keyboard. */
  onBackspace?: () => void;
  /** Panel height. 300 is close to a phone keyboard. */
  height?: number;
}

const COLUMNS = 8;
const GRID_PADDING = 12; // design's horizontal screen padding
const TAB_SIZE = 44;     // design's minimum touch target

export function EmojiPicker({ onSelect, onBackspace, height = 300 }: EmojiPickerProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const { width } = useWindowDimensions();
  const { recents, addRecent } = useRecentEmojis();

  // null = "not chosen yet": show Recent if the user has any, else Smileys.
  const [chosenTab, setChosenTab] = useState<TabId | null>(null);
  const activeTab: TabId = chosenTab ?? (recents.length > 0 ? 'recent' : 'smileys');

  // Tab list: Recent first, then each category.
  const tabs = useMemo(
    () => [
      { id: 'recent' as TabId, label: 'Recently used', icon: null as string | null },
      ...EMOJI_CATEGORIES.map((c) => ({ id: c.id as TabId, label: c.label, icon: c.icon })),
    ],
    [],
  );

  // Emojis for the active tab + its section label.
  const { emojis, sectionLabel } = useMemo(() => {
    if (activeTab === 'recent') {
      return { emojis: recents, sectionLabel: 'RECENTLY USED' };
    }
    const category = EMOJI_CATEGORIES.find((c) => c.id === activeTab)!;
    return { emojis: category.emojis, sectionLabel: category.label.toUpperCase() };
  }, [activeTab, recents]);

  // Square cells that exactly fill the row width.
  const cellSize = Math.floor((width - GRID_PADDING * 2) / COLUMNS);

  const handleSelect = useCallback(
    (emoji: string) => {
      addRecent(emoji); // remember it locally
      onSelect(emoji);  // hand it to the composer
    },
    [addRecent, onSelect],
  );

  return (
    <View
      style={[
        styles.container,
        { height, backgroundColor: colors.surface, borderTopColor: colors.line },
      ]}
    >
      {/* Category tabs */}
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
                  // Selected tab uses the soft purple fill from the design.
                  selected && { backgroundColor: colors.accentSoft },
                ]}
              >
                {tab.icon === null ? (
                  <SymbolView
                    name={{ ios: 'clock', android: 'schedule', web: 'schedule' }}
                    size={22}
                    tintColor={selected ? colors.accentText : colors.muted}
                  />
                ) : (
                  <Text style={styles.tabEmoji}>{tab.icon}</Text>
                )}
              </Pressable>
            );
          })}
        </ScrollView>

        {onBackspace && (
          <Pressable
            onPress={onBackspace}
            accessibilityRole="button"
            accessibilityLabel="Delete"
            style={styles.tab}
          >
            <SymbolView
              name={{ ios: 'delete.left', android: 'backspace', web: 'backspace' }}
              size={22}
              tintColor={colors.muted}
            />
          </Pressable>
        )}
      </View>

      {/* Section label: same style as "PINNED" / "ALL CHATS" */}
      <Text
        style={[
          typography.label,
          { color: colors.muted, marginHorizontal: GRID_PADDING + 4, marginBottom: spacing.sm },
        ]}
      >
        {sectionLabel}
      </Text>

      {/* Emoji grid */}
      {emojis.length === 0 ? (
        // Empty state, only possible on the Recent tab.
        <View style={styles.empty}>
          <Text style={[typography.body, { color: colors.muted, textAlign: 'center' }]}>
            Emojis you use will appear here.
          </Text>
        </View>
      ) : (
        <FlatList
          key={activeTab} // resets scroll position when switching tabs
          data={emojis}
          numColumns={COLUMNS}
          keyExtractor={(item) => item}
          contentContainerStyle={{ paddingHorizontal: GRID_PADDING }}
          keyboardShouldPersistTaps="always" // taps work while the keyboard is open
          initialNumToRender={48}
          // Fixed-size cells let React Native skip measuring each row.
          getItemLayout={(_, index) => ({
            length: cellSize,
            offset: cellSize * Math.floor(index / COLUMNS),
            index,
          })}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => handleSelect(item)}
              accessibilityRole="button"
              accessibilityLabel={`Insert ${item}`}
              style={({ pressed }) => [
                { width: cellSize, height: cellSize },
                styles.cell,
                pressed && { backgroundColor: colors.accentSoft, borderRadius: radius.button },
              ]}
            >
              <Text style={{ fontSize: Math.floor(cellSize * 0.6) }}>{item}</Text>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderTopWidth: StyleSheet.hairlineWidth },
  tabBar: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  tab: { width: TAB_SIZE, height: TAB_SIZE, alignItems: 'center', justifyContent: 'center' },
  tabEmoji: { fontSize: 22, fontFamily: tf.regular },
  cell: { alignItems: 'center', justifyContent: 'center' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
});