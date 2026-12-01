import { createThemedStyles, useThemeName } from '@/theme/styles';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { PinEntryScreen, type PinArtworkState } from './PinEntryScreen';
import { RecoveryOverlay } from './RecoveryOverlay';
import { useSecurity } from '../security.context';
import { securityService } from '../security.service';
import { colors } from '@/theme/colors';
import { fontFamily } from '@/theme/typography';

export function LockOverlay(): React.JSX.Element {
  useThemeName();
  const { config, status, refresh, unlock } = useSecurity();
  const [value, setValue] = useState('');
  const [artworkState, setArtworkState] = useState<PinArtworkState>('locked');
  const [message, setMessage] = useState('Enter your PIN to unlock.');
  const [busy, setBusy] = useState(false);
  const [retryMs, setRetryMs] = useState(0);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [recovering, setRecovering] = useState(false);

  useEffect(() => {
    if (status !== 'locked') return;
    void securityService.getRetryAfterMs().then(setRetryMs).catch(() => undefined);
    if (!config.biometricEnabled) { setBiometricAvailable(false); return; }
    void Promise.all([LocalAuthentication.hasHardwareAsync(), LocalAuthentication.isEnrolledAsync(), LocalAuthentication.getEnrolledLevelAsync()])
      .then(([hardware, enrolled, level]) => setBiometricAvailable(hardware && enrolled && level >= LocalAuthentication.SecurityLevel.BIOMETRIC_STRONG))
      .catch(() => setBiometricAvailable(false));
  }, [config.biometricEnabled, status]);

  useEffect(() => {
    if (retryMs <= 0) return;
    const interval = setInterval(() => setRetryMs((current) => Math.max(0, current - 1000)), 1000);
    return () => clearInterval(interval);
  }, [retryMs > 0]);

  useEffect(() => {
    if (recovering || value.length !== 6 || busy || retryMs > 0 || status !== 'locked') return;
    let active = true;
    setBusy(true);
    void securityService.verifyPin(value).then((result) => {
      if (!active) return;
      if (result.ok) {
        setArtworkState('correct');
        setMessage('PIN verified');
        setTimeout(() => { if (active) unlock(); }, 500);
      } else {
        setArtworkState('wrong');
        setRetryMs(result.retryAfterMs);
        setMessage(result.reason === 'locked' ? 'Try again after the timer.' : 'Incorrect PIN. Try again.');
        setTimeout(() => { if (active) { setValue(''); setArtworkState('locked'); setBusy(false); } }, 1000);
      }
    }).catch(() => { if (active) { setMessage('Could not check your PIN. Try again.'); setValue(''); setBusy(false); } });
    return () => { active = false; };
  }, [value, status, recovering]);

  const authenticateBiometric = async (): Promise<void> => {
    if (busy || retryMs > 0) return;
    setBusy(true);
    let succeeded = false;
    try {
      const result = await LocalAuthentication.authenticateAsync({ promptMessage: 'Unlock Intern Wallet', promptDescription: 'Use your fingerprint or face', biometricsSecurityLevel: 'strong', disableDeviceFallback: true });
      if (result.success) { succeeded = true; setArtworkState('unlocked'); setTimeout(unlock, 450); }
      else setMessage('Use your PIN to unlock.');
    } catch { setMessage('Biometrics are unavailable. Use your PIN.'); }
    finally { if (!succeeded) setBusy(false); }
  };

  if (status === 'loading' || status === 'error') return <View style={styles.loading}>
    {status === 'loading' ? <ActivityIndicator color={colors.forest} size="large" /> : <>
      <Text style={styles.errorTitle}>Wallet security is unavailable</Text>
      <Text style={styles.errorText}>Your wallet stays hidden until security settings can be read.</Text>
      <Pressable onPress={() => { void refresh(); }} style={styles.retryButton}><Text style={styles.retryText}>Retry</Text></Pressable>
    </>}
  </View>;

  if (recovering) return <View style={styles.overlay}><RecoveryOverlay onCancel={() => setRecovering(false)} onComplete={unlock} /></View>;

  return <View style={styles.overlay}>
    <PinEntryScreen
      artworkState={artworkState}
      busy={busy}
      disabled={busy || retryMs > 0}
      message={retryMs > 0 ? `Try again in ${Math.ceil(retryMs / 1000)} seconds.` : message}
      mode="unlock"
      onBiometric={biometricAvailable ? () => { void authenticateBiometric(); } : undefined}
      onDelete={() => { const next = value.slice(0, -1); setValue(next); setArtworkState(next ? 'typing' : 'locked'); }}
      onDigit={(digit) => { setValue((current) => current.length < 6 ? current + digit : current); setArtworkState('typing'); }}
      onForgotPin={() => { setValue(''); setRecovering(true); }}
      value={value}
    />
  </View>;
}

const styles = createThemedStyles(() => ({
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: colors.background, elevation: 30, zIndex: 30 },
  loading: { ...StyleSheet.absoluteFill, alignItems: 'center', backgroundColor: colors.background, elevation: 30, justifyContent: 'center', padding: 32, zIndex: 30 },
  errorTitle: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 22, textAlign: 'center' },
  errorText: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, marginTop: 10, textAlign: 'center' },
  retryButton: { backgroundColor: colors.forest, borderRadius: 12, marginTop: 24, paddingHorizontal: 32, paddingVertical: 14 },
  retryText: { color: colors.white, fontFamily: fontFamily.semiBold },
}));
