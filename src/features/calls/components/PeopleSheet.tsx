import { UserPlus } from 'lucide-react-native';
import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';

import { CallAvatar, callColors } from './CallParts';
import { fonts as tf } from '@/theme/tokens';

export interface GroupCallParticipantItem {
  id: string;
  name: string;
  photoUri?: string | null;
  muted?: boolean;
  cameraOff?: boolean;
  status?: 'joined' | 'ringing';
  isYou?: boolean;
}

export function formatParticipantCallStatus(p: GroupCallParticipantItem): string {
  if (p.status === 'ringing') return 'Ringing…';
  return `${p.muted ? 'Muted' : 'Mic on'} · ${p.cameraOff ? 'Camera off' : 'Camera on'}`;
}

export interface PeopleSheetProps {
  visible: boolean;
  participants: GroupCallParticipantItem[];
  maxParticipants?: number;
  onClose: () => void;
  onAddPeople?: () => void;
}

/**
 * Dark bottom sheet listing participants in a group call (`call.zip` PeopleSheet).
 */
export function PeopleSheet({
  visible,
  participants,
  maxParticipants = 8,
  onClose,
  onAddPeople,
}: PeopleSheetProps) {
  const { height } = useWindowDimensions();
  const full = participants.length >= maxParticipants;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Close"
        />
        <View style={[styles.sheet, { maxHeight: height * 0.8 }]}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title}>People ({participants.length})</Text>
            <TouchableOpacity style={styles.closePill} onPress={onClose}>
              <Text style={styles.closeText}>Close</Text>
            </TouchableOpacity>
          </View>

          <ScrollView bounces={false}>
            {participants.map((p, idx) => (
              <View
                key={`${p.id}-${idx}`}
                style={[styles.row, idx > 0 && styles.rowBorder]}
              >
                <CallAvatar
                  name={p.isYou ? 'You' : p.name}
                  photoUri={p.photoUri}
                  size={44}
                />
                <View style={styles.infoWrap}>
                  <Text style={styles.name} numberOfLines={1}>
                    {p.isYou ? 'You' : p.name}
                  </Text>
                  <Text style={styles.status}>
                    {formatParticipantCallStatus(p)}
                  </Text>
                </View>
              </View>
            ))}
          </ScrollView>

          {onAddPeople ? (
            <TouchableOpacity
              style={[styles.addButton, full && { opacity: 0.4 }]}
              disabled={full}
              onPress={onAddPeople}
              accessibilityRole="button"
            >
              <UserPlus size={18} color="#FFFFFF" />
              <Text style={styles.addText}>Add people from this group</Text>
            </TouchableOpacity>
          ) : null}

          <Text style={styles.caption}>
            {full
              ? `Call is full (${maxParticipants} of ${maxParticipants})`
              : `Up to ${maxParticipants} per call`}
          </Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  sheet: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    backgroundColor: callColors.sheet,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginBottom: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  title: {
    fontSize: 24,
    fontFamily: tf.display,
    color: '#FFFFFF',
  },
  closePill: {
    backgroundColor: 'rgba(169,155,255,0.18)',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 999,
  },
  closeText: {
    color: callColors.accent,
    fontFamily: tf.bold,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  rowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.1)',
  },
  infoWrap: {
    marginLeft: 12,
    flex: 1,
  },
  name: {
    fontSize: 17,
    fontFamily: tf.bold,
    color: '#FFFFFF',
  },
  status: {
    fontSize: 14,
    color: callColors.textMuted,
    marginTop: 2,
    fontFamily: tf.regular,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    borderRadius: 999,
    paddingVertical: 14,
    marginTop: 12,
  },
  addText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: tf.semibold,
  },
  caption: {
    textAlign: 'center',
    color: callColors.textMuted,
    fontSize: 14,
    marginTop: 12,
    fontFamily: tf.regular,
  },
});
