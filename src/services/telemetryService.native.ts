import { NativeModules, TurboModuleRegistry } from 'react-native';

export type TelemetryParams = Record<string, string | number | boolean | undefined>;

type RNFBAnalyticsMod = typeof import('@react-native-firebase/analytics');
let cachedMod: RNFBAnalyticsMod | null | undefined;
let cachedInstance: ReturnType<RNFBAnalyticsMod['getAnalytics']> | null | undefined;

function hasNativeRNFB(): boolean {
  try {
    // Check both TurboModule and legacy NativeModules so older dev clients without RNFB never crash.
    const turboApp = typeof TurboModuleRegistry?.get === 'function' ? TurboModuleRegistry.get('RNFBAppModule') : null;
    const turboAnalytics =
      typeof TurboModuleRegistry?.get === 'function' ? TurboModuleRegistry.get('NativeRNFBTurboAnalytics') : null;
    return Boolean(turboApp || turboAnalytics || NativeModules?.RNFBAppModule || NativeModules?.RNFBAnalyticsModule);
  } catch {
    return false;
  }
}

function getNativeAnalytics(): {
  mod: RNFBAnalyticsMod;
  instance: ReturnType<RNFBAnalyticsMod['getAnalytics']>;
} | null {
  if (cachedInstance !== undefined && cachedMod) {
    return cachedInstance ? { mod: cachedMod, instance: cachedInstance } : null;
  }
  if (!hasNativeRNFB()) {
    cachedInstance = null;
    return null;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@react-native-firebase/analytics') as RNFBAnalyticsMod;
    const instance = mod.getAnalytics();
    cachedMod = mod;
    cachedInstance = instance;
    return { mod, instance };
  } catch {
    cachedInstance = null;
    return null;
  }
}

function sanitizeParams(params?: TelemetryParams): Record<string, string | number | boolean> {
  const clean: Record<string, string | number | boolean> = {};
  if (!params) return clean;
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined) continue;
    clean[k] = typeof v === 'string' ? v.slice(0, 100) : v;
  }
  return clean;
}

/**
 * Record a screen view on Android/iOS (queued locally by Firebase Analytics when offline).
 */
export function trackScreenView(screenName: string, screenClass?: string): void {
  try {
    const ctx = getNativeAnalytics();
    if (!ctx) return;
    void ctx.mod
      .logScreenView(ctx.instance, {
        screen_name: screenName,
        screen_class: screenClass || screenName,
      })
      .catch(() => {});
  } catch {
    // Best-effort only.
  }
}

/**
 * Record a custom app event (non-PII categorical/count metadata only).
 */
export function trackEvent(name: string, params?: TelemetryParams): void {
  try {
    const ctx = getNativeAnalytics();
    if (!ctx) return;
    ctx.mod.logEvent(ctx.instance, name as any, sanitizeParams(params));
  } catch {
    // Best-effort only.
  }
}

/**
 * Sync non-PII user segmentation properties (e.g. app_language, theme_mode, auth_mode).
 */
export function setTelemetryUserProperties(props: Record<string, string | null | undefined>): void {
  try {
    const ctx = getNativeAnalytics();
    if (!ctx) return;
    const clean: Record<string, string | null> = {};
    for (const [k, v] of Object.entries(props)) {
      if (v !== undefined) clean[k] = v === null ? null : v.slice(0, 36);
    }
    void ctx.mod.setUserProperties(ctx.instance, clean).catch(() => {});
  } catch {
    // Best-effort only.
  }
}

/**
 * Associate an opaque Firebase UID (never email/phone) or clear on sign-out.
 */
export function setTelemetryUserId(uid: string | null): void {
  try {
    const ctx = getNativeAnalytics();
    if (!ctx) return;
    void ctx.mod.setUserId(ctx.instance, uid).catch(() => {});
  } catch {
    // Best-effort only.
  }
}
