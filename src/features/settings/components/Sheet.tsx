import { X } from 'lucide-react-native';
import { type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';

import { useTheme } from '@/theme/useTheme';
import { fonts as tf } from '@/theme/tokens';

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

export function Sheet({ visible, onClose, title, children }: SheetProps) {
  const { colors } = useTheme();
  const { height } = useWindowDimensions();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={st.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
        />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View
            style={[
              st.sheet,
              {
                maxHeight: height * 0.85,
                backgroundColor: colors.surface,
              },
            ]}
          >
            <View style={[st.handle, { backgroundColor: colors.line }]} />
            <View style={st.header}>
              <Text style={[st.title, { color: colors.text }]}>{title}</Text>
              <TouchableOpacity
                onPress={onClose}
                style={[st.close, { backgroundColor: colors.bubbleIn }]}
                accessibilityRole="button"
                accessibilityLabel="Close"
                hitSlop={8}
              >
                <X size={16} color={colors.text} strokeWidth={2.2} />
              </TouchableOpacity>
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={st.content}
              bounces={false}
              showsVerticalScrollIndicator={false}
            >
              {children}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

export interface OptionItem<T extends string> {
  value: T;
  label: string;
  description?: string;
  swatch?: string;
}

export interface OptionSheetProps<T extends string> {
  visible: boolean;
  title: string;
  description?: string;
  options: OptionItem<T>[];
  value: T;
  onSelect: (value: T) => void;
  onClose: () => void;
}

export function OptionSheet<T extends string>({
  visible,
  title,
  description,
  options,
  value,
  onSelect,
  onClose,
}: OptionSheetProps<T>) {
  const { colors } = useTheme();

  return (
    <Sheet visible={visible} title={title} onClose={onClose}>
      {description ? (
        <Text style={[st.description, { color: colors.muted }]}>
          {description}
        </Text>
      ) : null}
      <View style={[st.optionsCard, { borderColor: colors.line }]}>
        {options.map((option, index) => {
          const selected = option.value === value;
          return (
            <TouchableOpacity
              key={option.value}
              style={[
                st.option,
                index > 0 && { borderTopWidth: 1, borderTopColor: colors.line },
              ]}
              activeOpacity={0.7}
              onPress={() => {
                onSelect(option.value);
                onClose();
              }}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ selected }}
            >
              {option.swatch ? (
                <View
                  style={[
                    st.swatch,
                    {
                      backgroundColor: option.swatch,
                      borderColor: colors.line,
                    },
                  ]}
                />
              ) : null}
              <View style={st.optionBody}>
                <Text style={[st.optionLabel, { color: colors.text }]}>
                  {option.label}
                </Text>
                {option.description ? (
                  <Text style={[st.optionDesc, { color: colors.muted }]}>
                    {option.description}
                  </Text>
                ) : null}
              </View>
              <View
                style={[
                  st.radio,
                  {
                    borderColor: selected ? colors.accent : colors.muted,
                  },
                ]}
              >
                {selected ? (
                  <View
                    style={[st.radioDot, { backgroundColor: colors.accent }]}
                  />
                ) : null}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </Sheet>
  );
}

const st = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(17, 24, 39, 0.45)',
  },
  sheet: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: {
    fontSize: 20,
    fontFamily: tf.display,
  },
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingBottom: 32,
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
    fontFamily: tf.regular,
  },
  optionsCard: {
    borderRadius: 24,
    overflow: 'hidden',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  optionBody: {
    flex: 1,
    paddingRight: 8,
  },
  optionLabel: {
    fontSize: 16,
    fontFamily: tf.medium,
  },
  optionDesc: {
    fontSize: 13,
    marginTop: 2,
    fontFamily: tf.regular,
  },
  swatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
    marginRight: 12,
    borderWidth: 1,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
