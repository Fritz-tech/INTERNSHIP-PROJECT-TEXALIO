import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, type TextInput, View } from 'react-native';

import { authClient } from '@/services/auth-client';
import { useTheme } from '@/theme/useTheme';

import {
  AuthButton,
  AuthField,
  AuthFooterLine,
  AuthLink,
  AuthScreen,
  AuthTitle,
  isEmail,
} from './AuthUI';
import { getAuthErrorCode, getAuthErrorMessage } from '../utils/auth-errors';
import { fonts as tf } from '@/theme/tokens';

export interface LoginScreenProps {
  initialEmail?: string;
  onBack: () => void;
  onForgotPassword: () => void;
  onRegister: () => void;
  onSuccess: () => void;
}

interface FormErrors {
  email?: string;
  password?: string;
}

export function LoginScreen({
  initialEmail = '',
  onBack,
  onForgotPassword,
  onRegister,
  onSuccess,
}: LoginScreenProps) {
  const { colors } = useTheme();
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submittingRef = useRef(false);
  const mountedRef = useRef(true);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const clearError = (key: keyof FormErrors) => {
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
    if (formError) {
      setFormError('');
    }
  };

  const handleEmailLogin = async () => {
    if (submittingRef.current) return;

    const trimmedEmail = email.trim();
    const next: FormErrors = {};

    if (!isEmail(trimmedEmail)) {
      next.email = 'Enter a valid email';
    }

    if (!password) {
      next.password = 'Enter your password';
    }

    setErrors(next);
    setFormError('');

    if (Object.keys(next).length > 0) return;

    submittingRef.current = true;
    setSubmitting(true);

    try {
      const { data, error } = await authClient.signIn.email({
        email: trimmedEmail,
        password,
      });

      if (!mountedRef.current) return;

      if (error) {
        const code = getAuthErrorCode(error);
        const message = getAuthErrorMessage(
          error,
          'Invalid email or password. Please try again.'
        );

        if (code === 'INVALID_EMAIL') {
          setErrors((prev) => ({ ...prev, email: message }));
        } else {
          setFormError(message);
        }
        return;
      }

      if (!data?.user || !data?.token) {
        setFormError('Login failed. Please try again.');
        return;
      }

      onSuccess();
    } catch (err) {
      if (mountedRef.current) {
        setFormError(
          getAuthErrorMessage(err, 'Something went wrong. Please try again.')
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
    <AuthScreen onBack={submitting ? undefined : onBack}>
      <AuthTitle sub="Sign in to access your chats, calls, and contacts.">
        Log in to Textlio
      </AuthTitle>

      <AuthField
        label="Email"
        placeholder="you@example.com"
        value={email}
        onChangeText={(value) => {
          setEmail(value);
          clearError('email');
        }}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        autoCorrect={false}
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        editable={!submitting}
        error={errors.email}
      />

      <AuthField
        inputRef={passwordRef}
        label="Password"
        placeholder="Password"
        value={password}
        onChangeText={(value) => {
          setPassword(value);
          clearError('password');
        }}
        secure
        autoCorrect={false}
        autoComplete="password"
        textContentType="password"
        returnKeyType="done"
        onSubmitEditing={handleEmailLogin}
        editable={!submitting}
        error={errors.password}
      />

      <View style={s.forgotRow}>
        <AuthLink onPress={onForgotPassword} disabled={submitting}>
          Forgot password?
        </AuthLink>
      </View>

      {formError ? (
        <Text style={[s.formError, { color: colors.danger }]}>
          {formError}
        </Text>
      ) : null}

      <AuthButton
        title={submitting ? 'Logging in…' : 'Login'}
        onPress={handleEmailLogin}
        loading={submitting}
      />

      <AuthFooterLine
        text="Don't have an account?"
        link="Register"
        onPress={onRegister}
        disabled={submitting}
      />
    </AuthScreen>
  );
}

const s = StyleSheet.create({
  forgotRow: {
    alignItems: 'flex-end',
    marginBottom: 20,
  },
  formError: {
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 12,
    lineHeight: 18,
    fontFamily: tf.regular,
  },
});
