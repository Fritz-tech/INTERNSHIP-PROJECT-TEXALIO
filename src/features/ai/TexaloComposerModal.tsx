import { Check, Sparkles, X } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FilterChip, GlassSurface } from '@/components/GlassUI';
import {
  type TexaloAiMode,
  sendTexaloAiMessage,
} from '@/features/ai/texaloAiService';
import { useTheme } from '@/theme/useTheme';
import { fonts as tf } from '@/theme/tokens';

const QUICK_CHIPS = [
  'Draft a warm, polite reply',
  'Make my message clear and polite',
  'Make my message shorter',
  'Help explain a study question',
];

export function TexaloComposerModal({
  visible,
  contactName,
  currentDraft,
  onClose,
  onInsertText,
}: {
  visible: boolean;
  contactName: string;
  currentDraft: string;
  onClose: () => void;
  onInsertText: (text: string) => void;
}) {
  const { colors, glass, isGlassTheme } = useTheme();
  const [mode, setMode] = useState<TexaloAiMode>('write_message');
  const [prompt, setPrompt] = useState('');
  const [resultText, setResultText] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleGenerate = async (overridePrompt?: string) => {
    const query = (overridePrompt ?? prompt).trim();
    if (!query || loading) return;

    setLoading(true);
    setErrorText(null);
    try {
      const res = await sendTexaloAiMessage({
        message: query,
        mode,
        draftText: currentDraft.trim() || undefined,
        contactName: contactName.trim() || undefined,
      });
      setResultText(res.reply);
    } catch (err) {
      setErrorText(
        err instanceof Error && err.message
          ? err.message
          : 'Texalo AI could not respond right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <SafeAreaView
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderColor: isGlassTheme ? glass.border : colors.line,
            },
          ]}
          edges={['bottom']}
        >
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <View style={[styles.badge, { backgroundColor: colors.accent }]}>
                <Sparkles size={15} color={colors.onAccent} strokeWidth={2.3} />
              </View>
              <View>
                <Text style={[styles.title, { color: colors.text }]}>
                  Texalo AI Writing Helper
                </Text>
                <Text style={[styles.sub, { color: colors.muted }]}>
                  Write messages or answer study questions for {contactName}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: colors.accentSoft }]}
              accessibilityRole="button"
              accessibilityLabel="Close Texalo AI helper"
            >
              <X size={18} color={colors.text} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.body}
          >
            <View style={styles.modeRow}>
              <FilterChip
                label="Write Message"
                selected={mode === 'write_message'}
                onPress={() => setMode('write_message')}
              />
              <FilterChip
                label="Study Help"
                selected={mode === 'study'}
                onPress={() => setMode('study')}
              />
              <FilterChip
                label="Talk"
                selected={mode === 'talk'}
                onPress={() => setMode('talk')}
              />
            </View>

            {currentDraft.trim() ? (
              <GlassSurface borderRadius={16} style={styles.draftCard} elevated={false}>
                <Text style={[styles.draftLabel, { color: colors.muted }]}>
                  CURRENT MESSAGE DRAFT
                </Text>
                <Text style={[styles.draftBody, { color: colors.text }]} numberOfLines={3}>
                  {currentDraft.trim()}
                </Text>
              </GlassSurface>
            ) : null}

            <View style={styles.chipsWrap}>
              {QUICK_CHIPS.map((chip) => (
                <Pressable
                  key={chip}
                  onPress={() => {
                    setPrompt(chip);
                    void handleGenerate(chip);
                  }}
                  style={[
                    styles.quickChip,
                    {
                      backgroundColor: colors.accentSoft,
                      borderColor: colors.line,
                    },
                  ]}
                >
                  <Text style={[styles.quickChipText, { color: colors.accentText }]}>
                    {chip}
                  </Text>
                </Pressable>
              ))}
            </View>

            <TextInput
              style={[
                styles.promptInput,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.line,
                  color: colors.text,
                },
              ]}
              placeholder="Tell Texalo AI what to write or answer..."
              placeholderTextColor={colors.muted}
              value={prompt}
              onChangeText={setPrompt}
              multiline
              maxLength={1000}
            />

            <Pressable
              disabled={loading || !prompt.trim()}
              onPress={() => {
                void handleGenerate();
              }}
              style={[
                styles.generateBtn,
                {
                  backgroundColor: colors.accent,
                  opacity: loading || !prompt.trim() ? 0.55 : 1,
                },
              ]}
            >
              {loading ? (
                <ActivityIndicator size="small" color={colors.onAccent} />
              ) : (
                <>
                  <Sparkles size={16} color={colors.onAccent} />
                  <Text style={[styles.generateText, { color: colors.onAccent }]}>
                    Ask Texalo AI
                  </Text>
                </>
              )}
            </Pressable>

            {errorText ? (
              <Text style={[styles.errorText, { color: colors.danger }]}>
                {errorText}
              </Text>
            ) : null}

            {resultText ? (
              <GlassSurface borderRadius={20} style={styles.resultCard} elevated={false}>
                <Text selectable style={[styles.resultBody, { color: colors.text }]}>
                  {resultText}
                </Text>
                <Pressable
                  onPress={() => {
                    onInsertText(resultText);
                    onClose();
                  }}
                  style={[styles.insertBtn, { backgroundColor: colors.accent }]}
                >
                  <Check size={16} color={colors.onAccent} />
                  <Text style={[styles.insertText, { color: colors.onAccent }]}>
                    Insert into message
                  </Text>
                </Pressable>
              </GlassSurface>
            ) : null}
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 9, 18, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    maxHeight: '86%',
    paddingTop: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
    gap: 10,
  },
  titleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  badge: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16.5,
    fontFamily: tf.bold,
  },
  sub: {
    fontSize: 12,
    marginTop: 1,
    fontFamily: tf.regular,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingHorizontal: 18,
    paddingBottom: 22,
    gap: 12,
  },
  modeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  draftCard: {
    padding: 12,
  },
  draftLabel: {
    fontSize: 12,
    fontFamily: tf.bold,
    letterSpacing: 0.7,
    marginBottom: 4,
  },
  draftBody: {
    fontSize: 13.5,
    lineHeight: 19,
    fontFamily: tf.regular,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  quickChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  quickChipText: {
    fontSize: 12.5,
    fontFamily: tf.bold,
  },
  promptInput: {
    minHeight: 74,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14.5,
    textAlignVertical: 'top',
    fontFamily: tf.regular,
  },
  generateBtn: {
    height: 46,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  generateText: {
    fontSize: 15,
    fontFamily: tf.bold,
  },
  errorText: {
    fontSize: 13,
    fontFamily: tf.semibold,
  },
  resultCard: {
    padding: 15,
    gap: 12,
  },
  resultBody: {
    fontSize: 14.5,
    lineHeight: 21,
    fontFamily: tf.regular,
  },
  insertBtn: {
    height: 42,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  insertText: {
    fontSize: 14,
    fontFamily: tf.bold,
  },
});
