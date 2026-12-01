import { StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';
import { useSettingsStore } from '@/stores/settings.store';
import type { ThemeName } from './palettes';

type NamedStyles = Record<string, ViewStyle | TextStyle | ImageStyle>;

export function createThemedStyles<T extends NamedStyles>(factory: () => T): T {
  const cache = new Map<string, T>();
  return new Proxy({} as T, {
    get(_target, key: string | symbol) {
      const theme = useSettingsStore.getState().theme;
      let styles = cache.get(theme);
      if (!styles) {
        styles = StyleSheet.create(factory());
        cache.set(theme, styles);
      }
      return styles[key as keyof T];
    },
  });
}

export function useThemeName(): ThemeName {
  return useSettingsStore((state) => state.theme);
}
