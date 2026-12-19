import { Mail } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { authClient } from '@/services/auth-client';
import { useTheme } from '@/theme/useTheme';

import {
  AuthButton,
  AuthField,
  AuthFooterLine,
  AuthScreen,
  AuthTitle,
  isEmail,
} from './AuthUI';
import { getAuthErrorCode, getAuthErrorMessage } from '../utils/auth-errors';
import { resolveAuthRedirectUrl } from '../utils/auth-redirect';
import { fonts as tf } from '@/theme/tokens';

export interface ForgotPasswordScreenProps {
  onBack: () => void;
  onBackToLogin: () => void;
}

function MailBadge() {
  const { colors } = useTheme();

  return (
    <View style={[s.badge, { backgroundColor: colors.accentSoft }]}>
      <Mail size={28} color={colors.accentText} strokeWidth={2} />
    </View>
  );
}

export function ForgotPasswordScreen({
  onBack,
  onBackToLogin,
}: ForgotPasswordScreenProps) {
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [formError, setFormError] = useState('');
  const [sentEmail, setSentEmail] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submittingRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const submit = async () => {
    if (submittingRef.current) return;

    const trimmedEmail = email.trim();
    if (!isEmail(trimmedEmail)) {
      setEmailError('Enter a valid email');
      return;
    }

    setEmailError(undefined);
    setFormError('');
    submittingRef.current = true;
    setSubmitting(true);

    try {
      const { data, error } = await authClient.requestPasswordReset({
        email: trimmedEmail,
        redirectTo: resolveAuthRedirectUrl('/reset-password'),
      });

      if (!mountedRef.current) return;

      if (error) {
        const code = getAuthErrorCode(error);
        if (code === 'RESET_PASSWORD_DISABLED') {
          setFormError(
            'Password reset email delivery is not configured on the server yet. Add RESEND_API_KEY and EMAIL_FROM to the backend .env.'
          );
          return;
        }

        const message = getAuthErrorMessage(
          error,
          'Could not send reset link. Please try again.'
        );
        if (code === 'INVALID_EMAIL') {
          setEmailError(message);
        } else {
          setFormError(message);
        }
        return;
      }

      if (!data?.status) {
        setFormError(
          'Could not send reset link. Please check your configuration and try again.'
        );
        return;
      }

      setSentEmail(trimmedEmail);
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

  if (sentEmail) {
    return (
      <AuthScreen center onBack={onBackToLogin}>
        <MailBadge />
        <AuthTitle
          sub={`We sent a password reset link to ${sentEmail}. Open the link in your email to choose a new password.`}
        >
          Check your email
        </AuthTitle>

        <AuthButton title="Back to login" onPress={onBackToLogin} />

        <AuthFooterLine
          text="Want to use another email?"
          link="Try again"
          onPress={() => {
            setSentEmail(null);
            setFormError('');
          }}
        />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen onBack={submitting ? undefined : onBack}>
      <AuthTitle sub="Enter the email for your account and we'll send you a reset link.">
        Forgot password?
      </AuthTitle>

      <AuthField
        label="Email"
        placeholder="you@example.com"
        value={email}
        onChangeText={(value) => {
          setEmail(value);
          if (emailError) setEmailError(undefined);
          if (formError) setFormError('');
        }}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        autoCorrect={false}
        returnKeyType="done"
        onSubmitEditing={submit}
        editable={!submitting}
        error={emailError}
      />

      {formError ? (
        <Text style={[s.formError, { color: colors.danger }]}>
          {formError}
        </Text>
      ) : null}

      <AuthButton
        title={submitting ? 'Sending…' : 'Send reset link'}
        onPress={submit}
        loading={submitting}
      />

      <AuthFooterLine
        text="Remembered your password?"
        link="Log in"
        onPress={onBackToLogin}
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
