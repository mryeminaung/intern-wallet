import { createContext, useCallback, useContext, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { AppState, Platform, View } from 'react-native';
import * as ScreenCapture from 'expo-screen-capture';
import { securityService, type SecurityConfig } from './security.service';
import { LockOverlay } from './components/LockOverlay';

type SecurityStatus = 'loading' | 'error' | 'locked' | 'unlocked';
type SecurityContextValue = {
  config: SecurityConfig;
  status: SecurityStatus;
  refresh: () => Promise<void>;
  lock: () => void;
  unlock: () => void;
};

const SecurityContext = createContext<SecurityContextValue | null>(null);
const initialConfig: SecurityConfig = { enabled: false, biometricEnabled: false, autoLockMs: 30_000 };

export function useSecurity(): SecurityContextValue {
  const value = useContext(SecurityContext);
  if (!value) throw new Error('SecurityProvider is missing.');
  return value;
}

export function SecurityProvider({ children }: PropsWithChildren): React.JSX.Element {
  const [config, setConfig] = useState<SecurityConfig>(initialConfig);
  const [status, setStatus] = useState<SecurityStatus>('loading');
  const lastActivity = useRef(Date.now());
  const backgroundAt = useRef<number | null>(null);

  const refresh = useCallback(async (): Promise<void> => {
    try {
      const next = await securityService.getConfig();
      setConfig(next);
      setStatus((current) => !next.enabled ? 'unlocked' : current === 'loading' || current === 'error' ? 'locked' : current);
      lastActivity.current = Date.now();
    } catch {
      setStatus('error');
    }
  }, []);
  const lock = useCallback((): void => { if (config.enabled) setStatus('locked'); }, [config.enabled]);
  const unlock = useCallback((): void => { lastActivity.current = Date.now(); setStatus('unlocked'); }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  useEffect(() => {
    if (!config.enabled || status !== 'unlocked') return;
    const interval = setInterval(() => {
      if (Date.now() - lastActivity.current >= config.autoLockMs) setStatus('locked');
    }, 1000);
    const background = AppState.addEventListener('change', (next) => {
      if (next !== 'active') {
        backgroundAt.current ??= Date.now();
      } else {
        if (backgroundAt.current && Date.now() - backgroundAt.current >= config.autoLockMs) setStatus('locked');
        backgroundAt.current = null;
      }
    });
    const blur = Platform.OS === 'android' ? AppState.addEventListener('blur', () => { backgroundAt.current ??= Date.now(); }) : null;
    const focus = Platform.OS === 'android' ? AppState.addEventListener('focus', () => {
      if (backgroundAt.current && Date.now() - backgroundAt.current >= config.autoLockMs) setStatus('locked');
      backgroundAt.current = null;
    }) : null;
    return () => { clearInterval(interval); background.remove(); blur?.remove(); focus?.remove(); };
  }, [config.autoLockMs, config.enabled, status]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    if (config.enabled) void ScreenCapture.preventScreenCaptureAsync('wallet-pin').catch(() => undefined);
    else void ScreenCapture.allowScreenCaptureAsync('wallet-pin').catch(() => undefined);
  }, [config.enabled]);

  return <SecurityContext.Provider value={{ config, status, refresh, lock, unlock }}>
    <View onStartShouldSetResponderCapture={() => { if (status === 'unlocked') lastActivity.current = Date.now(); return false; }} style={{ flex: 1 }}>
      {children}
      {status !== 'unlocked' ? <LockOverlay /> : null}
    </View>
  </SecurityContext.Provider>;
}
