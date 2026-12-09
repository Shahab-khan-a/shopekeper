/**
 * DEV-ONLY 1.3× font-scale shim (design programme, R9 stress testing).
 *
 * When the env flag EXPO_PUBLIC_FONT_SCALE_13=1 is set at build/export time,
 * this module wraps StyleSheet.create so every numeric fontSize and
 * lineHeight in created styles is multiplied by 1.3 — simulating Android's
 * largest-font setting in a web export without an emulator.
 *
 * Default OFF: with the flag unset the module does nothing at all and
 * production behaviour is byte-identical. Import it FIRST in the app entry
 * (src/app/_layout.tsx) so the wrap is installed before any screen module
 * evaluates its StyleSheet.create calls.
 *
 * Known limit: styles written inline in JSX (style={{ fontSize: 12 }}) do
 * not pass through StyleSheet.create and are NOT scaled by this shim.
 */
import { StyleSheet } from 'react-native';

const SCALE = process.env.EXPO_PUBLIC_FONT_SCALE_13 === '1' ? 1.3 : 1;

if (SCALE !== 1) {
  const originalCreate = StyleSheet.create.bind(StyleSheet);
  const scaleValue = (v: number) => Math.round(v * SCALE * 10) / 10;
  (StyleSheet as unknown as { create: typeof StyleSheet.create }).create = ((
    styles: Record<string, Record<string, unknown>>,
  ) => {
    const scaled: Record<string, Record<string, unknown>> = {};
    for (const key of Object.keys(styles)) {
      const style = styles[key];
      if (style && typeof style === 'object') {
        const copy: Record<string, unknown> = { ...style };
        if (typeof copy.fontSize === 'number') copy.fontSize = scaleValue(copy.fontSize);
        if (typeof copy.lineHeight === 'number') copy.lineHeight = scaleValue(copy.lineHeight);
        scaled[key] = copy;
      } else {
        scaled[key] = style;
      }
    }
    return originalCreate(scaled as never);
  }) as typeof StyleSheet.create;
}

export {};
