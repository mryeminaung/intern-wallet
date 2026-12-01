import { createThemedStyles, useThemeName } from '@/theme/styles';
import type { PropsWithChildren } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StyleSheet } from 'react-native';
import { colors } from '@/theme/colors';

export function Screen({ children }: PropsWithChildren): React.JSX.Element {
  useThemeName();
  return <SafeAreaView style={styles.screen}>{children}</SafeAreaView>;
}

const styles = createThemedStyles(() => ({
  screen: {
    backgroundColor: colors.background,
    flex: 1,
  },
}));
