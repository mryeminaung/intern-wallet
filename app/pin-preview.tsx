import { createThemedStyles, useThemeName } from '@/theme/styles';
import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { Fingerprint } from 'lucide-react-native';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { PinEntryScreen, type PinArtworkState } from '@/features/security/components/PinEntryScreen';
import { colors } from '@/theme/colors';
import { fontFamily } from '@/theme/typography';

const DEMO_PIN = '123456';

export default function PinPreviewScreen(): React.JSX.Element {
  useThemeName();
  const router = useRouter();
  const [value, setValue] = useState('');
  const [fingerprintOpen, setFingerprintOpen] = useState(false);
  const [phase, setPhase] = useState<PinArtworkState>('locked');

  useEffect(() => {
    if (value.length !== 6) return;
    const correct = value === DEMO_PIN;
    setPhase(correct ? 'correct' : 'wrong');
    const timer = setTimeout(() => {
      if (correct) {
        setPhase('unlocked');
      } else {
        setValue('');
        setPhase('locked');
      }
    }, correct ? 1250 : 1500);
    return () => clearTimeout(timer);
  }, [value]);

  const reset = (): void => { setValue(''); setPhase('locked'); };
  const message = phase === 'wrong'
    ? 'Wrong demo PIN. Try 123456.'
    : phase === 'correct'
      ? 'Correct demo PIN!'
      : phase === 'typing'
        ? 'Demo PIN: 123456'
        : '123456 = correct · any other six digits = wrong';

  return (
    <>
      <PinEntryScreen
        artworkState={phase}
        disabled={phase === 'correct' || phase === 'wrong'}
        message={message}
        mode="unlock"
        onBack={() => router.back()}
        onBiometric={() => setFingerprintOpen(true)}
        onDelete={() => {
          const next = value.slice(0, -1);
          setValue(next);
          if (next.length === 0) setPhase('locked');
        }}
        onDigit={(digit) => {
          setPhase('typing');
          setValue((current) => current.length < 6 ? current + digit : current);
        }}
        onRestart={reset}
        preview
        status={phase === 'wrong' ? 'error' : phase === 'unlocked' ? 'success' : 'idle'}
        value={value}
      />
      <Modal animationType="fade" onRequestClose={() => setFingerprintOpen(false)} transparent visible={fingerprintOpen}>
        <View style={styles.modalBackdrop}>
          <View accessibilityViewIsModal style={styles.fingerprintCard}>
            <View style={styles.fingerprintIcon}><Fingerprint color={colors.forest} size={38} strokeWidth={1.7} /></View>
            <Text style={styles.fingerprintTitle}>Fingerprint unlock</Text>
            <Text style={styles.fingerprintCopy}>After biometric unlock is enabled, Android will ask for your fingerprint here.</Text>
            <Text style={styles.fingerprintDisclaimer}>Preview only · No fingerprint is being scanned</Text>
            <Pressable accessibilityRole="button" onPress={() => setFingerprintOpen(false)} style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}>
              <Text style={styles.closeText}>Back to PIN</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = createThemedStyles(() => ({
  modalBackdrop: { alignItems: 'center', backgroundColor: 'rgba(15, 23, 42, 0.52)', flex: 1, justifyContent: 'center', paddingHorizontal: 24 },
  fingerprintCard: { alignItems: 'center', backgroundColor: colors.surface, borderRadius: 28, maxWidth: 360, padding: 28, width: '100%' },
  fingerprintIcon: { alignItems: 'center', backgroundColor: colors.forestSoft, borderRadius: 999, height: 76, justifyContent: 'center', width: 76 },
  fingerprintTitle: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 22, marginTop: 18, textAlign: 'center' },
  fingerprintCopy: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21, marginTop: 10, textAlign: 'center' },
  fingerprintDisclaimer: { color: colors.textMuted, fontFamily: fontFamily.medium, fontSize: 11, marginTop: 16, textAlign: 'center' },
  closeButton: { alignItems: 'center', backgroundColor: colors.forest, borderRadius: 16, justifyContent: 'center', marginTop: 24, minHeight: 52, width: '100%' },
  closeText: { color: colors.white, fontFamily: fontFamily.semiBold, fontSize: 15 },
  pressed: { opacity: 0.8 },
}));
