import { useSettingsStore } from '@/stores/settings.store';
import { palettes, type ThemeColors } from './palettes';

// Existing color keys follow the selected palette at render time.
export const colors: ThemeColors = new Proxy(palettes.green as ThemeColors, {
  get(target, key: string | symbol) {
    if (typeof key !== 'string') return Reflect.get(target, key);
    return palettes[useSettingsStore.getState().theme][key as keyof ThemeColors];
  },
});
