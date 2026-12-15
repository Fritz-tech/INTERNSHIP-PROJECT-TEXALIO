import { AlertCircle, CheckCheck, Clock } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '../../../theme/useTheme';

export type MessageDeliveryStatus = 'Sending…' | 'Failed' | 'Sent' | 'Read' | string;

export interface ReadReceiptTicksProps {
  status?: MessageDeliveryStatus;
  /**
   * True when rendered inside a dark/purple accent outgoing bubble (`colors.accent`),
   * false when rendered on standard card/background surfaces.
   */
  onAccentSurface?: boolean;
  size?: number;
}

/**
 * Renders Telegram/WhatsApp-style delivery & read-receipt ticks:
 * - Blue double-ticks (`Read`) when the recipient has seen the message.
 * - Uncolored/muted double-ticks (`Sent`) when sent but not yet seen.
 * - Clock while sending; alert icon if sending failed.
 */
export function ReadReceiptTicks({
  status,
  onAccentSurface = false,
  size = 14,
}: ReadReceiptTicksProps) {
  const { colors, isDark } = useTheme();

  if (!status) {
    return null;
  }

  if (status === 'Sending…') {
    return (
      <View style={styles.wrap} accessibilityLabel="Sending message">
        <Clock
          size={size - 2}
          color={onAccentSurface ? 'rgba(255,255,255,0.72)' : colors.muted}
          strokeWidth={2.2}
        />
      </View>
    );
  }

  if (status === 'Failed') {
    return (
      <View style={styles.wrap} accessibilityLabel="Message failed">
        <AlertCircle
          size={size - 1}
          color={onAccentSurface ? '#FECACA' : colors.danger}
          strokeWidth={2.2}
        />
      </View>
    );
  }

  const isRead = status === 'Read';
  const tickColor = isRead
    ? onAccentSurface
      ? '#67E8F9'
      : isDark
        ? '#38BDF8'
        : '#0284C7'
    : onAccentSurface
      ? 'rgba(255,255,255,0.68)'
      : colors.muted;

  return (
    <View
      style={styles.wrap}
      accessibilityLabel={isRead ? 'Read (seen by recipient)' : 'Sent (unseen)'}
    >
      <CheckCheck size={size} color={tickColor} strokeWidth={2.35} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    justifyContent: 'center',
    alignItems: 'center',
  },
});
