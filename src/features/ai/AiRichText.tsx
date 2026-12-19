import { CheckCircle2 } from 'lucide-react-native';
import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme/useTheme';
import { fonts as tf } from '@/theme/tokens';

/* ------------------------------------------------------------------ */
/* Math normalisation: LaTeX-ish model output -> readable Unicode       */
/* ------------------------------------------------------------------ */

const SUPERSCRIPT: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', n: 'ⁿ', i: 'ⁱ', x: 'ˣ', y: 'ʸ',
};
const SUBSCRIPT: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
  '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎', n: 'ₙ', i: 'ᵢ', x: 'ₓ',
};

const LATEX_SYMBOLS: [RegExp, string][] = [
  [/\\times/g, '×'], [/\\cdot/g, '·'], [/\\div/g, '÷'], [/\\pm/g, '±'], [/\\mp/g, '∓'],
  [/\\leq?(?![a-z])/g, '≤'], [/\\geq?(?![a-z])/g, '≥'], [/\\neq?(?![a-z])/g, '≠'], [/\\approx/g, '≈'],
  [/\\infty/g, '∞'], [/\\pi/g, 'π'], [/\\theta/g, 'θ'], [/\\alpha/g, 'α'], [/\\beta/g, 'β'],
  [/\\gamma/g, 'γ'], [/\\delta/g, 'δ'], [/\\Delta/g, 'Δ'], [/\\lambda/g, 'λ'], [/\\mu/g, 'μ'],
  [/\\sigma/g, 'σ'], [/\\Sigma/g, 'Σ'], [/\\phi/g, 'φ'], [/\\omega/g, 'ω'], [/\\int/g, '∫'],
  [/\\sum/g, 'Σ'], [/\\prod/g, '∏'], [/\\partial/g, '∂'], [/\\to/g, '→'], [/\\rightarrow/g, '→'],
  [/\\Rightarrow/g, '⇒'], [/\\implies/g, '⇒'], [/\\iff/g, '⇔'], [/\\in(?![a-z])/g, '∈'],
  [/\\degree/g, '°'], [/\\circ/g, '°'], [/\\angle/g, '∠'], [/\\therefore/g, '∴'],
  [/\\sin/g, 'sin'], [/\\cos/g, 'cos'], [/\\tan/g, 'tan'], [/\\log/g, 'log'], [/\\ln/g, 'ln'],
  [/\\lim/g, 'lim'], [/\\quad/g, '  '], [/\\qquad/g, '    '], [/\\,|\\;|\\!/g, ' '],
  [/\\left|\\right/g, ''], [/\\text\{([^}]*)\}/g, '$1'], [/\\mathrm\{([^}]*)\}/g, '$1'],
  [/\\boxed\{([^}]*)\}/g, '$1'],
];

function toScript(raw: string, map: Record<string, string>, marker: string): string {
  const chars = [...raw];
  if (chars.every((c) => map[c])) return chars.map((c) => map[c]).join('');
  return `${marker}(${raw})`;
}

/** Turns common LaTeX the model may emit into plain, readable math. */
export function normalizeMath(input: string): string {
  let s = input;
  // Strip math delimiters.
  s = s.replace(/\$\$([\s\S]*?)\$\$/g, '$1').replace(/\\\[([\s\S]*?)\\\]/g, '$1');
  s = s.replace(/\\\(([\s\S]*?)\\\)/g, '$1').replace(/(^|[^\\])\$([^$\n]+)\$/g, '$1$2');
  // Fractions and roots (repeat for simple nesting).
  for (let i = 0; i < 3; i += 1) {
    s = s.replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, (_m, a: string, b: string) => {
      const wrap = (v: string) => (/^[\w.]+$/.test(v) ? v : `(${v})`);
      return `${wrap(a)}⁄${wrap(b)}`;
    });
    s = s.replace(/\\sqrt\[(\d)\]\{([^{}]*)\}/g, (_m, n: string, v: string) =>
      `${SUPERSCRIPT[n] ?? n}√(${v})`
    );
    s = s.replace(/\\sqrt\{([^{}]*)\}/g, (_m, v: string) => (/^[\w.]+$/.test(v) ? `√${v}` : `√(${v})`));
  }
  for (const [re, rep] of LATEX_SYMBOLS) s = s.replace(re, rep);
  // Powers and indices.
  s = s.replace(/\^\{([^{}]+)\}/g, (_m, v: string) => toScript(v, SUPERSCRIPT, '^'));
  s = s.replace(/\^([0-9n])/g, (_m, v: string) => SUPERSCRIPT[v] ?? `^${v}`);
  s = s.replace(/_\{([^{}]+)\}/g, (_m, v: string) => toScript(v, SUBSCRIPT, '_'));
  s = s.replace(/([A-Za-z])_([0-9])/g, (_m, a: string, v: string) => `${a}${SUBSCRIPT[v]}`);
  // Leftover braces from LaTeX groups.
  s = s.replace(/\\\{/g, '{').replace(/\\\}/g, '}');
  return s;
}

/* ------------------------------------------------------------------ */
/* Inline markdown: **bold**, *italic*, `code`                           */
/* ------------------------------------------------------------------ */

const MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

function InlineText({ text, color, codeBg }: { text: string; color: string; codeBg: string }) {
  const { fonts } = useTheme();
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g).filter(Boolean);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <Text key={i} style={{ fontFamily: fonts.bold, color }}>
              {part.slice(2, -2)}
            </Text>
          );
        }
        if (part.startsWith('`') && part.endsWith('`')) {
          return (
            <Text key={i} style={{ fontFamily: MONO, backgroundColor: codeBg, color }}>
              {` ${part.slice(1, -1)} `}
            </Text>
          );
        }
        if (part.length > 2 && part.startsWith('*') && part.endsWith('*')) {
          return (
            <Text key={i} style={{ fontStyle: 'italic', color }}>
              {part.slice(1, -1)}
            </Text>
          );
        }
        return <React.Fragment key={i}>{part}</React.Fragment>;
      })}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Blocks                                                               */
/* ------------------------------------------------------------------ */

type Block =
  | { kind: 'h'; level: number; text: string }
  | { kind: 'p'; text: string }
  | { kind: 'li'; ordered: boolean; marker: string; text: string }
  | { kind: 'code'; text: string }
  | { kind: 'math'; text: string }
  | { kind: 'hr' };

const DISPLAY_MATH_RE = /^\s*(\$\$|\\\[)/;

function parseBlocks(raw: string): Block[] {
  const blocks: Block[] = [];
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  let para: string[] = [];
  const flush = () => {
    if (para.length) {
      blocks.push({ kind: 'p', text: para.join(' ') });
      para = [];
    }
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const t = line.trim();

    if (t.startsWith('```')) {
      flush();
      const body: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        body.push(lines[i]);
        i += 1;
      }
      blocks.push({ kind: 'code', text: body.join('\n') });
      continue;
    }
    if (DISPLAY_MATH_RE.test(t)) {
      flush();
      const body: string[] = [t];
      const closer = t.startsWith('$$') ? '$$' : '\\]';
      let closed = t.slice(2).includes(closer);
      while (!closed && i + 1 < lines.length) {
        i += 1;
        const next = lines[i].trim();
        body.push(next);
        closed = next.includes(closer);
      }
      blocks.push({ kind: 'math', text: normalizeMath(body.join(' ')).trim() });
      continue;
    }
    if (!t) {
      flush();
      continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(t)) {
      flush();
      blocks.push({ kind: 'hr' });
      continue;
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(t);
    if (h) {
      flush();
      blocks.push({ kind: 'h', level: h[1].length, text: normalizeMath(h[2]) });
      continue;
    }
    const ul = /^[-*•]\s+(.*)$/.exec(t);
    if (ul) {
      flush();
      blocks.push({ kind: 'li', ordered: false, marker: '•', text: normalizeMath(ul[1]) });
      continue;
    }
    const ol = /^(\d+)[.)]\s+(.*)$/.exec(t);
    if (ol) {
      flush();
      blocks.push({ kind: 'li', ordered: true, marker: `${ol[1]}.`, text: normalizeMath(ol[2]) });
      continue;
    }
    para.push(normalizeMath(t));
  }
  flush();
  return blocks;
}

export function AiMarkdown({ text, color }: { text: string; color?: string }) {
  const { colors, fonts, isDark } = useTheme();
  const ink = color ?? colors.text;
  const codeBg = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(17,17,22,0.06)';
  const blocks = parseBlocks(text);

  return (
    <View style={styles.md}>
      {blocks.map((b, i) => {
        switch (b.kind) {
          case 'h':
            return (
              <Text
                key={i}
                accessibilityRole="header"
                style={[
                  styles.h,
                  { color: ink, fontFamily: fonts.display, fontSize: b.level <= 2 ? 19 : 17 },
                ]}
              >
                <InlineText text={b.text} color={ink} codeBg={codeBg} />
              </Text>
            );
          case 'li':
            return (
              <View key={i} style={styles.li}>
                <Text style={[styles.liMarker, { color: colors.accentText, fontFamily: fonts.semibold }]}>
                  {b.marker}
                </Text>
                <Text selectable style={[styles.p, styles.liText, { color: ink, fontFamily: fonts.regular }]}>
                  <InlineText text={b.text} color={ink} codeBg={codeBg} />
                </Text>
              </View>
            );
          case 'code':
            return (
              <View key={i} style={[styles.code, { backgroundColor: codeBg }]}>
                <Text selectable style={[styles.codeText, { color: ink }]}>
                  {b.text}
                </Text>
              </View>
            );
          case 'math':
            return (
              <View key={i} style={[styles.mathBlock, { backgroundColor: colors.accentSoft }]}>
                <Text selectable style={[styles.mathText, { color: ink, fontFamily: fonts.semibold }]}>
                  {b.text}
                </Text>
              </View>
            );
          case 'hr':
            return <View key={i} style={[styles.hr, { backgroundColor: colors.line }]} />;
          default:
            return (
              <Text key={i} selectable style={[styles.p, { color: ink, fontFamily: fonts.regular }]}>
                <InlineText text={b.text} color={ink} codeBg={codeBg} />
              </Text>
            );
        }
      })}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Math solution layout: steps + final answer                          */
/* ------------------------------------------------------------------ */

export interface MathSolution {
  intro: string;
  steps: { title: string; body: string }[];
  answer: string | null;
  outro: string;
}

const STEP_RE = /^\s*(?:#{1,4}\s*)?\**\s*Step\s*(\d+)\s*\**\s*[:.\-–—)]?\s*\**\s*(.*?)\**\s*$/i;
const ANSWER_RE = /^\s*(?:#{1,4}\s*)?\**\s*(?:Final\s+answer|Answer|Solution|Result)\s*\**\s*[:\-–—]\s*\**\s*(.*?)\**\s*$/i;

/** Splits a tutor reply into steps and a final answer, or null if it has no steps. */
export function parseMathSolution(text: string): MathSolution | null {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const intro: string[] = [];
  const outro: string[] = [];
  const steps: { title: string; body: string[] }[] = [];
  let answer: string | null = null;
  let answerExtra: string[] = [];
  let inAnswer = false;

  for (const line of lines) {
    const step = STEP_RE.exec(line);
    if (step && !inAnswer) {
      steps.push({ title: step[2].replace(/^[:.\-–—]\s*/, ''), body: [] });
      continue;
    }
    const ans = ANSWER_RE.exec(line);
    if (ans) {
      answer = ans[1];
      inAnswer = true;
      continue;
    }
    if (inAnswer) {
      if (line.trim() && answerExtra.length < 3 && !answer) answer = line.trim();
      else if (line.trim()) answerExtra.push(line);
      continue;
    }
    if (steps.length) steps[steps.length - 1].body.push(line);
    else intro.push(line);
  }

  if (steps.length < 2) return null;
  outro.push(...answerExtra);
  return {
    intro: intro.join('\n').trim(),
    steps: steps.map((s) => ({ title: normalizeMath(s.title.trim()), body: s.body.join('\n').trim() })),
    answer: answer ? normalizeMath(answer.trim()) : null,
    outro: outro.join('\n').trim(),
  };
}

export function MathSolutionView({ solution }: { solution: MathSolution }) {
  const { colors, fonts, isDark } = useTheme();
  const cardBg = isDark ? 'rgba(255,255,255,0.05)' : '#FFFFFF';

  return (
    <View style={styles.solution}>
      {solution.intro ? <AiMarkdown text={solution.intro} /> : null}

      <View style={styles.steps}>
        {solution.steps.map((step, i) => (
          <View key={i} style={styles.stepRow}>
            <View style={styles.stepRail}>
              <View style={[styles.stepNum, { backgroundColor: colors.accent }]}>
                <Text style={[styles.stepNumText, { color: colors.onAccent, fontFamily: fonts.bold }]}>
                  {i + 1}
                </Text>
              </View>
              {i < solution.steps.length - 1 ? (
                <View style={[styles.stepLine, { backgroundColor: colors.line }]} />
              ) : null}
            </View>
            <View style={[styles.stepCard, { backgroundColor: cardBg, borderColor: colors.line }]}>
              {step.title ? (
                <Text style={[styles.stepTitle, { color: colors.text, fontFamily: fonts.semibold }]}>
                  {step.title}
                </Text>
              ) : null}
              {step.body ? <AiMarkdown text={step.body} /> : null}
            </View>
          </View>
        ))}
      </View>

      {solution.answer ? (
        <View
          style={[styles.answer, { backgroundColor: isDark ? 'rgba(215,242,90,0.12)' : '#F4FBD6', borderColor: isDark ? 'rgba(215,242,90,0.35)' : '#D7F25A' }]}
          accessible
          accessibilityLabel={`Final answer: ${solution.answer}`}
        >
          <View style={styles.answerHead}>
            <CheckCircle2 size={16} color={isDark ? '#D7F25A' : '#4A5A00'} strokeWidth={2.4} />
            <Text style={[styles.answerLabel, { color: isDark ? '#D7F25A' : '#4A5A00', fontFamily: fonts.bold }]}>
              ANSWER
            </Text>
          </View>
          <Text selectable style={[styles.answerText, { color: colors.text, fontFamily: fonts.display }]}>
            {solution.answer.replace(/\*\*/g, '')}
          </Text>
        </View>
      ) : null}

      {solution.outro ? <AiMarkdown text={solution.outro} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  md: { gap: 10 },
  h: { lineHeight: 25, letterSpacing: -0.3, marginTop: 4 },
  p: { fontSize: 16, lineHeight: 24, fontFamily: tf.regular },
  li: { flexDirection: 'row', gap: 8, paddingRight: 4 },
  liMarker: { fontSize: 16, lineHeight: 24, minWidth: 18, fontFamily: tf.regular },
  liText: { flex: 1 },
  code: { borderRadius: 12, padding: 12 },
  codeText: { fontFamily: MONO, fontSize: 13, lineHeight: 19 },
  mathBlock: { borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14, alignItems: 'center' },
  mathText: { fontSize: 18, lineHeight: 26, textAlign: 'center', fontFamily: tf.regular },
  hr: { height: StyleSheet.hairlineWidth, marginVertical: 4 },
  solution: { gap: 14 },
  steps: { gap: 0 },
  stepRow: { flexDirection: 'row', gap: 12 },
  stepRail: { alignItems: 'center', width: 26 },
  stepNum: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  stepNumText: { fontSize: 13, fontFamily: tf.regular },
  stepLine: { width: 2, flex: 1, marginVertical: 4, borderRadius: 1 },
  stepCard: { flex: 1, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 14, gap: 8, marginBottom: 12 },
  stepTitle: { fontSize: 15, lineHeight: 21, fontFamily: tf.regular },
  answer: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 6 },
  answerHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  answerLabel: { fontSize: 12, letterSpacing: 1.2, fontFamily: tf.regular },
  answerText: { fontSize: 22, lineHeight: 29, letterSpacing: -0.4, fontFamily: tf.regular },
});
