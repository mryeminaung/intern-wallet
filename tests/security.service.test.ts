import * as SecureStore from 'expo-secure-store';
import { pbkdf2 } from '@noble/hashes/pbkdf2';
import { sha256 } from '@noble/hashes/sha256';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils';
import { derivePinVerifier, SecurityService } from '@/features/security/security.service';

const mockStored = new Map<string, string>();
let mockRandomCounter = 0;

jest.mock('expo-crypto', () => ({
  getRandomBytesAsync: jest.fn(async (count: number) => {
    mockRandomCounter += 1;
    return Uint8Array.from({ length: count }, (_, index) => (index + mockRandomCounter) % 256);
  }),
}));

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (key: string) => mockStored.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => { mockStored.set(key, value); }),
  deleteItemAsync: jest.fn(async (key: string) => { mockStored.delete(key); }),
}));

describe('SecurityService', () => {
  jest.setTimeout(30_000);
  let service: SecurityService;
  beforeEach(() => { mockStored.clear(); mockRandomCounter = 0; jest.clearAllMocks(); service = new SecurityService(); });

  it('derives the standard PBKDF2-HMAC-SHA256 result while yielding to the UI', async () => {
    const salt = '00112233445566778899aabbccddeeff';
    const expected = bytesToHex(pbkdf2(sha256, '246810', hexToBytes(salt), { c: 1025, dkLen: 32 }));
    let timerFired = false;
    setTimeout(() => { timerFired = true; }, 0);
    expect(await derivePinVerifier('246810', salt, 1025)).toBe(expected);
    expect(timerFired).toBe(true);
  });

  it('stores no plaintext PIN or recovery code and verifies both', async () => {
    const recovery = await service.createPin('246810');
    const saved = [...mockStored.values()][0];
    expect(saved).not.toContain('246810');
    expect(saved).not.toContain(recovery.replaceAll('-', ''));
    expect(JSON.parse(saved).pin.iterations).toBe(20_000);
    expect(JSON.parse(saved).recovery.algorithm).toBe('sha256-recovery');
    expect(await service.verifyPin('246810')).toEqual({ ok: true });
    expect(await new SecurityService().verifyPin('246810')).toEqual({ ok: true });
    expect(await service.verifyPin('111111')).toMatchObject({ ok: false, reason: 'invalid' });
    const reset = await service.resetWithRecovery(recovery, '135790');
    expect(reset.result).toEqual({ ok: true });
    expect(await service.verifyPin('135790')).toEqual({ ok: true });
    expect(await service.verifyPin('246810')).toMatchObject({ ok: false, reason: 'invalid' });
    expect(await service.resetWithRecovery(recovery, '123456')).toMatchObject({ result: { ok: false, reason: 'invalid' } });
  });

  it('still verifies PINs saved with the earlier work factor', async () => {
    const salt = '00112233445566778899aabbccddeeff';
    const hash = await derivePinVerifier('246810', salt, 120_000);
    mockStored.set('intern-wallet.security.v1', JSON.stringify({ version: 1, pin: { salt, hash }, recovery: { salt, hash }, biometricEnabled: false, autoLockMs: 30_000, failedAttempts: 0, blockedUntil: 0 }));
    expect(await service.verifyPin('246810')).toEqual({ ok: true });
  });

  it('still verifies older recovery codes protected with PBKDF2', async () => {
    const salt = '00112233445566778899aabbccddeeff';
    const recovery = '00112233445566778899AABBCCDDEEFF';
    const hash = await derivePinVerifier(recovery, salt, 100);
    mockStored.set('intern-wallet.security.v1', JSON.stringify({ version: 1, pin: { salt, hash }, recovery: { salt, hash, iterations: 100 }, biometricEnabled: false, autoLockMs: 30_000, failedAttempts: 0, blockedUntil: 0 }));
    expect(await service.verifyRecoveryCode(recovery)).toEqual({ ok: true });
  });

  it('persists a cooldown after five wrong PINs', async () => {
    await service.createPin('246810');
    for (let index = 0; index < 4; index += 1) {
      expect(await service.verifyPin('000000')).toMatchObject({ ok: false, reason: 'invalid', retryAfterMs: 0 });
    }
    expect(await service.verifyPin('000000')).toMatchObject({ ok: false, reason: 'invalid', retryAfterMs: 30_000 });
    expect(await new SecurityService().verifyPin('246810')).toMatchObject({ ok: false, reason: 'locked' });
  });

  it('requires the old PIN before disabling protection', async () => {
    await service.createPin('246810');
    expect(await service.disablePin('000000')).toMatchObject({ ok: false, reason: 'invalid' });
    expect((await service.getConfig()).enabled).toBe(true);
    expect(await service.disablePin('246810')).toEqual({ ok: true });
    expect((await service.getConfig()).enabled).toBe(false);
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
  });

  it('rotates recovery when changing the PIN', async () => {
    const oldRecovery = await service.createPin('246810');
    expect((await service.changePin('000000', '135790')).result).toMatchObject({ ok: false, reason: 'invalid' });
    const changed = await service.changePin('246810', '135790');
    expect(changed.result).toEqual({ ok: true });
    expect(changed.recoveryCode).not.toBe(oldRecovery);
    expect(await service.verifyPin('135790')).toEqual({ ok: true });
    expect(await service.verifyPin('246810')).toMatchObject({ ok: false, reason: 'invalid' });
    expect(await service.verifyRecoveryCode(oldRecovery)).toMatchObject({ ok: false, reason: 'invalid' });
  });
});
