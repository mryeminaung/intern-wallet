import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ArrowLeft, Check, Palette } from 'lucide-react-native';
import { Screen } from '@/components/shared/Screen';
import { SqliteSettingsRepository } from '@/database/repositories/settings.repository';
import { settingKeys } from '@/lib/constants';
import { useSettingsStore } from '@/stores/settings.store';
import { colors } from '@/theme/colors';
import { palettes, themeNames, type ThemeName } from '@/theme/palettes';
import { createThemedStyles, useThemeName } from '@/theme/styles';
import { radii, spacing } from '@/theme/spacing';
import { fontFamily } from '@/theme/typography';

const descriptions: Record<ThemeName, string> = {
  green: 'The original calm wallet look',
  purple: 'Rich violet accents and soft lavender',
  blue: 'Clear blue accents and a cool background',
  pink: 'Deep rose accents and a gentle blush',
};

export default function AppearanceScreen(): React.JSX.Element {
  const router = useRouter();
  const database = useSQLiteContext();
  const selected = useThemeName();
  const [saving, setSaving] = useState(false);

  const choose = async (next: ThemeName): Promise<void> => {
    if (saving || next === selected) return;
    setSaving(true);
    useSettingsStore.getState().setTheme(next);
    try {
      await new SqliteSettingsRepository(database).set(settingKeys.appearanceTheme, next);
    } catch {
      useSettingsStore.getState().setTheme(selected);
      Alert.alert('Could not save theme', 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return <Screen><ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
    <View style={styles.header}>
      <Pressable accessibilityLabel="Go back" accessibilityRole="button" onPress={() => router.back()} style={styles.back}><ArrowLeft color={colors.text} size={22} /></Pressable>
      <Text style={styles.title}>Appearance</Text>
    </View>
    <View style={styles.introIcon}><Palette color={colors.forest} size={28} /></View>
    <Text style={styles.heading}>Choose your colors</Text>
    <Text style={styles.description}>Pick a light theme for your wallet. Green remains the default.</Text>
    <View style={styles.options}>{themeNames.map((name) => {
      const palette = palettes[name];
      const active = selected === name;
      return <Pressable accessibilityLabel={`${name} theme`} accessibilityRole="radio" accessibilityState={{ checked: active, disabled: saving }} disabled={saving} key={name} onPress={() => { void choose(name); }} style={[styles.option, active && { borderColor: palette.forest, borderWidth: 2 }]}>
        <View style={styles.swatches}>
          <View style={[styles.swatch, { backgroundColor: palette.forest }]} />
          <View style={[styles.swatch, styles.overlap, { backgroundColor: palette.forestSoft }]} />
          <View style={[styles.swatch, styles.overlap, { backgroundColor: palette.background, borderColor: palette.cardBorder, borderWidth: 1 }]} />
        </View>
        <View style={styles.optionCopy}><Text style={styles.optionTitle}>{name.charAt(0).toUpperCase() + name.slice(1)}</Text><Text style={styles.optionDescription}>{descriptions[name]}</Text></View>
        {active ? <View style={[styles.check, { backgroundColor: palette.forest }]}><Check color={colors.white} size={15} strokeWidth={3} /></View> : null}
      </Pressable>;
    })}</View>
  </ScrollView></Screen>;
}

const styles = createThemedStyles(() => ({
  content: { paddingHorizontal: spacing.screenHorizontal, paddingTop: spacing.screenTop, paddingBottom: spacing.xxl },
  header: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  back: { alignItems: 'center', backgroundColor: colors.surface, borderRadius: 99, height: 44, justifyContent: 'center', width: 44 },
  title: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 28 },
  introIcon: { alignItems: 'center', backgroundColor: colors.forestSoft, borderRadius: 18, height: 60, justifyContent: 'center', marginTop: 28, width: 60 },
  heading: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 22, marginTop: 16 },
  description: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21, marginTop: 6 },
  options: { gap: 12, marginTop: 26 },
  option: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg, borderWidth: 1, flexDirection: 'row', minHeight: 86, padding: 16 },
  swatches: { flexDirection: 'row', width: 75 },
  swatch: { borderRadius: 99, height: 30, width: 30 },
  overlap: { marginLeft: -9 },
  optionCopy: { flex: 1, minWidth: 0 },
  optionTitle: { color: colors.text, fontFamily: fontFamily.semiBold, fontSize: 16 },
  optionDescription: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 17, marginTop: 3 },
  check: { alignItems: 'center', borderRadius: 99, height: 28, justifyContent: 'center', marginLeft: 8, width: 28 },
}));
