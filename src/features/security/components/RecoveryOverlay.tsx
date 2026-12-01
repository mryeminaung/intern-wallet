import { createThemedStyles, useThemeName } from '@/theme/styles';
import { useEffect, useState } from 'react';
import { ArrowLeft, ShieldCheck } from 'lucide-react-native';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PinEntryScreen } from './PinEntryScreen';
import { useSecurity } from '../security.context';
import { securityService } from '../security.service';
import { colors } from '@/theme/colors';
import { fontFamily } from '@/theme/typography';

type Step = 'code' | 'new-pin' | 'confirm' | 'saved';

export function RecoveryOverlay({ onCancel, onComplete }: { onCancel: () => void; onComplete: () => void }): React.JSX.Element {
  useThemeName();
  const { refresh } = useSecurity();
  const [step, setStep] = useState<Step>('code');
  const [code, setCode] = useState('');
  const [pin, setPin] = useState('');
  const [draftPin, setDraftPin] = useState('');
  const [newCode, setNewCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [retryMs, setRetryMs] = useState(0);

  useEffect(() => {
    if (retryMs <= 0) return;
    const interval = setInterval(() => setRetryMs((current) => Math.max(0, current - 1000)), 1000);
    return () => clearInterval(interval);
  }, [retryMs > 0]);

  const verifyCode = async (): Promise<void> => {
    if (busy || !code.trim()) return;
    setBusy(true); setMessage(null);
    try {
      const result = await securityService.verifyRecoveryCode(code);
      if (result.ok) { setStep('new-pin'); setMessage(null); }
      else { setRetryMs(result.retryAfterMs); setMessage(result.reason === 'locked' ? `Try again in ${Math.ceil(result.retryAfterMs / 1000)} seconds.` : 'Recovery code is incorrect.'); }
    } catch { setMessage('Recovery could not be checked. Try again.'); }
    finally { setBusy(false); }
  };

  const digit = (number: string): void => {
    if (busy || pin.length === 6) return;
    const next = pin + number;
    setPin(next);
    setMessage(null);
    if (next.length < 6) return;
    if (step === 'new-pin') {
      setDraftPin(next); setPin(''); setStep('confirm');
    } else if (step === 'confirm') {
      if (next !== draftPin) { setPin(''); setDraftPin(''); setStep('new-pin'); setMessage('PINs did not match. Start again.'); return; }
      setBusy(true);
      void securityService.resetWithRecovery(code, next).then(async (outcome) => {
        if (!outcome.result.ok) { setStep('code'); setPin(''); setDraftPin(''); setMessage('Recovery code could not be verified.'); setRetryMs(outcome.result.retryAfterMs); return; }
        await refresh();
        setCode(''); setPin(''); setDraftPin(''); setNewCode(outcome.recoveryCode ?? ''); setStep('saved');
      }).catch(() => { setPin(''); setMessage('PIN could not be reset. Try again.'); }).finally(() => setBusy(false));
    }
  };

  if (step === 'new-pin' || step === 'confirm') return <PinEntryScreen
    busy={busy}
    disabled={busy}
    message={message ?? 'Your new PIN will replace the old one.'}
    mode={step === 'new-pin' ? 'create' : 'confirm'}
    onBack={() => { setPin(''); setDraftPin(''); setStep('code'); }}
    onDelete={() => setPin((current) => current.slice(0, -1))}
    onDigit={digit}
    value={pin}
  />;

  return <SafeAreaView style={styles.screen}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <Pressable accessibilityLabel="Back to PIN" onPress={onCancel} style={styles.back}><ArrowLeft color={colors.forest} size={23} /></Pressable>
    <View style={styles.icon}><ShieldCheck color={colors.forest} size={34} /></View>
    <Text style={styles.title}>{step === 'saved' ? 'Save your new recovery code' : 'Recover your PIN'}</Text>
    <Text style={styles.body}>{step === 'saved' ? 'Your old recovery code no longer works. Save this new code outside your phone. It is shown only once.' : 'Enter the recovery code you saved when you set up your PIN.'}</Text>
    {step === 'saved' ? <>
      <Text selectable style={styles.savedCode}>{newCode}</Text>
      <Pressable accessibilityRole="button" onPress={onComplete} style={styles.button}><Text style={styles.buttonText}>I've saved it · Unlock wallet</Text></Pressable>
    </> : <>
      <TextInput accessibilityLabel="Recovery code" autoCapitalize="characters" autoCorrect={false} onChangeText={setCode} placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" placeholderTextColor={colors.textMuted} secureTextEntry style={styles.input} value={code} />
      {message ? <Text style={styles.error}>{message}</Text> : null}
      <Pressable accessibilityRole="button" disabled={busy || !code.trim() || retryMs > 0} onPress={() => { void verifyCode(); }} style={[styles.button, (busy || !code.trim() || retryMs > 0) && styles.disabled]}>{busy ? <ActivityIndicator color={colors.white} /> : <Text style={styles.buttonText}>Continue</Text>}</Pressable>
      <Text style={styles.help}>No account recovery is available. If you lose both the PIN and recovery code, local app data may need to be cleared.</Text>
    </>}
  </ScrollView></SafeAreaView>;
}

const styles = createThemedStyles(() => ({
  screen: { backgroundColor: colors.background, flex: 1 },
  content: { alignItems: 'center', flexGrow: 1, justifyContent: 'center', padding: 24 },
  back: { alignSelf: 'flex-start', height: 44, justifyContent: 'center', marginBottom: 20, width: 44 },
  icon: { alignItems: 'center', backgroundColor: colors.forestSoft, borderRadius: 999, height: 72, justifyContent: 'center', width: 72 },
  title: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 24, marginTop: 18, textAlign: 'center' },
  body: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21, marginTop: 10, textAlign: 'center' },
  input: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 16, borderWidth: 1, color: colors.text, fontFamily: fontFamily.medium, fontSize: 15, marginTop: 24, minHeight: 56, paddingHorizontal: 16, width: '100%' },
  error: { color: colors.expense, fontFamily: fontFamily.medium, fontSize: 13, marginTop: 12, textAlign: 'center' },
  button: { alignItems: 'center', backgroundColor: colors.forest, borderRadius: 16, justifyContent: 'center', marginTop: 18, minHeight: 52, width: '100%' },
  buttonText: { color: colors.white, fontFamily: fontFamily.semiBold, fontSize: 14 },
  disabled: { opacity: 0.5 },
  savedCode: { backgroundColor: colors.white, borderRadius: 16, color: colors.forest, fontFamily: fontFamily.bold, fontSize: 16, letterSpacing: 1, marginTop: 24, overflow: 'hidden', padding: 16, textAlign: 'center' },
  help: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18, marginTop: 24, textAlign: 'center' },
}));
