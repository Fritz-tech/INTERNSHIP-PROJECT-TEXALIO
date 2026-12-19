import { BookOpen, CalendarClock, Clock } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme/useTheme';

import { type ChatReminder, formatReminderWhen } from '../remindersService';
import { ReadReceiptTicks } from './ReadReceiptTicks';
import { fonts as tf } from '@/theme/tokens';

export function ReminderBubbleCard({
  reminder,
  isOutgoing,
  time,
  status,
  senderName,
}: {
  reminder: Pick<ChatReminder, 'reminderType' | 'title' | 'notes' | 'remindAt'>;
  isOutgoing: boolean;
  time: string;
  status?: string;
  senderName?: string;
}) {
  const { colors, radius } = useTheme();
  const Icon = reminder.reminderType === 'book' ? BookOpen : CalendarClock;
  const fg = isOutgoing ? colors.onAccent : colors.text;
  const subFg = isOutgoing ? 'rgba(255,255,255,0.8)' : colors.muted;
  const badgeBg = isOutgoing
    ? 'rgba(255,255,255,0.18)'
    : colors.accentSoft;
  const iconColor = isOutgoing ? '#FFFFFF' : colors.accentText;

  return (
    <View
      style={[
        styles.card,
        {
          alignSelf: isOutgoing ? 'flex-end' : 'flex-start',
          backgroundColor: isOutgoing ? colors.accent : colors.bubbleIn,
          borderRadius: radius.bubble,
          borderBottomRightRadius: isOutgoing ? 5 : radius.bubble,
          borderBottomLeftRadius: isOutgoing ? radius.bubble : 5,
        },
      ]}
    >
      {senderName ? (
        <Text style={[styles.sender, { color: subFg }]}>{senderName}</Text>
      ) : null}

      <View style={styles.topRow}>
        <View style={[styles.iconTile, { backgroundColor: badgeBg }]}>
          <Icon size={18} color={iconColor} />
        </View>
        <View style={styles.textWrap}>
          <Text style={[styles.kindLabel, { color: subFg }]}>
            {reminder.reminderType === 'book'
              ? 'BOOK REMINDER'
              : 'EVENT REMINDER'}
          </Text>
          <Text style={[styles.title, { color: fg }]} numberOfLines={2}>
            {reminder.title}
          </Text>
        </View>
      </View>

      {reminder.notes ? (
        <Text style={[styles.notes, { color: subFg }]}>{reminder.notes}</Text>
      ) : null}

      <View style={styles.bottomRow}>
        <View style={styles.whenWrap}>
          <Clock size={12.5} color={subFg} />
          <Text style={[styles.whenText, { color: subFg }]}>
            {formatReminderWhen(reminder.remindAt)}
          </Text>
        </View>

        <View style={styles.metaRow}>
          {time ? <Text style={[styles.time, { color: subFg }]}>{time}</Text> : null}
          {isOutgoing && status ? (
            <ReadReceiptTicks status={status} onAccentSurface={isOutgoing} />
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    maxWidth: '84%',
    minWidth: 230,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 8,
  },
  sender: { fontSize: 12, fontFamily: tf.bold },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconTile: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: { flex: 1, minWidth: 0 },
  kindLabel: { fontSize: 12, fontFamily: tf.bold, letterSpacing: 0.6 },
  title: { fontSize: 15.5, fontFamily: tf.bold, marginTop: 1 },
  notes: { fontSize: 13.5, lineHeight: 19, fontFamily: tf.regular },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 2,
  },
  whenWrap: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  whenText: { fontSize: 12, fontFamily: tf.semibold },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  time: { fontSize: 12, fontFamily: tf.regular },
});
