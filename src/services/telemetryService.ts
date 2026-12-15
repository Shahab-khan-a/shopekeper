import { app } from '@/config/firebase';

export type TelemetryParams = Record<string, string | number | boolean | undefined>;

let webAnalyticsPromise: Promise<import('firebase/analytics').Analytics | null> | null = null;

function sanitizeParams(params?: TelemetryParams): Record<string, string | number | boolean> | undefined {
  if (!params) return undefined;
  const clean: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined) continue;
    clean[k] = typeof v === 'string' ? v.slice(0, 100) : v;
  }
  return clean;
}

async function getWebAnalytics(): Promise<import('firebase/analytics').Analytics | null> {
  if (typeof window === 'undefined') return null;
  if (!webAnalyticsPromise) {
    webAnalyticsPromise = (async () => {
      try {
        const analyticsMod = await import('firebase/analytics');
        const supported = await analyticsMod.isSupported();
        if (!supported) return null;
        return analyticsMod.getAnalytics(app);
      } catch {
        return null;
      }
    })();
  }
  return webAnalyticsPromise;
}

/**
 * Record a screen transition without blocking UI or throwing offline/browser errors.
 */
export function trackScreenView(screenName: string, screenClass?: string): void {
  void (async () => {
    try {
      const instance = await getWebAnalytics();
      if (!instance) return;
      const { logEvent } = await import('firebase/analytics');
      logEvent(instance, 'screen_view', {
        firebase_screen: screenName,
        firebase_screen_class: screenClass || screenName,
      });
    } catch {
      // Telemetry is strictly best-effort and must never interrupt app workflows.
    }
  })();
}

/**
 * Record a custom app event (non-PII categorical/count metadata only).
 */
export function trackEvent(name: string, params?: TelemetryParams): void {
  void (async () => {
    try {
      const instance = await getWebAnalytics();
      if (!instance) return;
      const { logEvent } = await import('firebase/analytics');
      logEvent(instance, name as any, sanitizeParams(params));
    } catch {
      // Best-effort only.
    }
  })();
}

/**
 * Sync non-PII user segmentation properties (e.g. app_language, theme_mode, auth_mode).
 */
export function setTelemetryUserProperties(props: Record<string, string | null | undefined>): void {
  void (async () => {
    try {
      const instance = await getWebAnalytics();
      if (!instance) return;
      const { setUserProperties } = await import('firebase/analytics');
      const clean: Record<string, string | null> = {};
      for (const [k, v] of Object.entries(props)) {
        if (v !== undefined) clean[k] = v === null ? null : v.slice(0, 36);
      }
      setUserProperties(instance, clean);
    } catch {
      // Best-effort only.
    }
  })();
}

/**
 * Associate an opaque Firebase UID (never email/phone) or clear on sign-out.
 */
export function setTelemetryUserId(uid: string | null): void {
  void (async () => {
    try {
      const instance = await getWebAnalytics();
      if (!instance) return;
      const { setUserId } = await import('firebase/analytics');
      setUserId(instance, uid);
    } catch {
      // Best-effort only.
    }
  })();
}
