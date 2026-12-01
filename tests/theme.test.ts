import { colors } from '@/theme/colors';
import { palettes, themeNames } from '@/theme/palettes';
import { createThemedStyles } from '@/theme/styles';
import { useSettingsStore } from '@/stores/settings.store';

function luminance(hex: string): number {
  const channels = hex.slice(1).match(/.{2}/g)!.map((part) => parseInt(part, 16) / 255);
  const linear = channels.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

describe('appearance themes', () => {
  afterEach(() => useSettingsStore.getState().setTheme('green'));

  it('updates existing colors and styles when the theme changes', () => {
    const styles = createThemedStyles(() => ({ card: { backgroundColor: colors.forest } }));
    expect(colors.forest).toBe('#064E3B');
    expect(styles.card.backgroundColor).toBe('#064E3B');
    useSettingsStore.getState().setTheme('purple');
    expect(colors.forest).toBe('#6D28D9');
    expect(styles.card.backgroundColor).toBe('#6D28D9');
    useSettingsStore.getState().setTheme('blue');
    expect(styles.card.backgroundColor).toBe('#1D4ED8');
    useSettingsStore.getState().setTheme('pink');
    expect(styles.card.backgroundColor).toBe('#BE185D');
  });

  it.each(themeNames)('%s keeps readable white text on its primary color', (name) => {
    const ratio = (luminance('#FFFFFF') + 0.05) / (luminance(palettes[name].forest) + 0.05);
    expect(ratio).toBeGreaterThanOrEqual(4.5);
    const cardRatio = (luminance('#FFFFFF') + 0.05) / (luminance(palettes[name].cardGradientStart) + 0.05);
    expect(cardRatio).toBeGreaterThanOrEqual(4.5);
    expect(palettes[name].income).toBe('#047857');
    expect(palettes[name].expense).toBe('#DC2626');
  });
});
