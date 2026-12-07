import { requireNativeModule } from 'expo';

export interface InstalledApp { label: string; packageName: string }
export type SettingsKind = 'usage' | 'overlay' | 'battery' | 'notifications';

export interface GuardConfig {
  enabled: boolean;
  baseUrl: string;
  wallet: string | null;
  watched: string[];
  limits: { lossUsd: number; streak: number; tradesPerHour: number };
  lockoutUntil: number;
  overrideUntil: number;
  forceTripped: boolean;
}

export interface GuardStatus {
  running: boolean;
  level: 'ok' | 'warn' | 'tripped' | 'unknown';
  lastFetchAt: number;
  error: string | null;
}

interface Native {
  hasUsageAccess(): boolean;
  hasOverlayPermission(): boolean;
  isIgnoringBatteryOptimizations(): boolean;
  openSettings(kind: SettingsKind): void;
  getInstalledApps(): Promise<InstalledApp[]>;
  startGuard(configJson: string): void;
  updateConfig(configJson: string): void;
  stopGuard(): void;
  getGuardStatus(): string;
  goHome(): void;
}

/** Safe stand-in for Expo Go, iOS and tests: the UI still runs, guard features report unavailable. */
const fallback: Native = {
  hasUsageAccess: () => false,
  hasOverlayPermission: () => false,
  isIgnoringBatteryOptimizations: () => false,
  openSettings: () => undefined,
  getInstalledApps: async () => [],
  startGuard: () => undefined,
  updateConfig: () => undefined,
  stopGuard: () => undefined,
  getGuardStatus: () => JSON.stringify({ running: false, level: 'unknown', lastFetchAt: 0, error: null }),
  goHome: () => undefined,
};

let native: Native = fallback;
let available = false;
try {
  native = requireNativeModule<Native>('TiltGuard');
  available = true;
} catch {
  native = fallback;
}

export const tiltGuardAvailable = available;

export const TiltGuard = {
  hasUsageAccess: () => native.hasUsageAccess(),
  hasOverlayPermission: () => native.hasOverlayPermission(),
  isIgnoringBatteryOptimizations: () => native.isIgnoringBatteryOptimizations(),
  openSettings: (kind: SettingsKind) => native.openSettings(kind),
  getInstalledApps: () => native.getInstalledApps(),
  startGuard: (c: GuardConfig) => native.startGuard(JSON.stringify(c)),
  updateConfig: (c: GuardConfig) => native.updateConfig(JSON.stringify(c)),
  stopGuard: () => native.stopGuard(),
  getStatus: (): GuardStatus => JSON.parse(native.getGuardStatus()) as GuardStatus,
  goHome: () => native.goHome(),
};

export default TiltGuard;
