import { ChevronRight } from 'lucide-react-native';
import React, { type ReactNode } from 'react';
import {
  type StyleProp,
  StyleSheet,
  Switch,
  Text,
  View,
  type ViewStyle,
} from 'react-native';

import { ScalePressable } from '@/components/ScalePressable';
import { useTheme } from '@/theme/useTheme';
import { fonts as tf } from '@/theme/tokens';

export type SettingsSymbolName = string;

export function Container({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[st.container, style]}>{children}</View>;
}

export function SectionHeader({ title }: { title: string }) {
  const { colors } = useTheme();

  return (
    <Text style={[st.sectionHeader, { color: colors.muted }]}>{title}</Text>
  );
}

export function SettingsCard({
  children,
  style,
  dividerInset = 16,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  dividerInset?: number;
}) {
  const { colors, glass, isGlassTheme, isGlassmorphism, radius } = useTheme();
  const items = React.Children.toArray(children).filter(Boolean);

  return (
    <View
      style={[
        st.card,
        {
          borderRadius: radius.card,
          backgroundColor: isGlassTheme ? glass.cardBg : colors.surface,
          borderColor: glass.border,
          borderWidth: isGlassmorphism ? 1 : 0,
        },
        style,
      ]}
    >
      {items.map((child, index) => (
        <React.Fragment
          key={React.isValidElement(child) && child.key != null ? child.key : index}
        >
          {index > 0 ? (
            <View
              style={[
                st.divider,
                { backgroundColor: colors.line, marginLeft: dividerInset },
              ]}
            />
          ) : null}
          {child}
        </React.Fragment>
      ))}
    </View>
  );
}

export interface SettingsRowProps {
  icon?: SettingsSymbolName;
  label: string;
  subtitle?: string;
  value?: string;
  onPress?: () => void;
  switchValue?: boolean;
  onSwitchChange?: (value: boolean) => void;
  rightElement?: ReactNode;
  disabled?: boolean;
  destructive?: boolean;
  showChevron?: boolean;
}

export function SettingsRow({
  icon,
  label,
  subtitle,
  value,
  onPress,
  switchValue,
  onSwitchChange,
  rightElement,
  disabled = false,
  destructive = false,
  showChevron = true,
}: SettingsRowProps) {
  const { colors, fonts } = useTheme();
  const isSwitch = typeof switchValue === 'boolean';
  const interactive = !disabled && (isSwitch || Boolean(onPress));

  const rowContent = (
    <>
      <View style={st.body}>
        <Text
          style={[
            st.label,
            {
              color: destructive ? colors.danger : colors.text,
              fontFamily: fonts.medium,
            },
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
        {subtitle ? (
          <Text
            style={[
              st.subtitle,
              { color: colors.muted, fontFamily: fonts.regular },
            ]}
            numberOfLines={3}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>

      {value ? (
        <Text
          maxFontSizeMultiplier={1.3}
          style={[
            st.value,
            { color: colors.muted, fontFamily: fonts.regular },
          ]}
          numberOfLines={1}
        >
          {value}
        </Text>
      ) : null}

      {rightElement ? (
        rightElement
      ) : isSwitch ? (
        <Switch
          value={switchValue}
          onValueChange={disabled ? undefined : onSwitchChange}
          disabled={disabled}
          trackColor={{ false: colors.line, true: colors.accent }}
          ios_backgroundColor={colors.line}
          thumbColor="#FFFFFF"
        />
      ) : interactive && showChevron && !destructive ? (
        <ChevronRight size={17} color={colors.muted} strokeWidth={2} />
      ) : null}
    </>
  );

  if (interactive) {
    return (
      <ScalePressable
        scaleTo={0.985}
        style={[st.row, disabled && st.rowDisabled]}
        onPress={() =>
          isSwitch ? onSwitchChange?.(!switchValue) : onPress?.()
        }
        accessibilityRole={isSwitch ? 'switch' : 'button'}
        accessibilityLabel={label}
        accessibilityState={isSwitch ? { checked: switchValue } : undefined}
      >
        {rowContent}
      </ScalePressable>
    );
  }

  return (
    <View
      style={[st.row, disabled && st.rowDisabled]}
      accessibilityState={
        disabled
          ? { disabled: true, ...(isSwitch ? { checked: switchValue } : {}) }
          : undefined
      }
    >
      {rowContent}
    </View>
  );
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: SettingsSymbolName;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { colors, fonts } = useTheme();

  return (
    <View style={[st.segTrack, { backgroundColor: colors.bubbleIn }]}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <ScalePressable
            key={option.value}
            scaleTo={0.96}
            style={[
              st.segItem,
              active && { backgroundColor: colors.accent },
            ]}
            onPress={() => onChange(option.value)}
            accessibilityRole="button"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: active }}
          >
            <Text
              maxFontSizeMultiplier={1.3}
              style={[
                st.segText,
                {
                  color: active ? colors.onAccent : colors.muted,
                  fontFamily: fonts.semibold,
                },
              ]}
            >
              {option.label}
            </Text>
          </ScalePressable>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  container: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  sectionHeader: {
    fontSize: 12,
    fontFamily: tf.bold,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginTop: 24,
    marginBottom: 8,
    marginLeft: 4,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  divider: {
    height: 1,
    marginLeft: 62,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    minHeight: 56,
  },
  rowDisabled: {
    opacity: 0.6,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  body: {
    flex: 1,
    paddingRight: 8,
  },
  label: {
    fontSize: 16,
    fontFamily: tf.medium,
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
    lineHeight: 18,
    fontFamily: tf.regular,
  },
  value: {
    fontSize: 14,
    maxWidth: '42%',
    marginRight: 6,
    fontFamily: tf.regular,
  },
  segTrack: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
    margin: 12,
  },
  segItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 9,
    gap: 6,
  },
  segText: {
    fontSize: 14,
    fontFamily: tf.semibold,
  },
});
