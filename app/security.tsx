import { createThemedStyles, useThemeName } from '@/theme/styles';
import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import * as LocalAuthentication from 'expo-local-authentication';
import { ArrowLeft, Fingerprint, KeyRound, LockKeyhole, ShieldCheck, Timer } from 'lucide-react-native';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/components/shared/Screen';
import { PinEntryScreen, type PinScreenMode, type PinScreenStatus } from '@/features/security/components/PinEntryScreen';
import { useSecurity } from '@/features/security/security.context';
import { autoLockOptions, securityService, type VerifyResult } from '@/features/security/security.service';
import { colors } from '@/theme/colors';
import { radii, spacing } from '@/theme/spacing';
import { fontFamily } from '@/theme/typography';

type Flow = 'overview' | 'create' | 'confirm' | 'change-current' | 'change-create' | 'change-confirm' | 'disable' | 'biometric' | 'recovery-code';

export default function SecuritySettingsScreen(): React.JSX.Element {
  useThemeName();
  const router = useRouter();
  const { config, refresh, lock } = useSecurity();
  const [flow, setFlow] = useState<Flow>('overview');
  const [value, setValue] = useState('');
  const [draftPin, setDraftPin] = useState('');
  const [oldPin, setOldPin] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [status, setStatus] = useState<PinScreenStatus>('idle');
  const [busy, setBusy] = useState(false);

  const reset = (): void => {
    setFlow('overview'); setValue(''); setDraftPin(''); setOldPin(''); setRecoveryCode(''); setMessage(null); setStatus('idle'); setBusy(false);
  };
  const start = (next: Flow): void => { setValue(''); setMessage(null); setStatus('idle'); setFlow(next); };
  const fail = (text: string): void => {
    setMessage(text); setStatus('error'); setValue(''); setBusy(false);
  };
  const verificationMessage = (result: VerifyResult): string => result.ok ? '' : result.reason === 'locked'
    ? `Try again in ${Math.ceil(result.retryAfterMs / 1000)} seconds.`
    : 'Incorrect PIN. Try again.';

  useEffect(() => {
    if (value.length !== 6 || busy) return;
    let active = true;
    setBusy(true);
    const advance = async (): Promise<void> => {
      try {
        if (flow === 'create' || flow === 'change-create') {
          setDraftPin(value);
          start(flow === 'create' ? 'confirm' : 'change-confirm');
        } else if (flow === 'confirm' || flow === 'change-confirm') {
          if (value !== draftPin) { setDraftPin(''); setFlow(flow === 'confirm' ? 'create' : 'change-create'); fail('PINs did not match. Start again.'); return; }
          const outcome = flow === 'confirm' ? { result: { ok: true } as VerifyResult, recoveryCode: await securityService.createPin(value) } : await securityService.changePin(oldPin, value);
          if (!active) return;
          if (!outcome.result.ok) { setFlow('change-current'); setOldPin(''); fail(verificationMessage(outcome.result)); return; }
          await refresh();
          setRecoveryCode(outcome.recoveryCode ?? '');
          setValue(''); setDraftPin(''); setOldPin(''); setStatus('success'); setFlow('recovery-code');
        } else if (flow === 'change-current') {
          const result = await securityService.verifyPin(value);
          if (!active) return;
          if (!result.ok) { fail(verificationMessage(result)); return; }
          setOldPin(value); start('change-create');
        } else if (flow === 'disable') {
          const result = await securityService.disablePin(value);
          if (!active) return;
          if (!result.ok) { fail(verificationMessage(result)); return; }
          await refresh(); reset();
        } else if (flow === 'biometric') {
          const enabling = !config.biometricEnabled;
          if (enabling) {
            const [hardware, enrolled, level] = await Promise.all([LocalAuthentication.hasHardwareAsync(), LocalAuthentication.isEnrolledAsync(), LocalAuthentication.getEnrolledLevelAsync()]);
            if (!hardware || !enrolled || level < LocalAuthentication.SecurityLevel.BIOMETRIC_STRONG) { fail('Set up a strong fingerprint or face unlock in Android settings first.'); return; }
          }
          const result = await securityService.setBiometricEnabled(value, enabling);
          if (!active) return;
          if (!result.ok) { fail(verificationMessage(result)); return; }
          await refresh(); reset();
        }
      } catch (cause) {
        if (active) fail(cause instanceof Error ? cause.message : 'Security settings could not be saved.');
      } finally { if (active) setBusy(false); }
    };
    void advance();
    return () => { active = false; };
  }, [value, flow]);

  if (flow === 'recovery-code') return <Screen><ScrollView contentContainerStyle={styles.recoveryContent}>
    <View style={styles.recoveryIcon}><ShieldCheck color={colors.forest} size={40} /></View>
    <Text style={styles.recoveryTitle}>Save your recovery code</Text>
    <Text style={styles.recoveryText}>This code can reset a forgotten PIN. Save it somewhere outside this phone. It will only be shown once.</Text>
    <Text selectable style={styles.code}>{recoveryCode}</Text>
    <Text style={styles.recoveryWarning}>Intern Wallet has no account or cloud recovery. If you lose both your PIN and this code, you may need to clear local app data.</Text>
    <Pressable accessibilityRole="button" onPress={reset} style={styles.primary}><Text style={styles.primaryText}>I've saved my code</Text></Pressable>
  </ScrollView></Screen>;

  if (flow !== 'overview') {
    const mode: PinScreenMode = flow === 'create' || flow === 'change-create' ? 'create' : flow === 'confirm' || flow === 'change-confirm' ? 'confirm' : 'unlock';
    const purpose = flow === 'change-current' ? 'Enter your current PIN to change it.' : flow === 'disable' ? 'Enter your PIN to turn off wallet lock.' : flow === 'biometric' ? 'Enter your PIN to update fingerprint unlock.' : undefined;
    return <PinEntryScreen
      busy={busy}
      disabled={busy}
      message={busy ? flow === 'confirm' || flow === 'change-confirm' ? 'Saving your PIN…' : 'Checking your PIN…' : message ?? purpose ?? 'Your PIN stays private.'}
      mode={mode}
      onBack={reset}
      onDelete={() => { const next = value.slice(0, -1); setValue(next); if (next.length === 0) setStatus('idle'); }}
      onDigit={(digit) => { setStatus('idle'); setMessage(null); setValue((current) => current.length < 6 ? current + digit : current); }}
      status={status}
      value={value}
    />;
  }

  return <Screen><ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
    <View style={styles.header}><Pressable accessibilityLabel="Go back" onPress={() => router.back()} style={styles.back}><ArrowLeft color={colors.text} size={22} /></Pressable><Text style={styles.title}>App lock</Text></View>
    <View style={styles.hero}><View style={styles.heroIcon}><LockKeyhole color={colors.forest} size={30} /></View><Text style={styles.heroTitle}>{config.enabled ? 'Your wallet is protected' : 'Protect your wallet'}</Text><Text style={styles.heroText}>{config.enabled ? 'A PIN is required when the wallet locks.' : 'Add a 6-digit PIN before enabling fingerprint unlock.'}</Text></View>
    {!config.enabled ? <Action label="Set up a PIN" icon={KeyRound} onPress={() => start('create')} /> : <>
      <Text style={styles.sectionLabel}>UNLOCK</Text>
      <Action label="Change PIN" icon={KeyRound} onPress={() => start('change-current')} />
      <Action label={config.biometricEnabled ? 'Turn off fingerprint unlock' : 'Turn on fingerprint unlock'} icon={Fingerprint} onPress={() => start('biometric')} />
      <Text style={styles.sectionLabel}>AUTO LOCK</Text>
      <View style={styles.optionCard}>{autoLockOptions.map((milliseconds) => (
        <Pressable accessibilityRole="radio" accessibilityState={{ selected: config.autoLockMs === milliseconds }} key={milliseconds} onPress={() => { void securityService.setAutoLockMs(milliseconds).then(refresh).catch(() => Alert.alert('Could not update auto lock')); }} style={styles.option}>
          <Timer color={colors.forest} size={18} /><Text style={styles.optionText}>{milliseconds === 30_000 ? 'After 30 seconds' : milliseconds === 60_000 ? 'After 1 minute' : 'After 5 minutes'}</Text><View style={[styles.radio, config.autoLockMs === milliseconds && styles.radioSelected]} />
        </Pressable>
      ))}</View>
      <Action label="Lock now" icon={LockKeyhole} onPress={lock} />
      <Text style={styles.sectionLabel}>PIN MANAGEMENT</Text>
      <Action label="Turn off PIN" icon={ShieldCheck} onPress={() => start('disable')} />
      <Text style={styles.footnote}>The PIN controls access to the app. It does not encrypt existing wallet data or exported backups.</Text>
    </>}
  </ScrollView></Screen>;
}

function Action({ label, icon: Icon, onPress }: { label: string; icon: typeof KeyRound; onPress: () => void }): React.JSX.Element {
  useThemeName();
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.action, pressed && styles.pressed]}><Icon color={colors.forest} size={20} /><Text style={styles.actionText}>{label}</Text></Pressable>;
}

const styles = createThemedStyles(() => ({
  content: { paddingBottom: 48, paddingHorizontal: spacing.screenHorizontal, paddingTop: spacing.screenTop },
  header: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  back: { alignItems: 'center', height: 44, justifyContent: 'center', width: 44 },
  title: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 26 },
  hero: { alignItems: 'center', backgroundColor: colors.forestSoft, borderRadius: radii.lg, marginTop: 24, padding: 24 },
  heroIcon: { alignItems: 'center', backgroundColor: colors.white, borderRadius: 999, height: 60, justifyContent: 'center', width: 60 },
  heroTitle: { color: colors.forest, fontFamily: fontFamily.bold, fontSize: 21, marginTop: 14 },
  heroText: { color: colors.forestDark, fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 20, marginTop: 5, textAlign: 'center' },
  action: { alignItems: 'center', backgroundColor: colors.white, borderRadius: radii.md, flexDirection: 'row', gap: 14, marginTop: 10, minHeight: 60, paddingHorizontal: 18 },
  actionText: { color: colors.text, fontFamily: fontFamily.semiBold, fontSize: 15 },
  pressed: { opacity: 0.7 },
  sectionLabel: { color: colors.textMuted, fontFamily: fontFamily.semiBold, fontSize: 11, letterSpacing: 1, marginBottom: 2, marginTop: 26 },
  optionCard: { backgroundColor: colors.white, borderRadius: radii.md, marginTop: 10, paddingHorizontal: 16 },
  option: { alignItems: 'center', borderBottomColor: colors.border, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', gap: 12, minHeight: 54 },
  optionText: { color: colors.text, flex: 1, fontFamily: fontFamily.medium, fontSize: 14 },
  radio: { borderColor: colors.border, borderRadius: 99, borderWidth: 2, height: 18, width: 18 },
  radioSelected: { backgroundColor: colors.forest, borderColor: colors.forestSoft },
  footnote: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 11, lineHeight: 16, marginTop: 20 },
  recoveryContent: { alignItems: 'center', flexGrow: 1, justifyContent: 'center', padding: 24 },
  recoveryIcon: { alignItems: 'center', backgroundColor: colors.forestSoft, borderRadius: 999, height: 80, justifyContent: 'center', width: 80 },
  recoveryTitle: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 24, marginTop: 20, textAlign: 'center' },
  recoveryText: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21, marginTop: 12, textAlign: 'center' },
  code: { backgroundColor: colors.white, borderRadius: radii.md, color: colors.forest, fontFamily: fontFamily.bold, fontSize: 16, letterSpacing: 1, marginTop: 24, overflow: 'hidden', padding: 16, textAlign: 'center' },
  recoveryWarning: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18, marginTop: 22, textAlign: 'center' },
  primary: { alignItems: 'center', backgroundColor: colors.forest, borderRadius: radii.md, justifyContent: 'center', marginTop: 28, minHeight: 52, width: '100%' },
  primaryText: { color: colors.white, fontFamily: fontFamily.semiBold, fontSize: 15 },
}));
