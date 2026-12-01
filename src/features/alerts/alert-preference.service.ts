import type { SettingsRepository } from '@/database/repositories/settings.repository';
import { settingKeys } from '@/lib/constants';
import type { AlertPreferences } from './alert.service';

const preferenceKeys = {
  daily: settingKeys.alertDaily,
  monthly: settingKeys.alertMonthly,
  category: settingKeys.alertCategory,
  at80: settingKeys.alertAt80,
  at100: settingKeys.alertAt100,
} as const;

export class NotificationSetupError extends Error {
  public constructor(public readonly cause: unknown) {
    super('Notifications could not be enabled.');
  }
}

export type SaveAlertPreferenceResult =
  | { saved: false; reason: 'permission-denied' }
  | { saved: true; notificationSetupError?: unknown };

export async function saveAlertPreference(
  settings: Pick<SettingsRepository, 'set'>,
  key: keyof AlertPreferences,
  value: boolean,
  requestPermission: () => Promise<boolean>,
  allowUnavailableNotifications: boolean,
): Promise<SaveAlertPreferenceResult> {
  let notificationSetupError: unknown;
  if (value && (key === 'daily' || key === 'monthly' || key === 'category')) {
    try {
      if (!await requestPermission()) return { saved: false, reason: 'permission-denied' };
    } catch (cause) {
      if (!allowUnavailableNotifications) throw new NotificationSetupError(cause);
      notificationSetupError = cause;
    }
  }
  await settings.set(preferenceKeys[key], String(value));
  return { saved: true, notificationSetupError };
}
