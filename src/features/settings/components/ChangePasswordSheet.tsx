import { useRef, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { useTheme } from '@/theme/useTheme';

import { SettingsButton, SettingsField } from './SettingsUI';
import { Sheet } from './Sheet';
import { fonts as tf } from '@/theme/tokens';

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface ChangePasswordSheetProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (payload: ChangePasswordPayload) => Promise<void>;
}

interface FormErrors {
  current?: string;
  next?: string;
  confirm?: string;
}

function ChangePasswordForm({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (payload: ChangePasswordPayload) => Promise<void>;
}) {
  const { colors } = useTheme();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);
  const lockRef = useRef(false);

  const submit = async () => {
    if (lockRef.current) return;

    const validation: FormErrors = {};
    if (!current) validation.current = 'Enter your current password';
    if (next.length < 8) validation.next = 'Use at least 8 characters';
    else if (next === current) validation.next = 'Choose a different password';
    if (confirm !== next) validation.confirm = 'Passwords do not match';

    setErrors(validation);
    setFormError('');
    if (Object.keys(validation).length > 0) return;

    lockRef.current = true;
    setLoading(true);
    try {
      await onSubmit({ currentPassword: current, newPassword: next });
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not update your password. Try again.'
      );
    } finally {
      lockRef.current = false;
      setLoading(false);
    }
  };

  return (
    <>
      <SettingsField
        label="Current password"
        value={current}
        onChangeText={(value) => {
          setCurrent(value);
          if (errors.current) setErrors((prev) => ({ ...prev, current: undefined }));
          if (formError) setFormError('');
        }}
        secure
        autoCorrect={false}
        editable={!loading}
        error={errors.current}
      />
      <SettingsField
        label="New password"
        value={next}
        onChangeText={(value) => {
          setNext(value);
          if (errors.next) setErrors((prev) => ({ ...prev, next: undefined }));
          if (formError) setFormError('');
        }}
        secure
        autoCorrect={false}
        placeholder="At least 8 characters"
        editable={!loading}
        error={errors.next}
      />
      <SettingsField
        label="Confirm new password"
        value={confirm}
        onChangeText={(value) => {
          setConfirm(value);
          if (errors.confirm) setErrors((prev) => ({ ...prev, confirm: undefined }));
          if (formError) setFormError('');
        }}
        secure
        autoCorrect={false}
        editable={!loading}
        error={errors.confirm}
      />
      {formError ? (
        <Text style={[st.formError, { color: colors.danger }]}>
          {formError}
        </Text>
      ) : null}
      <SettingsButton title="Update password" onPress={submit} loading={loading} />
    </>
  );
}

export function ChangePasswordSheet({
  visible,
  onClose,
  onSubmit,
}: ChangePasswordSheetProps) {
  return (
    <Sheet visible={visible} title="Change password" onClose={onClose}>
      {visible ? (
        <ChangePasswordForm onClose={onClose} onSubmit={onSubmit} />
      ) : null}
    </Sheet>
  );
}

const st = StyleSheet.create({
  formError: {
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 12,
    fontFamily: tf.regular,
  },
});
