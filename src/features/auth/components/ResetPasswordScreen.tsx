import { AlertTriangle, Check } from 'lucide-react-native';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, type TextInput, View } from 'react-native';

import { authClient } from '@/services/auth-client';
import { useTheme } from '@/theme/useTheme';

import {
  AuthButton,
  AuthField,
  AuthFooterLine,
  AuthScreen,
  AuthTitle,
} from './AuthUI';
import { getAuthErrorCode, getAuthErrorMessage } from '../utils/auth-errors';
import { fonts as tf } from '@/theme/tokens';

export interface ResetPasswordScreenProps {
  token?: string;
  linkError?: string;
  onRequestNewLink: () => void;
  onBackToLogin: () => void;
}

interface FormErrors {
  password?: string;
  confirm?: string;
}

function StatusBadge({ danger }: { danger?: boolean }) {
  const { colors, isDark } = useTheme();

  return (
    <View
      style={[
        s.badge,
        {
          backgroundColor: danger
            ? isDark
              ? '#331A22'
              : '#FEE2E2'
            : colors.accentSoft,
        },
      ]}
    >
      {danger ? (
        <AlertTriangle size={28} color={colors.danger} strokeWidth={2} />
      ) : (
        <Check size={28} color={colors.accentText} strokeWidth={2.4} />
      )}
    </View>
  );
}

export function ResetPasswordScreen({
  token,
  linkError,
  onRequestNewLink,
  onBackToLogin,
}: ResetPasswordScreenProps) {
  const { colors } = useTheme();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);

  const submittingRef = useRef(false);
  const mountedRef = useRef(true);
  const confirmRef = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  if (linkError || !token) {
    return (
      <AuthScreen center onBack={onBackToLogin}>
        <StatusBadge danger />
        <AuthTitle sub="This password reset link is invalid or has expired. Request a new link to continue.">
          Reset link invalid
        </AuthTitle>

        <AuthButton title="Request new link" onPress={onRequestNewLink} />

        <AuthFooterLine
          text="Remembered your password?"
          link="Log in"
          onPress={onBackToLogin}
        />
      </AuthScreen>
    );
  }

  if (completed) {
    return (
      <AuthScreen center>
        <StatusBadge />
        <AuthTitle sub="Your password has been changed. You can now log in with your new password.">
          Password updated
        </AuthTitle>

        <AuthButton title="Log in" onPress={onBackToLogin} />
      </AuthScreen>
    );
  }

  const submit = async () => {
    if (submittingRef.current) return;

    const next: FormErrors = {};
    if (password.length < 8) {
      next.password = 'Use at least 8 characters';
    }
    if (confirm !== password) {
      next.confirm = 'Passwords do not match';
    }

    setErrors(next);
    setFormError('');

    if (Object.keys(next).length > 0) return;

    submittingRef.current = true;
    setSubmitting(true);

    try {
      const { data, error } = await authClient.resetPassword({
        newPassword: password,
        token,
      });

      if (!mountedRef.current) return;

      if (error) {
        const code = getAuthErrorCode(error);
        const message = getAuthErrorMessage(
          error,
          'Could not update your password. Please try again.'
        );

        if (code === 'INVALID_TOKEN') {
          setFormError(
            'This reset link has expired or was already used. Please request a new link.'
          );
        } else if (
          code === 'PASSWORD_TOO_SHORT' ||
          code === 'PASSWORD_TOO_LONG' ||
          code === 'INVALID_PASSWORD'
        ) {
          setErrors((prev) => ({ ...prev, password: message }));
        } else {
          setFormError(message);
        }
        return;
      }

      if (!data?.status) {
        setFormError('Could not update your password. Please try again.');
        return;
      }

      setCompleted(true);
    } catch (err) {
      if (mountedRef.current) {
        setFormError(
          getAuthErrorMessage(
            err,
            'Unable to connect to the server. Please try again.'
          )
        );
      }
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) {
        setSubmitting(false);
      }
    }
  };

  return (
    <AuthScreen onBack={submitting ? undefined : onBackToLogin}>
      <AuthTitle sub="Choose a new password for your Textlio account.">
        Reset password
      </AuthTitle>

      <AuthField
        label="New password"
        placeholder="At least 8 characters"
        value={password}
        onChangeText={(value) => {
          setPassword(value);
          if (errors.password) {
            setErrors((prev) => ({ ...prev, password: undefined }));
          }
          if (formError) setFormError('');
        }}
        secure
        autoCorrect={false}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
        onSubmitEditing={() => confirmRef.current?.focus()}
        editable={!submitting}
        error={errors.password}
      />

      <AuthField
        inputRef={confirmRef}
        label="Confirm password"
        placeholder="Re-enter password"
        value={confirm}
        onChangeText={(value) => {
          setConfirm(value);
          if (errors.confirm) {
            setErrors((prev) => ({ ...prev, confirm: undefined }));
          }
          if (formError) setFormError('');
        }}
        secure
        autoCorrect={false}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="done"
        onSubmitEditing={submit}
        editable={!submitting}
        error={errors.confirm}
      />

      {formError ? (
        <Text style={[s.formError, { color: colors.danger }]}>
          {formError}
        </Text>
      ) : null}

      <AuthButton
        title={submitting ? 'Updating…' : 'Update password'}
        onPress={submit}
        loading={submitting}
      />

      <AuthFooterLine
        text="Need a new reset link?"
        link="Send again"
        onPress={onRequestNewLink}
        disabled={submitting}
      />
    </AuthScreen>
  );
}

const s = StyleSheet.create({
  badge: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  formError: {
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 14,
    lineHeight: 18,
    fontFamily: tf.regular,
  },
});
