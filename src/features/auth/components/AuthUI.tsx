import { ChevronLeft } from 'lucide-react-native';
import { type ComponentRef, type ReactNode, type Ref, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  type StyleProp,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ElegantBackdrop } from '@/components/GlassUI';
import { ScalePressable } from '@/components/ScalePressable';
import { fonts as themeFonts, fonts as tf } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export const isEmail = (value: string): boolean =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

export interface AuthScreenProps {
  children: ReactNode;
  onBack?: () => void;
  center?: boolean;
}

export function AuthScreen({ children, onBack, center }: AuthScreenProps) {
  const { colors, isDark, TOUCH } = useTheme();

  return (
    <SafeAreaView
      style={[s.safe, { backgroundColor: colors.background }]}
      edges={['top', 'bottom']}
    >
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <ElegantBackdrop />

      <KeyboardAvoidingView
        style={s.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[s.scroll, center && s.scrollCenter]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={s.inner}>
            {onBack ? (
              <ScalePressable
                onPress={onBack}
                style={[s.back, { minHeight: TOUCH, minWidth: TOUCH }]}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Back"
              >
                <ChevronLeft
                  size={20}
                  color={colors.accentText}
                  strokeWidth={2.2}
                />
                <Text
                  maxFontSizeMultiplier={1.35}
                  style={[s.backText, { color: colors.accentText }]}
                >
                  Back
                </Text>
              </ScalePressable>
            ) : null}

            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export interface AuthTitleProps {
  children: ReactNode;
  sub?: string;
}

export function AuthTitle({ children, sub }: AuthTitleProps) {
  const { colors, fonts } = useTheme();

  return (
    <View style={s.titleWrap}>
      <Text
        style={[s.title, { color: colors.text, fontFamily: fonts.bold }]}
      >
        {children}
      </Text>
      {sub ? (
        <Text style={[s.sub, { color: colors.muted, fontFamily: fonts.regular }]}>
          {sub}
        </Text>
      ) : null}
    </View>
  );
}

export interface AuthFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string;
  secure?: boolean;
  counter?: string;
  style?: StyleProp<ViewStyle>;
  inputRef?: Ref<ComponentRef<typeof TextInput>>;
}

export function AuthField({
  label,
  error,
  secure,
  counter,
  style,
  inputRef,
  editable,
  ...props
}: AuthFieldProps) {
  const { colors, glass, isGlassTheme, fonts, TOUCH } = useTheme();
  const [hidden, setHidden] = useState(Boolean(secure));

  return (
    <View style={[s.fieldWrap, style]}>
      <View style={s.labelRow}>
        <Text
          style={[s.label, { color: colors.text, fontFamily: fonts.semibold }]}
        >
          {label}
        </Text>
        {counter ? (
          <Text style={[s.counter, { color: colors.muted }]}>{counter}</Text>
        ) : null}
      </View>

      <View
        style={[
          s.inputWrap,
          {
            backgroundColor: isGlassTheme ? glass.cardBg : colors.surface,
            borderColor: error
              ? colors.danger
              : isGlassTheme
                ? glass.border
                : colors.line,
          },
        ]}
      >
        <TextInput
          ref={inputRef}
          style={[s.input, { color: colors.text, fontFamily: fonts.regular }]}
          placeholderTextColor={colors.muted}
          secureTextEntry={hidden}
          autoCapitalize="none"
          editable={editable}
          {...props}
        />

        {secure ? (
          <ScalePressable
            onPress={() => setHidden((prev) => !prev)}
            disabled={editable === false}
            hitSlop={8}
            style={{ minHeight: TOUCH, justifyContent: 'center', paddingHorizontal: 4 }}
            accessibilityRole="button"
            accessibilityLabel={hidden ? `Show ${label}` : `Hide ${label}`}
          >
            <Text
              maxFontSizeMultiplier={1.3}
              style={[s.toggle, { color: colors.accentText }]}
            >
              {hidden ? 'Show' : 'Hide'}
            </Text>
          </ScalePressable>
        ) : null}
      </View>

      {error ? (
        <Text style={[s.error, { color: colors.danger }]}>{error}</Text>
      ) : null}
    </View>
  );
}

export interface AuthButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'outline' | 'secondary' | 'destructive';
  icon?: ReactNode;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function AuthButton({
  title,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  loading,
  style,
}: AuthButtonProps) {
  const { colors, fonts, radius, elevation, glass } = useTheme();
  const outline = variant === 'outline';
  const secondary = variant === 'secondary';
  const destructive = variant === 'destructive';
  const isDisabled = Boolean(disabled || loading);

  return (
    <ScalePressable
      onPress={onPress}
      disabled={isDisabled}
      scaleTo={0.97}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: isDisabled, busy: Boolean(loading) }}
      style={[
        s.button,
        { borderRadius: radius.button },
        !outline && !secondary ? elevation.card : undefined,
        !outline && !secondary ? { shadowColor: glass.shadowColor } : undefined,
        outline
          ? {
              backgroundColor: 'transparent',
              borderWidth: 1,
              borderColor: colors.line,
            }
          : secondary
            ? {
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.line,
              }
            : destructive
              ? { backgroundColor: colors.danger }
              : { backgroundColor: colors.accent },
        isDisabled && s.buttonDisabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={outline || secondary ? colors.text : colors.onAccent}
          style={s.buttonSpinner}
        />
      ) : icon ? (
        <View style={s.buttonIcon}>{icon}</View>
      ) : null}
      <Text
        maxFontSizeMultiplier={1.35}
        style={[
          s.buttonText,
          {
            color: outline || secondary ? colors.text : colors.onAccent,
            fontFamily: fonts.bold,
          },
        ]}
      >
        {title}
      </Text>
    </ScalePressable>
  );
}

export interface AuthLinkProps {
  children: ReactNode;
  onPress: () => void;
  disabled?: boolean;
  style?: StyleProp<TextStyle>;
}

export function AuthLink({
  children,
  onPress,
  disabled,
  style,
}: AuthLinkProps) {
  const { colors, fonts } = useTheme();

  return (
    <Text
      onPress={disabled ? undefined : onPress}
      accessibilityRole="link"
      style={[s.link, { color: colors.accentText, fontFamily: fonts.semibold }, style]}
    >
      {children}
    </Text>
  );
}

export interface AuthFooterLineProps {
  text: string;
  link: string;
  onPress: () => void;
  disabled?: boolean;
}

export function AuthFooterLine({
  text,
  link,
  onPress,
  disabled,
}: AuthFooterLineProps) {
  const { colors, fonts } = useTheme();

  return (
    <Text style={[s.footer, { color: colors.muted, fontFamily: fonts.regular }]}>
      {text}{' '}
      <AuthLink onPress={onPress} disabled={disabled}>
        {link}
      </AuthLink>
    </Text>
  );
}

const s = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safe: {
    flex: 1,
  },
  scroll: {
    padding: 24,
    paddingBottom: 48,
    flexGrow: 1,
  },
  scrollCenter: {
    justifyContent: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginBottom: 16,
    alignSelf: 'flex-start',
  },
  backText: {
    fontSize: 16,
    fontFamily: tf.semibold,
  },
  titleWrap: {
    marginBottom: 24,
  },
  title: {
    fontFamily: themeFonts.display,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.6,
    includeFontPadding: false,
  },
  sub: {
    fontSize: 15,
    marginTop: 6,
    lineHeight: 22,
    fontFamily: tf.regular,
  },
  fieldWrap: {
    marginBottom: 16,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  label: {
    fontSize: 14,
    fontFamily: tf.semibold,
  },
  counter: {
    fontSize: 12,
    fontFamily: tf.regular,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 18,
    minHeight: 54,
    paddingHorizontal: 16,
  },
  input: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 15.5,
    includeFontPadding: false,
    fontFamily: tf.regular,
  },
  toggle: {
    fontFamily: tf.semibold,
    marginLeft: 8,
  },
  error: {
    fontSize: 12.5,
    marginTop: 5,
    fontFamily: tf.regular,
  },
  button: {
    minHeight: 56,
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  buttonSpinner: {
    marginRight: 8,
  },
  buttonIcon: {
    marginRight: 10,
  },
  buttonText: {
    fontSize: 16,
    fontFamily: tf.bold,
  },
  link: {
    fontFamily: tf.semibold,
  },
  footer: {
    textAlign: 'center',
    marginTop: 20,
    fontSize: 14,
    fontFamily: tf.regular,
  },
});
