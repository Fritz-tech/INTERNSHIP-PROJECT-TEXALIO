import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import type { TexaloAiModel } from '@/features/ai/texaloAiService';
import { useTheme } from '@/theme/useTheme';

/** Row of models to choose from, shown above the composer. */
export function AiModelPicker({
  models,
  selectedId,
  disabled,
  onSelect,
}: {
  models: TexaloAiModel[];
  selectedId: string | undefined;
  disabled: boolean;
  onSelect: (id: string) => void;
}) {
  const { colors, fonts } = useTheme();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.scroll}
      contentContainerStyle={styles.row}
      accessibilityRole="radiogroup"
      accessibilityLabel="AI model"
    >
      {models.map((model) => {
        const selected = model.id === selectedId;
        const textColor = selected ? colors.onAccent : colors.text;
        return (
          <Pressable
            key={model.id}
            onPress={() => onSelect(model.id)}
            disabled={disabled}
            style={[
              styles.chip,
              {
                backgroundColor: selected ? colors.accent : colors.surface,
                borderColor: selected ? colors.accent : colors.line,
              },
            ]}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected, disabled }}
            accessibilityLabel={`${model.name} by ${model.provider}`}
          >
            <Text style={[styles.name, { color: textColor, fontFamily: fonts.semibold }]}>
              {model.name}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  row: { gap: 8, paddingBottom: 8 },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 22,
    borderWidth: 1,
  },
  name: { fontSize: 14 },
});
