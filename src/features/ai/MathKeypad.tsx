import { Delete } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme/useTheme';
import { fonts as tf } from '@/theme/tokens';

/** A key inserts `insert`; the caret lands `back` characters before its end. */
interface MathKey {
  label: string;
  insert: string;
  back?: number;
  a11y?: string;
}

const TABS: { key: string; label: string; keys: MathKey[] }[] = [
  {
    key: 'basic',
    label: '123',
    keys: [
      { label: '7', insert: '7' }, { label: '8', insert: '8' }, { label: '9', insert: '9' },
      { label: '÷', insert: ' ÷ ', a11y: 'divided by' },
      { label: '4', insert: '4' }, { label: '5', insert: '5' }, { label: '6', insert: '6' },
      { label: '×', insert: ' × ', a11y: 'times' },
      { label: '1', insert: '1' }, { label: '2', insert: '2' }, { label: '3', insert: '3' },
      { label: '−', insert: ' − ', a11y: 'minus' },
      { label: '0', insert: '0' }, { label: '.', insert: '.', a11y: 'point' },
      { label: '=', insert: ' = ', a11y: 'equals' }, { label: '+', insert: ' + ', a11y: 'plus' },
      { label: 'x', insert: 'x' }, { label: '( )', insert: '()', back: 1, a11y: 'brackets' },
      { label: 'x²', insert: '²', a11y: 'squared' }, { label: 'xⁿ', insert: '^()', back: 1, a11y: 'power' },
      { label: '√', insert: '√()', back: 1, a11y: 'square root' },
      { label: 'a⁄b', insert: '()/()', back: 4, a11y: 'fraction' },
      { label: 'π', insert: 'π', a11y: 'pi' }, { label: 'y', insert: 'y' },
    ],
  },
  {
    key: 'algebra',
    label: 'Algebra',
    keys: [
      { label: '<', insert: ' < ' },
      { label: '>', insert: ' > ' },
      { label: '≤', insert: ' ≤ ', a11y: 'less than or equal' },
      { label: '≥', insert: ' ≥ ', a11y: 'greater than or equal' },
      { label: '≠', insert: ' ≠ ', a11y: 'not equal' },
      { label: 'x³', insert: '³', a11y: 'cubed' },
      { label: '∛', insert: '∛()', back: 1, a11y: 'cube root' },
      { label: 'log', insert: 'log()', back: 1 },
      { label: 'ln', insert: 'ln()', back: 1 },
      { label: 'eˣ', insert: 'e^()', back: 1, a11y: 'e to the power' },
      { label: 'f(x)', insert: 'f(x) = ' },
      { label: 'x₁', insert: '₁', a11y: 'subscript one' },
      { label: '{ }', insert: '{ , }', back: 2, a11y: 'system of equations' },
      { label: ',', insert: ', ' },
      { label: '%', insert: '%' },
      { label: '±', insert: '±', a11y: 'plus or minus' },
      { label: '|x|', insert: '||', back: 1, a11y: 'absolute value' },
      { label: 'z', insert: 'z' },
      { label: 'i', insert: 'i', a11y: 'imaginary i' },
    ],
  },
  {
    key: 'trig',
    label: 'Trig',
    keys: [
      { label: 'sin', insert: 'sin()', back: 1 },
      { label: 'cos', insert: 'cos()', back: 1 },
      { label: 'tan', insert: 'tan()', back: 1 },
      { label: 'θ', insert: 'θ', a11y: 'theta' },
      { label: 'sin⁻¹', insert: 'sin⁻¹()', back: 1, a11y: 'inverse sine' },
      { label: 'cos⁻¹', insert: 'cos⁻¹()', back: 1, a11y: 'inverse cosine' },
      { label: 'tan⁻¹', insert: 'tan⁻¹()', back: 1, a11y: 'inverse tangent' },
      { label: '°', insert: '°', a11y: 'degrees' },
      { label: '∠', insert: '∠', a11y: 'angle' },
      { label: '△', insert: '△', a11y: 'triangle' },
      { label: 'α', insert: 'α', a11y: 'alpha' },
      { label: 'β', insert: 'β', a11y: 'beta' },
    ],
  },
  {
    key: 'calc',
    label: 'Calculus',
    keys: [
      { label: 'd/dx', insert: 'd/dx ()', back: 1, a11y: 'derivative' },
      { label: '∫', insert: '∫ () dx', back: 4, a11y: 'integral' },
      { label: '∫ₐᵇ', insert: '∫ from a to b of () dx', back: 4, a11y: 'definite integral' },
      { label: 'lim', insert: 'lim x→0 ()', back: 1, a11y: 'limit' },
      { label: 'Σ', insert: 'Σ ', a11y: 'sum' },
      { label: '∞', insert: '∞', a11y: 'infinity' },
      { label: '→', insert: '→', a11y: 'approaches' },
      { label: 'Δ', insert: 'Δ', a11y: 'delta' },
      { label: "f′(x)", insert: "f′(x)", a11y: 'f prime of x' },
      { label: '∂', insert: '∂', a11y: 'partial' },
      { label: 'e', insert: 'e' },
      { label: 'dx', insert: ' dx' },
    ],
  },
];

export const MATH_ACTIONS: { label: string; prefix: string }[] = [
  { label: 'Solve for x', prefix: 'Solve for x: ' },
  { label: 'Simplify', prefix: 'Simplify: ' },
  { label: 'Factor', prefix: 'Factor: ' },
  { label: 'Derivative', prefix: 'Find the derivative of ' },
  { label: 'Integrate', prefix: 'Integrate ' },
  { label: 'Graph it', prefix: 'Graph and explain ' },
  { label: 'Check my work', prefix: 'Check my working and point out any mistake: ' },
];

export function MathKeypad({
  onInsert,
  onBackspace,
  onAction,
}: {
  onInsert: (text: string, caretBack: number) => void;
  onBackspace: () => void;
  onAction: (prefix: string) => void;
}) {
  const { colors, fonts, isDark } = useTheme();
  const [tab, setTab] = useState(TABS[0].key);
  const active = TABS.find((t) => t.key === tab) ?? TABS[0];
  const keyBg = isDark ? 'rgba(255,255,255,0.07)' : '#FFFFFF';

  return (
    <View style={styles.wrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.actions}
        keyboardShouldPersistTaps="always"
      >
        {MATH_ACTIONS.map((a) => (
          <Pressable
            key={a.label}
            onPress={() => onAction(a.prefix)}
            style={({ pressed }) => [
              styles.action,
              { borderColor: colors.line, backgroundColor: pressed ? colors.accentSoft : 'transparent' },
            ]}
            accessibilityRole="button"
          >
            <Text style={[styles.actionText, { color: colors.text, fontFamily: fonts.medium }]}>{a.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={styles.tabs}>
        {TABS.map((t) => {
          const on = t.key === tab;
          return (
            <Pressable
              key={t.key}
              onPress={() => setTab(t.key)}
              style={[styles.tab, on && { backgroundColor: colors.text }]}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: on ? colors.background : colors.muted, fontFamily: fonts.semibold },
                ]}
              >
                {t.label}
              </Text>
            </Pressable>
          );
        })}
        <Pressable
          onPress={onBackspace}
          style={[styles.backspace, { backgroundColor: keyBg, borderColor: colors.line }]}
          accessibilityRole="button"
          accessibilityLabel="Delete"
        >
          <Delete size={18} color={colors.text} strokeWidth={2} />
        </Pressable>
      </View>

      <View style={styles.grid}>
        {active.keys.map((k) => (
          <Pressable
            key={k.label}
            onPress={() => onInsert(k.insert, k.back ?? 0)}
            style={({ pressed }) => [
              styles.key,
              {
                backgroundColor: pressed ? colors.accentSoft : keyBg,
                borderColor: colors.line,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={k.a11y ?? k.label}
          >
            <Text
              maxFontSizeMultiplier={1.2}
              style={[styles.keyText, { color: colors.text, fontFamily: fonts.semibold }]}
            >
              {k.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10, paddingTop: 4, paddingBottom: 6 },
  actions: { gap: 8, paddingHorizontal: 2 },
  action: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 17,
    borderWidth: 1,
    justifyContent: 'center',
  },
  actionText: { fontSize: 13, fontFamily: tf.regular },
  tabs: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tab: { height: 30, paddingHorizontal: 12, borderRadius: 15, justifyContent: 'center' },
  tabText: { fontSize: 13, fontFamily: tf.regular },
  backspace: {
    marginLeft: 'auto',
    width: 44,
    height: 32,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  key: {
    flexBasis: '23%',
    flexGrow: 1,
    height: 42,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyText: { fontSize: 17, fontFamily: tf.regular },
});
