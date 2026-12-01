import { create } from 'zustand';
import type { ThemeName } from '@/theme/palettes';

type SettingsState = {
  currency: 'MMK';
  setCurrency: (currency: 'MMK') => void;
  theme: ThemeName;
  setTheme: (theme: ThemeName) => void;
};

// This store only holds transient UI preferences. Durable settings belong in SQLite.
export const useSettingsStore = create<SettingsState>((set) => ({
  currency: 'MMK',
  setCurrency: (currency) => set({ currency }),
  theme: 'green',
  setTheme: (theme) => set({ theme }),
}));
