import { saveAlertPreference } from '@/features/alerts/alert-preference.service';
import { settingKeys } from '@/lib/constants';

describe('saving budget alert preferences', () => {
  it('saves an alert choice when Expo Go notification setup throws', async () => {
    const setupError = new Error('Android notification channel unavailable');
    const set = jest.fn().mockResolvedValue(undefined);
    const requestPermission = jest.fn().mockRejectedValue(setupError);

    await expect(saveAlertPreference({ set }, 'daily', true, requestPermission, true))
      .resolves.toEqual({ saved: true, notificationSetupError: setupError });
    expect(set).toHaveBeenCalledWith(settingKeys.alertDaily, 'true');
  });

  it('does not save an enabled alert when permission is denied', async () => {
    const set = jest.fn();

    await expect(saveAlertPreference({ set }, 'monthly', true, async () => false, true))
      .resolves.toEqual({ saved: false, reason: 'permission-denied' });
    expect(set).not.toHaveBeenCalled();
  });

  it('surfaces notification setup failure in an installed build', async () => {
    const set = jest.fn();
    const setupError = new Error('Notification module unavailable');

    await expect(saveAlertPreference({ set }, 'category', true, async () => { throw setupError; }, false))
      .rejects.toMatchObject({ cause: setupError });
    expect(set).not.toHaveBeenCalled();
  });

  it('saves threshold choices without requesting notification permission', async () => {
    const set = jest.fn().mockResolvedValue(undefined);
    const requestPermission = jest.fn();

    await expect(saveAlertPreference({ set }, 'at80', false, requestPermission, false))
      .resolves.toEqual({ saved: true });
    expect(set).toHaveBeenCalledWith(settingKeys.alertAt80, 'false');
    expect(requestPermission).not.toHaveBeenCalled();
  });

  it('surfaces an actual settings write failure', async () => {
    const databaseError = new Error('database write failed');
    const set = jest.fn().mockRejectedValue(databaseError);

    await expect(saveAlertPreference({ set }, 'daily', true, async () => true, true))
      .rejects.toBe(databaseError);
  });
});
