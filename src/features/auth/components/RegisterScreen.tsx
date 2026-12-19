import { type ComponentRef, useRef, useState } from 'react';
import { StyleSheet, Text, type TextInput, View } from 'react-native';

import { authClient } from '@/services/auth-client';
import { useTheme } from '@/theme/useTheme';

import { AuthButton, AuthField, AuthFooterLine, AuthScreen, AuthTitle, isEmail } from './AuthUI';
import { getAuthErrorCode, getAuthErrorMessage } from '../utils/auth-errors';
import { fonts as tf } from '@/theme/tokens';

export interface RegisterSuccessPayload {
  name: string;
  email: string;
}

export interface RegisterScreenProps {
  onBack: () => void;
  onLogin: () => void;
  onSuccess: (payload: RegisterSuccessPayload) => void;
}

interface FormState {
  name: string;
  email: string;
  password: string;
  confirm: string;
}

interface FormErrors {
  name?: string;
  email?: string;
  password?: string;
  confirm?: string;
}

export function RegisterScreen({
  onBack,
  onLogin,
  onSuccess,
}: RegisterScreenProps) {
  const { colors } = useTheme();
  const [form, setForm] = useState<FormState>({
    name: '',
    email: '',
    password: '',
    confirm: '',
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submittingRef = useRef(false);
  const emailRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmRef = useRef<ComponentRef<typeof TextInput>>(null);

  const setField = (key: keyof FormState) => (value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
    if (formError) {
      setFormError(null);
    }
  };

  const validate = (): FormErrors => {
    const nextErrors: FormErrors = {};

    if (!form.name.trim()) {
      nextErrors.name = 'Enter your name';
    }
    if (!isEmail(form.email)) {
      nextErrors.email = 'Enter a valid email';
    }
    if (form.password.length < 8) {
      nextErrors.password = 'Use at least 8 characters';
    }
    if (form.confirm !== form.password) {
      nextErrors.confirm = 'Passwords do not match';
    }

    return nextErrors;
  };

  const submit = async () => {
    if (submittingRef.current) {
      return;
    }

    const nextErrors = validate();
    setErrors(nextErrors);
    setFormError(null);

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    const trimmedName = form.name.trim();
    const trimmedEmail = form.email.trim();

    submittingRef.current = true;
    setSubmitting(true);

    try {
      const { data, error } = await authClient.signUp.email({
        name: trimmedName,
        email: trimmedEmail,
        password: form.password,
      });

      if (error) {
        const code = getAuthErrorCode(error);
        const message = getAuthErrorMessage(
          error,
          'Could not create account. Please try again.'
        );

        if (
          code === 'USER_ALREADY_EXISTS' ||
          code === 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL' ||
          code === 'INVALID_EMAIL'
        ) {
          setErrors((prev) => ({ ...prev, email: message }));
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

      if (!data?.user) {
        setFormError('Could not create account. Please try again.');
        return;
      }

      onSuccess({
        name: data.user.name || trimmedName,
        email: data.user.email || trimmedEmail,
      });
    } catch (err) {
      setFormError(
        getAuthErrorMessage(
          err,
          'Unable to connect to the server. Please check your connection and try again.'
        )
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <AuthScreen onBack={submitting ? undefined : onBack}>
      <AuthTitle sub="It takes under a minute.">Create account</AuthTitle>

      <AuthField
        label="Name"
        value={form.name}
        onChangeText={setField('name')}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        returnKeyType="next"
        onSubmitEditing={() => emailRef.current?.focus()}
        editable={!submitting}
        error={errors.name}
      />

      <AuthField
        inputRef={emailRef}
        label="Email"
        value={form.email}
        onChangeText={setField('email')}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        editable={!submitting}
        error={errors.email}
      />

      <AuthField
        inputRef={passwordRef}
        label="Password"
        value={form.password}
        onChangeText={setField('password')}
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
        value={form.confirm}
        onChangeText={setField('confirm')}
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
        <View
          style={[
            s.errorBanner,
            {
              borderColor: colors.danger,
              backgroundColor: colors.surface,
            },
          ]}
        >
          <Text style={[s.errorBannerText, { color: colors.danger }]}>
            {formError}
          </Text>
        </View>
      ) : null}

      <AuthButton
        title={submitting ? 'Creating account…' : 'Create account'}
        onPress={submit}
        loading={submitting}
      />

      <AuthFooterLine
        text="Have an account?"
        link="Log in"
        onPress={onLogin}
        disabled={submitting}
      />
    </AuthScreen>
  );
}

const s = StyleSheet.create({
  errorBanner: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 16,
  },
  errorBannerText: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: tf.regular,
  },
});
