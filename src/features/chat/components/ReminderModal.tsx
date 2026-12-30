import {
  BookOpen,
  CalendarClock,
  Check,
  Clock,
  Trash2,
  X,
} from 'lucide-react-native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GlassSurface } from '@/components/GlassUI';
import { useTheme } from '@/theme/useTheme';

import {
  type ChatReminder,
  type ReminderType,
  createChatReminder,
  deleteChatReminder,
  formatReminderWhen,
  toggleReminderCompleted,
} from '../remindersService';
import { fonts as tf } from '@/theme/tokens';

function toDateInputString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toTimeInputString(d: Date): string {
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function getInitialDateTimeStrings(): { date: string; time: string } {
  const d = new Date(Date.now() + 3600_000);
  return { date: toDateInputString(d), time: toTimeInputString(d) };
}

function getPresetDateTimeStrings(
  preset: '15m' | '1h' | 'tonight' | 'tomorrow'
): { date: string; time: string } {
  const nowMs = Date.now();
  const d = new Date(nowMs);
  if (preset === '15m') {
    d.setMinutes(d.getMinutes() + 15);
  } else if (preset === '1h') {
    d.setHours(d.getHours() + 1);
  } else if (preset === 'tonight') {
    d.setHours(20, 0, 0, 0);
    if (d.getTime() <= nowMs) {
      d.setDate(d.getDate() + 1);
    }
  } else {
    d.setDate(d.getDate() + 1);
    d.setHours(9, 0, 0, 0);
  }
  return { date: toDateInputString(d), time: toTimeInputString(d) };
}

export function ReminderModal({
  visible,
  channelCid,
  reminders,
  onClose,
  onCreated,
  onUpdated,
  onDeleted,
}: {
  visible: boolean;
  channelCid: string;
  reminders: ChatReminder[];
  onClose: () => void;
  onCreated: (reminder: ChatReminder) => Promise<void> | void;
  onUpdated: (reminder: ChatReminder) => void;
  onDeleted: (id: string) => void;
}) {
  const { colors } = useTheme();

  const [reminderType, setReminderType] = useState<ReminderType>('event');
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [dateStr, setDateStr] = useState(() => getInitialDateTimeStrings().date);
  const [timeStr, setTimeStr] = useState(() => getInitialDateTimeStrings().time);
  const [saving, setSaving] = useState(false);

  const applyQuickPreset = (preset: '15m' | '1h' | 'tonight' | 'tomorrow') => {
    const next = getPresetDateTimeStrings(preset);
    setDateStr(next.date);
    setTimeStr(next.time);
  };

  const handleSave = async () => {
    if (saving) return;
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      Alert.alert(
        'Reminder title needed',
        reminderType === 'book'
          ? 'Enter the book title or chapter.'
          : 'Enter the event or booking title.'
      );
      return;
    }

    const parsed = new Date(`${dateStr.trim()}T${timeStr.trim()}:00`);
    if (Number.isNaN(parsed.getTime())) {
      Alert.alert(
        'Invalid date/time',
        'Use YYYY-MM-DD for date and HH:mm (24h) for time.'
      );
      return;
    }

    setSaving(true);
    try {
      const created = await createChatReminder({
        channelCid,
        reminderType,
        title: trimmedTitle,
        notes: notes.trim() || undefined,
        remindAt: parsed.toISOString(),
      });
      await onCreated(created);
      setTitle('');
      setNotes('');
      onClose();
    } catch (err) {
      Alert.alert(
        'Could not save reminder',
        err instanceof Error && err.message ? err.message : 'Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleDone = async (item: ChatReminder) => {
    try {
      const updated = await toggleReminderCompleted(item.id, !item.completed);
      onUpdated(updated);
    } catch {
      // ignore toggle error
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteChatReminder(id);
      onDeleted(id);
    } catch {
      // ignore delete error
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView
        style={[styles.safe, { backgroundColor: colors.background }]}
        edges={['top', 'bottom']}
      >
        <View style={styles.header}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            Book & Event Reminder
          </Text>
          <Pressable
            onPress={onClose}
            style={[styles.closeBtn, { backgroundColor: colors.surfaceStrong }]}
          >
            <X size={18} color={colors.text} />
          </Pressable>
        </View>

        <KeyboardAvoidingView behavior="padding" style={styles.safe}>
        <ScrollView
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* TYPE TOGGLE */}
          <View
            style={[
              styles.segment,
              { backgroundColor: colors.surface, borderColor: colors.line },
            ]}
          >
            <Pressable
              onPress={() => setReminderType('event')}
              style={[
                styles.segBtn,
                reminderType === 'event' && { backgroundColor: colors.accent },
              ]}
            >
              <CalendarClock
                size={16}
                color={reminderType === 'event' ? colors.onAccent : colors.muted}
              />
              <Text
                style={[
                  styles.segText,
                  {
                    color:
                      reminderType === 'event' ? colors.onAccent : colors.muted,
                  },
                ]}
              >
                Event / Booking
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setReminderType('book')}
              style={[
                styles.segBtn,
                reminderType === 'book' && { backgroundColor: colors.accent },
              ]}
            >
              <BookOpen
                size={16}
                color={reminderType === 'book' ? colors.onAccent : colors.muted}
              />
              <Text
                style={[
                  styles.segText,
                  {
                    color:
                      reminderType === 'book' ? colors.onAccent : colors.muted,
                  },
                ]}
              >
                Book / Reading
              </Text>
            </Pressable>
          </View>

          <GlassSurface style={styles.formCard} borderRadius={22}>
            <Text style={[styles.fieldLabel, { color: colors.text }]}>
              {reminderType === 'book' ? 'Book / Chapter' : 'Event / Booking Title'}
            </Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder={
                reminderType === 'book'
                  ? 'e.g. Read Atomic Habits - Ch. 4'
                  : 'e.g. Design Review Meeting'
              }
              placeholderTextColor={colors.muted}
              style={[
                styles.input,
                {
                  color: colors.text,
                  backgroundColor: colors.background,
                  borderColor: colors.line,
                },
              ]}
            />

            <Text style={[styles.fieldLabel, { color: colors.text }]}>
              Quick selection
            </Text>
            <View style={styles.presetRow}>
              {[
                { key: '15m' as const, label: 'In 15m' },
                { key: '1h' as const, label: 'In 1h' },
                { key: 'tonight' as const, label: 'Tonight 8 PM' },
                { key: 'tomorrow' as const, label: 'Tomorrow 9 AM' },
              ].map((p) => (
                <Pressable
                  key={p.key}
                  onPress={() => applyQuickPreset(p.key)}
                  style={[
                    styles.presetChip,
                    { backgroundColor: colors.accentSoft },
                  ]}
                >
                  <Text style={[styles.presetText, { color: colors.accentText }]}>
                    {p.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.dateTimeRow}>
              <View style={styles.halfCol}>
                <Text style={[styles.fieldLabel, { color: colors.text }]}>
                  Date (YYYY-MM-DD)
                </Text>
                <TextInput
                  value={dateStr}
                  onChangeText={setDateStr}
                  placeholder="2026-12-10"
                  placeholderTextColor={colors.muted}
                  style={[
                    styles.input,
                    {
                      color: colors.text,
                      backgroundColor: colors.background,
                      borderColor: colors.line,
                    },
                  ]}
                />
              </View>

              <View style={styles.halfCol}>
                <Text style={[styles.fieldLabel, { color: colors.text }]}>
                  Time (HH:mm)
                </Text>
                <TextInput
                  value={timeStr}
                  onChangeText={setTimeStr}
                  placeholder="18:30"
                  placeholderTextColor={colors.muted}
                  style={[
                    styles.input,
                    {
                      color: colors.text,
                      backgroundColor: colors.background,
                      borderColor: colors.line,
                    },
                  ]}
                />
              </View>
            </View>

            <Text style={[styles.fieldLabel, { color: colors.text }]}>
              Notes (optional)
            </Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder={
                reminderType === 'book'
                  ? 'Page number, reading goal, notes...'
                  : 'Meeting link, location, details...'
              }
              placeholderTextColor={colors.muted}
              multiline
              style={[
                styles.input,
                styles.notesInput,
                {
                  color: colors.text,
                  backgroundColor: colors.background,
                  borderColor: colors.line,
                },
              ]}
            />

            <Pressable
              disabled={saving}
              onPress={() => {
                void handleSave();
              }}
              style={[
                styles.saveBtn,
                { backgroundColor: colors.accent },
                saving && { opacity: 0.65 },
              ]}
            >
              {saving ? (
                <ActivityIndicator size="small" color={colors.onAccent} />
              ) : (
                <Text style={[styles.saveBtnText, { color: colors.onAccent }]}>
                  Save & Share Reminder in Chat
                </Text>
              )}
            </Pressable>
          </GlassSurface>

          {/* EXISTING REMINDERS IN THIS CHAT */}
          {reminders.length > 0 ? (
            <View style={styles.existingSection}>
              <Text style={[styles.sectionTitle, { color: colors.muted }]}>
                SAVED REMINDERS ({reminders.length})
              </Text>

              <GlassSurface borderRadius={20}>
                {reminders.map((item, idx) => (
                  <View
                    key={item.id}
                    style={[
                      styles.remRow,
                      idx > 0 && {
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderTopColor: colors.line,
                      },
                    ]}
                  >
                    <Pressable
                      onPress={() => {
                        void handleToggleDone(item);
                      }}
                      style={[
                        styles.checkCircle,
                        {
                          borderColor: item.completed
                            ? colors.online
                            : colors.muted,
                          backgroundColor: item.completed
                            ? colors.online
                            : 'transparent',
                        },
                      ]}
                    >
                      {item.completed ? (
                        <Check size={13} color="#FFFFFF" strokeWidth={3} />
                      ) : null}
                    </Pressable>

                    <View style={styles.remBody}>
                      <Text
                        style={[
                          styles.remTitle,
                          { color: colors.text },
                          item.completed && styles.remDoneText,
                        ]}
                        numberOfLines={1}
                      >
                        {item.title}
                      </Text>
                      <View style={styles.remMetaRow}>
                        <Clock size={12} color={colors.muted} />
                        <Text style={[styles.remWhen, { color: colors.muted }]}>
                          {item.reminderType === 'book' ? 'Book' : 'Event'} ·{' '}
                          {formatReminderWhen(item.remindAt)}
                        </Text>
                      </View>
                    </View>

                    <Pressable
                      onPress={() => {
                        void handleDelete(item.id);
                      }}
                      hitSlop={8}
                    >
                      <Trash2 size={16} color={colors.danger} />
                    </Pressable>
                  </View>
                ))}
              </GlassSurface>
            </View>
          ) : null}
        </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  headerTitle: { fontSize: 21, fontFamily: tf.display },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { paddingHorizontal: 18, paddingBottom: 32, gap: 14 },
  segment: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 4,
    gap: 4,
  },
  segBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 10,
    borderRadius: 999,
  },
  segText: { fontSize: 13.5, fontFamily: tf.bold },
  formCard: { padding: 16, gap: 10 },
  fieldLabel: { fontSize: 13, fontFamily: tf.bold },
  input: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14.5,
    fontFamily: tf.regular,
  },
  notesInput: { minHeight: 70, textAlignVertical: 'top' },
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  presetChip: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  presetText: { fontSize: 12.5, fontFamily: tf.bold },
  dateTimeRow: { flexDirection: 'row', gap: 10 },
  halfCol: { flex: 1, gap: 6 },
  saveBtn: {
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
  },
  saveBtnText: { fontSize: 15, fontFamily: tf.bold },
  existingSection: { gap: 8, marginTop: 4 },
  sectionTitle: {
    fontSize: 12,
    fontFamily: tf.bold,
    letterSpacing: 0.7,
    marginLeft: 4,
  },
  remRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  remBody: { flex: 1, minWidth: 0 },
  remTitle: { fontSize: 15, fontFamily: tf.semibold },
  remDoneText: { textDecorationLine: 'line-through', opacity: 0.55 },
  remMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  remWhen: { fontSize: 12.5, fontFamily: tf.regular },
});
