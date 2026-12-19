import { Image } from 'expo-image';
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
  TouchableOpacity,
  View,
  type ViewStyle,
} from 'react-native';
import { type Edge, SafeAreaView } from 'react-native-safe-area-context';

import { ElegantBackdrop } from '@/components/GlassUI';
import { ScalePressable } from '@/components/ScalePressable';
import { fonts as themeFonts, fonts as tf } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export interface SettingsScreenContainerProps {
  children: ReactNode;
  onBack?: () => void;
  edges?: Edge[];
}

export function SettingsScreenContainer({
  children,
  onBack,
  edges = ['top', 'bottom'],
}: SettingsScreenContainerProps) {
  const { colors, isDark } = useTheme();

  return (
    <SafeAreaView
      style={[s.safe, { backgroundColor: colors.background }]}
      edges={edges}
    >
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <ElegantBackdrop />
      <KeyboardAvoidingView
        style={s.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={s.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={s.outer}>
            {onBack ? (
              <ScalePressable
                onPress={onBack}
                scaleTo={0.94}
                style={[
                  s.back,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.line,
                  },
                ]}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Back"
              >
                <ChevronLeft size={22} color={colors.text} strokeWidth={2.2} />
              </ScalePressable>
            ) : null}
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function SettingsTitle({
  children,
  sub,
}: {
  children: ReactNode;
  sub?: string;
}) {
  const { colors } = useTheme();

  return (
    <View style={s.titleWrap}>
      <Text style={[s.title, { color: colors.text }]}>{children}</Text>
      {sub ? <Text style={[s.sub, { color: colors.muted }]}>{sub}</Text> : null}
    </View>
  );
}

export interface SettingsFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string;
  secure?: boolean;
  counter?: string;
  style?: StyleProp<ViewStyle>;
  inputRef?: Ref<ComponentRef<typeof TextInput>>;
}

export function SettingsField({
  label,
  error,
  secure,
  counter,
  style,
  inputRef,
  editable,
  multiline,
  ...props
}: SettingsFieldProps) {
  const { colors } = useTheme();
  const [hidden, setHidden] = useState(Boolean(secure));

  return (
    <View style={[s.fieldWrap, style]}>
      <View style={s.labelRow}>
        <Text style={[s.label, { color: colors.text }]}>{label}</Text>
        {counter ? (
          <Text style={[s.counter, { color: colors.muted }]}>{counter}</Text>
        ) : null}
      </View>

      <View
        style={[
          s.inputWrap,
          multiline && s.inputWrapMultiline,
          {
            backgroundColor: colors.surface,
            borderColor: error ? colors.danger : colors.line,
          },
        ]}
      >
        <TextInput
          ref={inputRef}
          style={[
            s.input,
            multiline && s.inputMultiline,
            { color: colors.text },
          ]}
          placeholderTextColor={colors.muted}
          secureTextEntry={hidden}
          autoCapitalize="none"
          editable={editable}
          multiline={multiline}
          {...props}
        />

        {secure ? (
          <TouchableOpacity
            onPress={() => setHidden((prev) => !prev)}
            disabled={editable === false}
            activeOpacity={0.7}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={hidden ? `Show ${label}` : `Hide ${label}`}
          >
            <Text style={[s.toggle, { color: colors.accentText }]}>
              {hidden ? 'Show' : 'Hide'}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {error ? (
        <Text style={[s.error, { color: colors.danger }]}>{error}</Text>
      ) : null}
    </View>
  );
}

export interface SettingsButtonProps {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'destructive';
  disabled?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function SettingsButton({
  title,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  icon,
  style,
}: SettingsButtonProps) {
  const { colors } = useTheme();
  const outline = variant === 'outline';
  const secondary = variant === 'secondary';
  const destructive = variant === 'destructive';
  const light = outline || secondary;
  const inactive = Boolean(disabled || loading);

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={inactive}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: inactive, busy: Boolean(loading) }}
      style={[
        s.button,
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
        disabled && !loading && s.buttonDisabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={light ? colors.accentText : colors.onAccent}
        />
      ) : (
        <View style={s.buttonContent}>
          {icon ? <View style={s.buttonIcon}>{icon}</View> : null}
          <Text
            style={[
              s.buttonText,
              { color: light ? colors.text : colors.onAccent },
            ]}
          >
            {title}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

export function SettingsLink({
  children,
  onPress,
  disabled,
  style,
}: {
  children: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<TextStyle>;
}) {
  const { colors } = useTheme();

  return (
    <Text
      onPress={disabled ? undefined : onPress}
      accessibilityRole="link"
      style={[s.link, { color: colors.accentText }, style]}
    >
      {children}
    </Text>
  );
}

export function SettingsAvatar({
  letter,
  size = 40,
  bg,
  color,
  uri,
}: {
  letter: string;
  size?: number;
  bg?: string;
  color?: string;
  uri?: string | null;
}) {
  const { colors } = useTheme();

  if (uri) {
    return (
      <Image
        source={{ uri }}
        contentFit="cover"
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bg ?? colors.accentSoft,
        }}
      />
    );
  }

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: bg ?? colors.accentSoft,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        style={{
          color: color ?? colors.accentText,
          fontFamily: tf.bold,
          fontSize: Math.round(size * 0.4),
        }}
      >
        {letter}
      </Text>
    </View>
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
    padding: 16,
    paddingBottom: 28,
    flexGrow: 1,
  },
  outer: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  titleWrap: {
    marginBottom: 20,
  },
  title: {
    fontFamily: themeFonts.display,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.5,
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
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  inputWrapMultiline: {
    alignItems: 'flex-start',
  },
  input: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 16,
    fontFamily: tf.regular,
  },
  inputMultiline: {
    minHeight: 88,
  },
  toggle: {
    fontFamily: tf.semibold,
    marginLeft: 8,
  },
  error: {
    fontSize: 12,
    marginTop: 4,
    fontFamily: tf.regular,
  },
  button: {
    borderRadius: 999,
    minHeight: 54,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonIcon: {
    marginRight: 8,
  },
  buttonText: {
    fontSize: 16,
    fontFamily: tf.bold,
  },
  link: {
    fontFamily: tf.semibold,
    fontSize: 14,
  },
});
