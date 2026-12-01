import { createThemedStyles, useThemeName } from '@/theme/styles';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { isRunningInExpoGo } from 'expo';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ArrowLeft } from 'lucide-react-native';
import { Screen } from '@/components/shared/Screen';
import { SqliteSettingsRepository } from '@/database/repositories/settings.repository';
import { type AlertPreferences, loadAlertPreferences } from '@/features/alerts/alert.service';
import { NotificationSetupError, saveAlertPreference } from '@/features/alerts/alert-preference.service';
import { requestBudgetAlertPermission } from '@/features/alerts/notification.gateway';
import { colors } from '@/theme/colors';
import { fontFamily } from '@/theme/typography';
import { radii, spacing } from '@/theme/spacing';

export default function AlertSettingsScreen(): React.JSX.Element {
  useThemeName();
  const router = useRouter();
  const database = useSQLiteContext();
  const [preferences, setPreferences] = useState<AlertPreferences | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notificationWarning, setNotificationWarning] = useState<string | null>(null);
  const load = useCallback(async () => {
    setError(null);
    try { setPreferences(await loadAlertPreferences(new SqliteSettingsRepository(database))); }
    catch { setError('Alert settings could not be loaded.'); }
  }, [database]);
  useEffect(() => { void load(); }, [load]);

  const change = async (key: keyof AlertPreferences, value: boolean): Promise<void> => {
    if (!preferences || busy) return;
    setBusy(true); setError(null); setNotificationWarning(null);
    try {
      const outcome = await saveAlertPreference(
        new SqliteSettingsRepository(database), key, value,
        requestBudgetAlertPermission, Platform.OS === 'android' && isRunningInExpoGo(),
      );
      if (!outcome.saved) {
        setError('Allow notifications in Android settings to receive budget alerts.');
        return;
      }
      setPreferences({ ...preferences, [key]: value });
      if (outcome.notificationSetupError) {
        setNotificationWarning('Saved your choice, but Expo Go could not set up Android notifications. Alerts may not appear until you use an installed build.');
        console.warn('Expo Go budget alert setup failed:', outcome.notificationSetupError);
      }
    } catch (cause) {
      setError(cause instanceof NotificationSetupError ? 'Android notifications could not be enabled. Please check device notification settings.' : 'Alert settings could not be saved.');
      if (cause instanceof NotificationSetupError) console.warn('Budget alert notification setup failed:', cause.cause);
    }
    finally { setBusy(false); }
  };

  return <Screen><ScrollView contentContainerStyle={styles.content}>
    <View style={styles.header}><Pressable accessibilityLabel="Go back" accessibilityRole="button" onPress={() => router.back()} style={styles.back}><ArrowLeft color={colors.text} size={22} /></Pressable><Text style={styles.title}>Budget alerts</Text></View>
    <Text style={styles.subtitle}>Choose which spending limits should notify you after you record an expense. Alerts stay on this device.</Text>
    {!preferences && !error ? <ActivityIndicator color={colors.forest} style={styles.loading} /> : preferences ? <>
      <Text style={styles.section}>LIMITS</Text>
      <View style={styles.card}>
        <Option label="Daily limit" detail="Today’s spending" value={preferences.daily} disabled={busy} onChange={(value) => { void change('daily', value); }} />
        <Option label="Overall monthly budget" detail="Total spending this month" value={preferences.monthly} disabled={busy} onChange={(value) => { void change('monthly', value); }} />
        <Option label="Category budgets" detail="Each category with a monthly limit" value={preferences.category} disabled={busy} onChange={(value) => { void change('category', value); }} />
      </View>
      <Text style={styles.section}>WHEN TO ALERT</Text>
      <View style={styles.card}>
        <Option label="At 80%" detail="A heads-up before reaching a limit" value={preferences.at80} disabled={busy} onChange={(value) => { void change('at80', value); }} />
        <Option label="At 100%" detail="When a limit is reached or passed" value={preferences.at100} disabled={busy} onChange={(value) => { void change('at100', value); }} />
      </View>
      <Text style={styles.help}>Each threshold alerts once per day or budget month. If one entry crosses both, you’ll receive only the 100% alert. Notifications show no amounts on your lock screen.</Text>
      {Platform.OS === 'android' && isRunningInExpoGo() ? <Text style={styles.warning}>Expo Go may not deliver budget alerts on Android. Use an installed build to verify notifications.</Text> : null}
    </> : <Pressable accessibilityRole="button" onPress={() => { void load(); }} style={styles.retry}><Text style={styles.retryText}>Retry loading alerts</Text></Pressable>}
    {notificationWarning ? <Text accessibilityRole="alert" style={styles.warning}>{notificationWarning}</Text> : null}
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
  </ScrollView></Screen>;
}

function Option({ label, detail, value, disabled, onChange }: { label: string; detail: string; value: boolean; disabled: boolean; onChange: (value: boolean) => void }): React.JSX.Element {
  useThemeName();
  return <View style={styles.option}><View style={styles.copy}><Text style={styles.optionTitle}>{label}</Text><Text style={styles.optionDetail}>{detail}</Text></View><Switch accessibilityLabel={label} disabled={disabled} onValueChange={onChange} trackColor={{ false: colors.border, true: colors.forestSoft }} thumbColor={value ? colors.forest : colors.textMuted} value={value} /></View>;
}

const styles = createThemedStyles(() => ({
  content: { paddingHorizontal: spacing.screenHorizontal, paddingTop: spacing.sm, paddingBottom: spacing.xxl },
  header: { alignItems: 'center', flexDirection: 'row' }, back: { alignItems: 'center', justifyContent: 'center', height: 44, width: 44 },
  title: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 23, marginLeft: spacing.sm },
  subtitle: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 20, marginTop: spacing.md },
  section: { color: colors.textMuted, fontFamily: fontFamily.semiBold, fontSize: 11, letterSpacing: 1, marginTop: spacing.xl, marginBottom: spacing.sm },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.md, borderWidth: 1, paddingHorizontal: spacing.md },
  option: { alignItems: 'center', borderBottomColor: colors.border, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', minHeight: 72, gap: spacing.md },
  copy: { flex: 1 }, optionTitle: { color: colors.text, fontFamily: fontFamily.semiBold, fontSize: 14 },
  optionDetail: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 17, marginTop: 2 },
  help: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18, marginTop: spacing.lg },
  error: { color: colors.expense, fontFamily: fontFamily.medium, fontSize: 13, marginTop: spacing.md }, loading: { marginTop: spacing.xl },
  retry: { alignItems: 'center', backgroundColor: colors.forest, borderRadius: radii.sm, justifyContent: 'center', marginTop: spacing.lg, minHeight: 48 },
  retryText: { color: colors.white, fontFamily: fontFamily.semiBold, fontSize: 14 },
  warning: { color: colors.warning, fontFamily: fontFamily.medium, fontSize: 12, lineHeight: 18, marginTop: spacing.md },
}));
