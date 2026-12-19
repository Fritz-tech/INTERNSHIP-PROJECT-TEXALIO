import { MessageCircle, Phone, Video, X } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  CallAvatar,
  CallButton,
  callColors,
  CallSafeArea,
  CallShell,
  ControlsRow,
} from './CallParts';
import { fonts as tf } from '@/theme/tokens';

export interface IncomingCallScreenProps {
  callerName: string;
  callerPhotoUri?: string | null;
  video: boolean;
  busy?: boolean;
  onDecline: () => void;
  onAccept: () => void;
  onMessage: () => void;
}

export function IncomingCallScreen({
  callerName,
  callerPhotoUri,
  video,
  busy = false,
  onDecline,
  onAccept,
  onMessage,
}: IncomingCallScreenProps) {
  return (
    <CallShell>
      <CallSafeArea>
        <View style={styles.center}>
          <CallAvatar
            name={callerName}
            photoUri={callerPhotoUri}
            size={150}
            pulse
          />
          <Text style={styles.name} numberOfLines={1}>
            {callerName}
          </Text>
          <Text style={styles.sub}>
            {video ? 'Incoming video call' : 'Incoming voice call'}
          </Text>
        </View>

        <ControlsRow>
          <CallButton
            icon={X}
            label="Decline"
            variant="danger"
            size={68}
            disabled={busy}
            onPress={onDecline}
          />
          <CallButton
            icon={MessageCircle}
            label="Message"
            variant="light"
            size={68}
            disabled={busy}
            onPress={onMessage}
          />
          <CallButton
            icon={video ? Video : Phone}
            label="Accept"
            variant="success"
            size={68}
            disabled={busy}
            onPress={onAccept}
          />
        </ControlsRow>
      </CallSafeArea>
    </CallShell>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  name: {
    fontSize: 34,
    fontFamily: tf.display,
    color: '#FFFFFF',
    marginTop: 56,
    textAlign: 'center',
  },
  sub: {
    fontSize: 17,
    color: callColors.textMuted,
    marginTop: 6,
    fontFamily: tf.regular,
  },
});
