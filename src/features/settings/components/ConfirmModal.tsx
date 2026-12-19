import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useTheme } from '@/theme/useTheme';

import { SettingsButton, SettingsField } from './SettingsUI';
import { fonts as tf } from '@/theme/tokens';

export interface ConfirmModalProps {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  requireText?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

function ConfirmModalBody({
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  requireText,
  loading = false,
  onConfirm,
  onCancel,
}: Omit<ConfirmModalProps, 'visible'>) {
  const { colors } = useTheme();
  const [typed, setTyped] = useState('');
  const blocked = Boolean(requireText && typed !== requireText);

  return (
    <View style={[st.card, { backgroundColor: colors.surface }]}>
      <Text style={[st.title, { color: colors.text }]}>{title}</Text>
      {message ? (
        <Text style={[st.message, { color: colors.muted }]}>{message}</Text>
      ) : null}

      {requireText ? (
        <SettingsField
          label={`Type ${requireText} to confirm`}
          value={typed}
          onChangeText={setTyped}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder={requireText}
          editable={!loading}
        />
      ) : null}

      <View style={st.actions}>
        <SettingsButton
          variant="outline"
          title={cancelLabel}
          onPress={onCancel}
          disabled={loading}
          style={st.action}
        />
        <SettingsButton
          variant={destructive ? 'destructive' : 'primary'}
          title={confirmLabel}
          onPress={onConfirm}
          disabled={blocked}
          loading={loading}
          style={st.action}
        />
      </View>
    </View>
  );
}

export function ConfirmModal({
  visible,
  onCancel,
  loading,
  ...rest
}: ConfirmModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={loading ? undefined : onCancel}
      statusBarTranslucent
    >
      <View style={st.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={loading ? undefined : onCancel}
          accessibilityRole="button"
          accessibilityLabel="Close dialog"
        />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={st.center}
        >
          {visible ? (
            <ConfirmModalBody
              onCancel={onCancel}
              loading={loading}
              {...rest}
            />
          ) : null}
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(17, 24, 39, 0.45)',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    borderRadius: 28,
    padding: 20,
  },
  title: {
    fontSize: 20,
    fontFamily: tf.display,
    textAlign: 'center',
  },
  message: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 20,
    fontFamily: tf.regular,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  action: {
    flex: 1,
  },
});
