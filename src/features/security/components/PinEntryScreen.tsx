import { createThemedStyles, useThemeName } from '@/theme/styles';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Delete, Fingerprint, LockKeyhole } from 'lucide-react-native';
import { ActivityIndicator, Animated, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '@/theme/colors';
import { fontFamily } from '@/theme/typography';

export type PinScreenMode = 'unlock' | 'create' | 'confirm';
export type PinScreenStatus = 'idle' | 'error' | 'success';
export type PinArtworkState = 'locked' | 'typing' | 'correct' | 'wrong' | 'unlocked';

type Props = {
  mode: PinScreenMode;
  value: string;
  onDigit: (digit: string) => void;
  onDelete: () => void;
  onBack?: () => void;
  onBiometric?: () => void;
  onForgotPin?: () => void;
  status?: PinScreenStatus;
  artworkState?: PinArtworkState;
  message?: string;
  preview?: boolean;
  disabled?: boolean;
  busy?: boolean;
  onRestart?: () => void;
};

const artwork = {
  unlock: require('../../../../assets/pin/pin-2.png'),
  create: require('../../../../assets/pin/pin-1.png'),
  confirm: require('../../../../assets/pin/pin-3.png'),
  error: require('../../../../assets/pin/pin-4.png'),
  success: require('../../../../assets/pin/pin-5.png'),
  locked: require('../../../../assets/pin/pin-2.png'),
  typing: require('../../../../assets/pin/pin-1.png'),
  correct: require('../../../../assets/pin/pin-3.png'),
  wrong: require('../../../../assets/pin/pin-4.png'),
  unlocked: require('../../../../assets/pin/pin-5.png'),
} as const;

const copy = {
  unlock: { title: 'Welcome back', subtitle: 'Enter your 6-digit PIN to open your wallet.' },
  create: { title: 'Create your PIN', subtitle: 'Choose 6 digits to help protect your wallet.' },
  confirm: { title: 'Confirm your PIN', subtitle: 'Enter the same 6 digits one more time.' },
} as const;

const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'delete'] as const;

export function PinEntryScreen({
  mode,
  value,
  onDigit,
  onDelete,
  onBack,
  onBiometric,
  onForgotPin,
  status = 'idle',
  artworkState,
  message,
  preview = false,
  disabled = false,
  busy = false,
  onRestart,
}: Props): React.JSX.Element {
  useThemeName();
  const { height } = useWindowDimensions();
  const compact = height < 740;
  const imageSize = compact ? 120 : 156;
  const keySize = compact ? 62 : 72;
  const image = artworkState ? artwork[artworkState] : status === 'error' ? artwork.error : status === 'success' ? artwork.success : artwork[mode];
  const [visibleImage, setVisibleImage] = useState(image);
  const [showProgress, setShowProgress] = useState(false);
  const imageOpacity = useRef(new Animated.Value(1)).current;
  const imageScale = useRef(new Animated.Value(1)).current;
  const imageShake = useRef(new Animated.Value(0)).current;
  const text = status === 'success'
    ? preview
      ? { title: 'Preview unlocked!', subtitle: 'This is the successful unlock state.' }
      : { title: 'All set!', subtitle: 'Your wallet is ready.' }
    : copy[mode];

  useEffect(() => {
    if (!busy) { setShowProgress(false); return; }
    const timer = setTimeout(() => setShowProgress(true), 250);
    return () => clearTimeout(timer);
  }, [busy]);

  useEffect(() => {
    if (image === visibleImage) return;
    const fadeOut = Animated.parallel([
      Animated.timing(imageOpacity, { toValue: 0, duration: 110, useNativeDriver: true }),
      Animated.timing(imageScale, { toValue: 0.9, duration: 110, useNativeDriver: true }),
    ]);
    let fadeIn: Animated.CompositeAnimation | null = null;
    let shake: Animated.CompositeAnimation | null = null;
    fadeOut.start(({ finished }) => {
      if (!finished) return;
      setVisibleImage(image);
      imageScale.setValue(0.9);
      imageShake.setValue(0);
      fadeIn = Animated.parallel([
        Animated.timing(imageOpacity, { toValue: 1, duration: 230, useNativeDriver: true }),
        Animated.spring(imageScale, { toValue: 1, friction: 5, tension: 90, useNativeDriver: true }),
      ]);
      fadeIn.start(({ finished: entered }) => {
        if (!entered || artworkState !== 'wrong') return;
        shake = Animated.sequence([-7, 7, -4, 4, 0].map((x) =>
          Animated.timing(imageShake, { toValue: x, duration: 45, useNativeDriver: true })
        ));
        shake.start();
      });
    });
    return () => { fadeOut.stop(); fadeIn?.stop(); shake?.stop(); };
  }, [artworkState, image, imageOpacity, imageScale, imageShake]);

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          {onBack ? (
            <Pressable accessibilityLabel="Go back" accessibilityRole="button" hitSlop={8} onPress={onBack} style={styles.backButton}>
              <ArrowLeft color={colors.forest} size={22} />
            </Pressable>
          ) : <View style={styles.backButton} />}
          <View style={styles.headerLabel}>
            <LockKeyhole color={colors.forest} size={15} strokeWidth={2.4} />
            <Text style={styles.headerText}>WALLET SECURITY</Text>
          </View>
          <View style={styles.backButton} />
        </View>

        <View style={[styles.intro, compact && styles.introCompact]}>
          <View style={[styles.imageHalo, { height: imageSize + 12, width: imageSize + 12 }]}>
            <Animated.Image accessibilityIgnoresInvertColors accessible={false} resizeMode="contain" source={visibleImage} style={{ height: imageSize, opacity: imageOpacity, transform: [{ scale: imageScale }, { translateX: imageShake }], width: imageSize }} />
          </View>
          <Text style={styles.title}>{text.title}</Text>
          <Text style={styles.subtitle}>{text.subtitle}</Text>
        </View>

        {status === 'success' ? (
          onRestart ? <View style={styles.successActions}><Pressable accessibilityRole="button" onPress={onRestart} style={styles.restartButton}><Text style={styles.restartText}>Try preview again</Text></Pressable></View> : null
        ) : (
          <View style={styles.entry}>
            <View accessibilityLabel={`${value.length} of 6 PIN digits entered`} accessible style={styles.dots}>
              {Array.from({ length: 6 }, (_, index) => (
                <View key={index} style={[styles.dot, index < value.length && styles.dotFilled, status === 'error' && styles.dotError]} />
              ))}
            </View>
            <Text accessibilityLiveRegion="polite" style={[styles.message, status === 'error' && styles.errorText]}>
              {message ?? 'Your PIN stays private.'}
            </Text>
            {showProgress && busy ? <ActivityIndicator accessibilityLabel="Checking PIN" color={colors.forest} size="small" style={styles.progress} /> : null}
            <View style={styles.keypad}>
              {keys.map((key, index) => {
                if (key === '') {
                  return onBiometric ? (
                    <Pressable accessibilityLabel="Unlock with fingerprint" accessibilityRole="button" disabled={disabled} key={`key-${index}`} onPress={onBiometric} style={[styles.key, styles.biometricKey, { height: keySize, width: keySize }]}>
                      <Fingerprint color={colors.forest} size={27} strokeWidth={1.8} />
                    </Pressable>
                  ) : <View key={`key-${index}`} style={{ height: keySize, width: keySize }} />;
                }
                if (key === 'delete') {
                  return (
                    <Pressable accessibilityLabel="Delete last digit" accessibilityRole="button" disabled={disabled || value.length === 0} key={key} onPress={onDelete} style={({ pressed }) => [styles.key, { height: keySize, width: keySize }, pressed && styles.keyPressed]}>
                      <Delete color={value.length === 0 ? colors.border : colors.forest} size={26} strokeWidth={1.8} />
                    </Pressable>
                  );
                }
                return (
                  <Pressable accessibilityLabel={`Digit ${key}`} accessibilityRole="button" disabled={disabled || value.length === 6} key={key} onPress={() => onDigit(key)} style={({ pressed }) => [styles.key, styles.numberKey, { height: keySize, width: keySize }, pressed && styles.keyPressed]}>
                    <Text style={styles.keyText}>{key}</Text>
                  </Pressable>
                );
              })}
            </View>
            {onForgotPin ? <Pressable accessibilityRole="button" onPress={onForgotPin} style={styles.footerAction}><Text style={styles.footerActionText}>Forgot PIN?</Text></Pressable> : null}
          </View>
        )}

        {preview ? <Text style={styles.previewNote}>Screen preview only · PIN protection is not active yet</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = createThemedStyles(() => ({
  screen: { backgroundColor: colors.background, flex: 1 },
  content: { flexGrow: 1, paddingBottom: 20, paddingHorizontal: 24 },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', minHeight: 56 },
  backButton: { alignItems: 'center', height: 44, justifyContent: 'center', width: 44 },
  headerLabel: { alignItems: 'center', flexDirection: 'row', gap: 7 },
  headerText: { color: colors.forest, fontFamily: fontFamily.bold, fontSize: 11, letterSpacing: 1.5 },
  intro: { alignItems: 'center', marginTop: 20 },
  introCompact: { marginTop: 2 },
  imageHalo: { alignItems: 'center', backgroundColor: colors.forestSoft, borderRadius: 999, justifyContent: 'center' },
  title: { color: colors.text, fontFamily: fontFamily.bold, fontSize: 27, marginTop: 18, textAlign: 'center' },
  subtitle: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 21, marginTop: 7, textAlign: 'center' },
  entry: { alignItems: 'center', flex: 1, justifyContent: 'flex-end', paddingTop: 26 },
  successActions: { flex: 1, justifyContent: 'flex-end', paddingBottom: 32, width: '100%' },
  restartButton: { alignItems: 'center', backgroundColor: colors.forest, borderRadius: 16, justifyContent: 'center', minHeight: 52 },
  restartText: { color: colors.white, fontFamily: fontFamily.semiBold, fontSize: 15 },
  dots: { flexDirection: 'row', gap: 14 },
  dot: { backgroundColor: colors.surface, borderColor: colors.cardBorder, borderRadius: 10, borderWidth: 1.5, height: 15, width: 15 },
  dotFilled: { backgroundColor: colors.forest, borderColor: colors.forest },
  dotError: { borderColor: colors.expense },
  message: { color: colors.textMuted, fontFamily: fontFamily.medium, fontSize: 12, lineHeight: 18, marginTop: 17, minHeight: 18, textAlign: 'center' },
  progress: { marginTop: 8 },
  errorText: { color: colors.expense },
  keypad: { alignItems: 'center', columnGap: 22, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginTop: 20, maxWidth: 330, rowGap: 10, width: '100%' },
  key: { alignItems: 'center', borderRadius: 999, justifyContent: 'center' },
  biometricKey: { backgroundColor: colors.forestSoft },
  numberKey: { backgroundColor: colors.surface, borderColor: colors.cardBorder, borderWidth: 1 },
  keyPressed: { backgroundColor: colors.forestSoft },
  keyText: { color: colors.forestDark, fontFamily: fontFamily.semiBold, fontSize: 26 },
  footerAction: { marginTop: 20, minHeight: 44, justifyContent: 'center' },
  footerActionText: { color: colors.forest, fontFamily: fontFamily.semiBold, fontSize: 14 },
  previewNote: { color: colors.textMuted, fontFamily: fontFamily.regular, fontSize: 11, lineHeight: 16, marginTop: 10, textAlign: 'center' },
}));
