import { type Href, Link } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ScreenLink = {
  label: string;
  description?: string;
  href: Href;
};

type ScreenPlaceholderProps = {
  title: string;
  subtitle: string;
  routePath: string;
  params?: Record<string, string | string[] | undefined>;
  links?: ScreenLink[];
};

/**
 * Reusable themed screen scaffold for placeholder routes with navigation links.
 */
export function ScreenPlaceholder({
  title,
  subtitle,
  routePath,
  params,
  links = [],
}: ScreenPlaceholderProps) {
  const theme = useTheme();
  const paramEntries = Object.entries(params ?? {}).filter(
    ([, value]) => value !== undefined && value !== ''
  );

  return (
    <ScrollView
      style={[styles.scrollView, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.content}>
      <ThemedView style={styles.header}>
        <ThemedText type="subtitle">{title}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {subtitle}
        </ThemedText>
        <ThemedView type="backgroundElement" style={styles.routeBadge}>
          <ThemedText type="code">{routePath}</ThemedText>
        </ThemedView>
      </ThemedView>

      {paramEntries.length > 0 && (
        <ThemedView type="backgroundElement" style={styles.card}>
          <ThemedText type="smallBold">Route Params</ThemedText>
          {paramEntries.map(([key, value]) => (
            <ThemedText key={key} type="code" themeColor="textSecondary">
              {key}: {Array.isArray(value) ? value.join(', ') : value}
            </ThemedText>
          ))}
        </ThemedView>
      )}

      {links.length > 0 && (
        <View style={styles.section}>
          <ThemedText type="smallBold" themeColor="textSecondary" style={styles.sectionTitle}>
            Routes
          </ThemedText>
          <View style={styles.list}>
            {links.map((item) => (
              <Link key={item.label} href={item.href} asChild>
                <Pressable style={({ pressed }) => [pressed && styles.pressed]}>
                  <ThemedView type="backgroundElement" style={styles.row}>
                    <View style={styles.rowText}>
                      <ThemedText type="default">{item.label}</ThemedText>
                      {item.description ? (
                        <ThemedText type="small" themeColor="textSecondary">
                          {item.description}
                        </ThemedText>
                      ) : null}
                    </View>
                    <SymbolView
                      name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                      size={18}
                      tintColor={theme.textSecondary}
                    />
                  </ThemedView>
                </Pressable>
              </Link>
            ))}
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
  },
  content: {
    padding: Spacing.three,
    gap: Spacing.three,
  },
  header: {
    gap: Spacing.two,
    paddingTop: Spacing.two,
  },
  routeBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.one,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.two,
    gap: Spacing.one,
  },
  section: {
    gap: Spacing.two,
  },
  sectionTitle: {
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  list: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.three,
    borderRadius: Spacing.two,
    gap: Spacing.two,
  },
  rowText: {
    flex: 1,
    gap: Spacing.half,
  },
  pressed: {
    opacity: 0.7,
  },
});
