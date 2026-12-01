import { getRandomBytesAsync } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { hmac } from '@noble/hashes/hmac';
import { sha256 } from '@noble/hashes/sha256';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils';

const STORAGE_KEY = 'intern-wallet.security.v1';
// A mobile-friendly work factor; SecureStore also keeps the verifier behind Android Keystore.
const ITERATIONS = 20_000;
const LEGACY_ITERATIONS = 120_000;
const AUTO_LOCK_OPTIONS = [30_000, 60_000, 300_000] as const;

type Verifier = { salt: string; hash: string; iterations?: number; algorithm?: 'sha256-recovery' };
type StoredSecurity = {
  version: 1;
  pin: Verifier;
  recovery: Verifier;
  biometricEnabled: boolean;
  autoLockMs: number;
  failedAttempts: number;
  blockedUntil: number;
};

export type SecurityConfig = {
  enabled: boolean;
  biometricEnabled: boolean;
  autoLockMs: number;
};
export type VerifyResult = { ok: true } | { ok: false; reason: 'invalid' | 'locked' | 'not-enabled'; retryAfterMs: number };
export const autoLockOptions = AUTO_LOCK_OPTIONS;

function validPin(pin: string): boolean { return /^\d{6}$/.test(pin); }
function normalizeRecovery(code: string): string { return code.replace(/[\s-]/g, '').toUpperCase(); }
function equalHex(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return difference === 0;
}
export async function derivePinVerifier(value: string, salt: string, iterations = ITERATIONS): Promise<string> {
  if (!Number.isInteger(iterations) || iterations < 1) throw new Error('Invalid PIN work factor.');
  const password = utf8ToBytes(value);
  const saltBytes = hexToBytes(salt);
  const firstBlock = new Uint8Array(saltBytes.length + 4);
  firstBlock.set(saltBytes);
  firstBlock[firstBlock.length - 1] = 1;
  const keyedHash = hmac.create(sha256, password);
  try {
    let round = keyedHash.clone().update(firstBlock).digest();
    const output = Uint8Array.from(round);
    for (let index = 1; index < iterations; index += 1) {
      round = keyedHash.clone().update(round).digest();
      for (let byte = 0; byte < output.length; byte += 1) output[byte] ^= round[byte];
      // A timer gives React Native a chance to paint and accept touches while deriving.
      if (index % 1024 === 0) await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
    return bytesToHex(output);
  } finally {
    keyedHash.destroy();
    password.fill(0);
  }
}
async function createVerifier(value: string): Promise<Verifier> {
  const salt = bytesToHex(await getRandomBytesAsync(16));
  return { salt, hash: await derivePinVerifier(value, salt, ITERATIONS), iterations: ITERATIONS };
}
function fastHash(value: string, salt: string, purpose: 'recovery' | 'session'): string {
  return bytesToHex(sha256(utf8ToBytes(`${purpose}:${salt}:${value}`)));
}
async function createRecoveryVerifier(value: string): Promise<Verifier> {
  const salt = bytesToHex(await getRandomBytesAsync(16));
  // Recovery codes have 128 random bits, unlike a six-digit PIN.
  return { salt, hash: fastHash(value, salt, 'recovery'), algorithm: 'sha256-recovery' };
}
function retryAfter(attempts: number): number {
  return attempts < 5 ? 0 : Math.min(3_600_000, 30_000 * 2 ** Math.min(attempts - 5, 7));
}

export class SecurityService {
  private sessionPin: { storedHash: string; storedSalt: string; salt: string; hash: string } | null = null;

  private async rememberPin(pin: string, verifier: Verifier): Promise<void> {
    try {
      const salt = bytesToHex(await getRandomBytesAsync(16));
      this.sessionPin = { storedHash: verifier.hash, storedSalt: verifier.salt, salt, hash: fastHash(pin, salt, 'session') };
    } catch {
      // The persisted verifier still works when this optional session shortcut is unavailable.
      this.sessionPin = null;
    }
  }

  private async read(): Promise<StoredSecurity | null> {
    const raw = await SecureStore.getItemAsync(STORAGE_KEY);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object') throw new Error('Security settings could not be read.');
    const config = value as Partial<StoredSecurity>;
    if (config.version !== 1 || !config.pin?.salt || !config.pin.hash || !config.recovery?.salt || !config.recovery.hash || typeof config.autoLockMs !== 'number' || typeof config.failedAttempts !== 'number' || typeof config.blockedUntil !== 'number' || typeof config.biometricEnabled !== 'boolean') {
      throw new Error('Security settings could not be read.');
    }
    return config as StoredSecurity;
  }

  private async save(config: StoredSecurity): Promise<void> {
    await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(config));
  }

  public async getConfig(): Promise<SecurityConfig> {
    const config = await this.read();
    return { enabled: config !== null, biometricEnabled: config?.biometricEnabled ?? false, autoLockMs: config?.autoLockMs ?? 30_000 };
  }

  public async createPin(pin: string): Promise<string> {
    if (!validPin(pin)) throw new Error('Choose exactly 6 digits.');
    if (await this.read()) throw new Error('A PIN is already enabled.');
    const recovery = bytesToHex(await getRandomBytesAsync(16)).toUpperCase();
    const [pinVerifier, recoveryVerifier] = await Promise.all([createVerifier(pin), createRecoveryVerifier(recovery)]);
    await this.save({ version: 1, pin: pinVerifier, recovery: recoveryVerifier, biometricEnabled: false, autoLockMs: 30_000, failedAttempts: 0, blockedUntil: 0 });
    await this.rememberPin(pin, pinVerifier);
    return recovery.match(/.{1,4}/g)?.join('-') ?? recovery;
  }

  private async verify(value: string, kind: 'pin' | 'recovery'): Promise<VerifyResult> {
    const config = await this.read();
    if (!config) return { ok: false, reason: 'not-enabled', retryAfterMs: 0 };
    const now = Date.now();
    if (config.blockedUntil > now) return { ok: false, reason: 'locked', retryAfterMs: config.blockedUntil - now };
    const normalized = kind === 'recovery' ? normalizeRecovery(value) : value;
    const validFormat = kind === 'pin' ? validPin(normalized) : /^[0-9A-F]{32}$/.test(normalized);
    const verifier = config[kind];
    const cachedPin = kind === 'pin' && this.sessionPin?.storedHash === verifier.hash && this.sessionPin.storedSalt === verifier.salt;
    let valid = false;
    if (validFormat) {
      const hash = cachedPin
        ? fastHash(normalized, this.sessionPin!.salt, 'session')
        : kind === 'recovery' && verifier.algorithm === 'sha256-recovery'
          ? fastHash(normalized, verifier.salt, 'recovery')
          : await derivePinVerifier(normalized, verifier.salt, verifier.iterations ?? LEGACY_ITERATIONS);
      valid = equalHex(hash, cachedPin ? this.sessionPin!.hash : verifier.hash);
    }
    if (valid) {
      if (config.failedAttempts || config.blockedUntil) await this.save({ ...config, failedAttempts: 0, blockedUntil: 0 });
      if (kind === 'pin' && !cachedPin) await this.rememberPin(normalized, verifier);
      return { ok: true };
    }
    const failedAttempts = config.failedAttempts + 1;
    const delay = retryAfter(failedAttempts);
    await this.save({ ...config, failedAttempts, blockedUntil: delay ? now + delay : 0 });
    return { ok: false, reason: 'invalid', retryAfterMs: delay };
  }

  public verifyPin(pin: string): Promise<VerifyResult> { return this.verify(pin, 'pin'); }
  public verifyRecoveryCode(code: string): Promise<VerifyResult> { return this.verify(code, 'recovery'); }

  public async getRetryAfterMs(): Promise<number> {
    const config = await this.read();
    return Math.max(0, (config?.blockedUntil ?? 0) - Date.now());
  }

  public async changePin(oldPin: string, newPin: string): Promise<{ result: VerifyResult; recoveryCode?: string }> {
    if (!validPin(newPin)) throw new Error('Choose exactly 6 digits.');
    const result = await this.verifyPin(oldPin);
    if (!result.ok) return { result };
    const config = await this.read();
    if (!config) return { result: { ok: false, reason: 'not-enabled', retryAfterMs: 0 } };
    const recovery = bytesToHex(await getRandomBytesAsync(16)).toUpperCase();
    const [pinVerifier, recoveryVerifier] = await Promise.all([createVerifier(newPin), createRecoveryVerifier(recovery)]);
    await this.save({ ...config, pin: pinVerifier, recovery: recoveryVerifier, failedAttempts: 0, blockedUntil: 0 });
    await this.rememberPin(newPin, pinVerifier);
    return { result: { ok: true }, recoveryCode: recovery.match(/.{1,4}/g)?.join('-') ?? recovery };
  }

  public async resetWithRecovery(code: string, newPin: string): Promise<{ result: VerifyResult; recoveryCode?: string }> {
    if (!validPin(newPin)) throw new Error('Choose exactly 6 digits.');
    const result = await this.verify(code, 'recovery');
    if (!result.ok) return { result };
    const config = await this.read();
    if (!config) return { result: { ok: false, reason: 'not-enabled', retryAfterMs: 0 } };
    const recovery = bytesToHex(await getRandomBytesAsync(16)).toUpperCase();
    const [pinVerifier, recoveryVerifier] = await Promise.all([createVerifier(newPin), createRecoveryVerifier(recovery)]);
    await this.save({ ...config, pin: pinVerifier, recovery: recoveryVerifier, biometricEnabled: false, failedAttempts: 0, blockedUntil: 0 });
    await this.rememberPin(newPin, pinVerifier);
    return { result: { ok: true }, recoveryCode: recovery.match(/.{1,4}/g)?.join('-') ?? recovery };
  }

  public async disablePin(pin: string): Promise<VerifyResult> {
    const result = await this.verifyPin(pin);
    if (result.ok) {
      await SecureStore.deleteItemAsync(STORAGE_KEY);
      this.sessionPin = null;
    }
    return result;
  }

  public async setBiometricEnabled(pin: string, enabled: boolean): Promise<VerifyResult> {
    const result = await this.verifyPin(pin);
    if (!result.ok) return result;
    const config = await this.read();
    if (!config) return { ok: false, reason: 'not-enabled', retryAfterMs: 0 };
    await this.save({ ...config, biometricEnabled: enabled });
    return { ok: true };
  }

  public async setAutoLockMs(milliseconds: number): Promise<void> {
    if (!AUTO_LOCK_OPTIONS.includes(milliseconds as typeof AUTO_LOCK_OPTIONS[number])) throw new Error('Choose a valid lock time.');
    const config = await this.read();
    if (!config) throw new Error('Enable a PIN first.');
    await this.save({ ...config, autoLockMs: milliseconds });
  }
}

export const securityService = new SecurityService();
