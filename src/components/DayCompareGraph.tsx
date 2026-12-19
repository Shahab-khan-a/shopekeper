import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Defs, Line, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Sale } from '@/types';
import { useShop } from '@/context/ShopContext';
import type { Language, TranslationKey } from '@/constants/translations';

/**
 * DayCompareGraph — Option A: Rounded Bar Chart for the Home screen.
 * Built with existing react-native-svg (zero extra packages).
 * Three instant 1-tap views: Daily / Weekly / Monthly.
 * Shows clean horizontal gridlines, nice rounded Y-axis labels, paired/layered
 * rounded bars (Today vs Yesterday), peak/selection highlighting, and an
 * effortless floating tooltip on tap.
 */

interface DayCompareGraphProps {
  sales: Sale[];
  businessHours?: string; // e.g. "09:00 AM - 10:00 PM"
  darkMode: boolean;
}

type Mode = 'daily' | 'weekly' | 'monthly';
const MODES: Mode[] = ['daily', 'weekly', 'monthly'];

const PLOT_H = 132;
const TOP_PAD = 12;
const BOTTOM_PAD = 4;
const Y_AXIS_W = 38;
const LABEL_H = 20;
const POPUP_W = 152;
const DAY = 86400000;

const fmtRs = (n: number) => `Rs. ${Math.round(n).toLocaleString('en-US')}`;

function fmtCompactY(n: number): string {
  if (n <= 0) return '0';
  if (n >= 100000) return `${(n / 1000).toFixed(0)}k`;
  if (n >= 1000) {
    const k = n / 1000;
    return Number.isInteger(k) ? `${k}k` : `${k.toFixed(1)}k`;
  }
  return `${Math.round(n)}`;
}

function niceCeil(maxVal: number): number {
  if (maxVal <= 0) return 1000;
  const pow = Math.pow(10, Math.floor(Math.log10(maxVal)));
  const frac = maxVal / pow;
  if (frac <= 1) return 1 * pow;
  if (frac <= 1.5) return 1.5 * pow;
  if (frac <= 2) return 2 * pow;
  if (frac <= 2.5) return 2.5 * pow;
  if (frac <= 5) return 5 * pow;
  if (frac <= 7.5) return 7.5 * pow;
  return 10 * pow;
}

function fmtHour(h24: number): string {
  const h = ((h24 + 24) % 24 + 24) % 24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${suffix}`;
}

function parseWindow(businessHours?: string): { open: number; close: number } {
  if (businessHours) {
    const matches = [...businessHours.matchAll(/(\d{1,2})(?::\d{2})?\s*(AM|PM)/gi)];
    if (matches.length >= 2) {
      const to24 = (m: RegExpMatchArray) => {
        let h = parseInt(m[1], 10) % 12;
        if (/pm/i.test(m[2])) h += 12;
        return h;
      };
      const open = to24(matches[0]);
      let close = to24(matches[1]);
      if (close <= open) close += 24;
      return { open, close };
    }
  }
  return { open: 9, close: 21 };
}

interface Bucket {
  title: string;
  short: string;
  cur: number;
  prev: number;
}
interface ModeData {
  buckets: Bucket[];
  curName: string;
  prevName: string;
  curTotal: number;
  prevTotal: number;
  labelEvery: number;
}

function buildModes(
  sales: Sale[],
  businessHours: string | undefined,
  language: Language,
  tr: (key: TranslationKey) => string
): Record<Mode, ModeData> {
  const isUrdu = language === 'ur';
  const locale = isUrdu ? 'ur-PK' : 'en-US';
  const valid = sales.filter((s) => s.status !== 'refunded' && s.status !== 'cancelled');
  const amountOf = (s: Sale) => s.grandTotal ?? s.total ?? 0;

  const startToday = new Date();
  startToday.setHours(0, 0, 0, 0);
  const t0 = startToday.getTime();

  const sumDay = (dayStart: number) => {
    let sum = 0;
    for (const s of valid) {
      const t = new Date(s.date).getTime();
      if (t >= dayStart && t < dayStart + DAY) sum += amountOf(s);
    }
    return sum;
  };

  // Daily: hourly buckets across opening hours
  const { open, close } = parseWindow(businessHours);
  const span = Math.max(6, Math.min(16, close - open));
  const dailyBuckets: Bucket[] = [];
  for (let i = 0; i < span; i++) {
    const h = (open + i) % 24;
    let cur = 0;
    let prev = 0;
    for (const s of valid) {
      const d = new Date(s.date);
      const t = d.getTime();
      if (Number.isNaN(t) || d.getHours() !== h) continue;
      if (t >= t0 && t < t0 + DAY) cur += amountOf(s);
      else if (t >= t0 - DAY && t < t0) prev += amountOf(s);
    }
    dailyBuckets.push({
      title: `${fmtHour(h)} – ${fmtHour((h + 1) % 24)}`,
      short: fmtHour(h),
      cur,
      prev,
    });
  }

  // Weekly: last 7 days vs prior 7 days
  const weeklyBuckets: Bucket[] = [];
  let wCur = 0;
  let wPrev = 0;
  for (let back = 6; back >= 0; back--) {
    const dayStart = t0 - back * DAY;
    const cur = sumDay(dayStart);
    const prev = sumDay(dayStart - 7 * DAY);
    wCur += cur;
    wPrev += prev;
    const d = new Date(dayStart);
    weeklyBuckets.push({
      title: d.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'short' }),
      short: isUrdu
        ? d.toLocaleDateString(locale, { weekday: 'short' })
        : d.toLocaleDateString(locale, { weekday: 'short' }).slice(0, 3),
      cur,
      prev,
    });
  }

  // Monthly: month-to-date vs same days last month
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const todayDate = now.getDate();
  const monthlyBuckets: Bucket[] = [];
  let mCur = 0;
  let mPrev = 0;
  for (let dnum = 1; dnum <= todayDate; dnum++) {
    const cur = sumDay(new Date(y, m, dnum).getTime());
    const prevDate = new Date(y, m - 1, dnum);
    const prev = prevDate.getDate() === dnum ? sumDay(prevDate.getTime()) : 0;
    mCur += cur;
    mPrev += prev;
    monthlyBuckets.push({
      title: new Date(y, m, dnum).toLocaleDateString(locale, { day: 'numeric', month: 'long' }),
      short: `${dnum}`,
      cur,
      prev,
    });
  }

  return {
    daily: {
      buckets: dailyBuckets,
      curName: tr('graphToday'),
      prevName: tr('graphYesterday'),
      curTotal: sumDay(t0),
      prevTotal: sumDay(t0 - DAY),
      labelEvery: span > 10 ? 3 : 2,
    },
    weekly: {
      buckets: weeklyBuckets,
      curName: tr('graphThisWeek'),
      prevName: tr('graphLastWeek'),
      curTotal: wCur,
      prevTotal: wPrev,
      labelEvery: 1,
    },
    monthly: {
      buckets: monthlyBuckets,
      curName: tr('graphThisMonth'),
      prevName: tr('graphLastMonth'),
      curTotal: mCur,
      prevTotal: mPrev,
      labelEvery: todayDate > 18 ? 5 : 4,
    },
  };
}

export const DayCompareGraph: React.FC<DayCompareGraphProps> = ({
  sales,
  businessHours,
  darkMode,
}) => {
  const { t, language } = useShop();
  const [width, setWidth] = useState(0);
  const [mode, setMode] = useState<Mode>('daily');
  const [selected, setSelected] = useState<number | null>(null);

  const ink = darkMode ? '#F8FAFC' : '#0F172A';
  const muted = darkMode ? '#94A3B8' : '#64748B';
  const emerald = darkMode ? '#34D399' : '#059669';
  const emeraldTop = darkMode ? '#6EE7B7' : '#10B981';
  const prevBarColor = darkMode ? '#334155' : '#CBD5E1';
  const gridColor = darkMode ? 'rgba(148,163,184,0.16)' : '#E2E8F0';
  const trackColor = darkMode ? 'rgba(148,163,184,0.14)' : '#F1F5F9';
  const segBg = darkMode ? '#1E293B' : '#F1F5F9';
  const segActiveBg = darkMode ? '#0F172A' : '#FFFFFF';
  const popupBg = darkMode ? '#0F172A' : '#0F172A';

  const modes = useMemo(
    () => buildModes(sales, businessHours, language, t),
    [sales, businessHours, language, t]
  );
  const data = modes[mode];
  const n = data.buckets.length;
  const rawMax = Math.max(0, ...data.buckets.map((b) => Math.max(b.cur, b.prev)));
  const yMax = niceCeil(rawMax);
  const hasAnyData = rawMax > 0;

  // Smooth bar reveal on mode switch
  const revealAnim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    setSelected(null);
    revealAnim.setValue(0.35);
    Animated.timing(revealAnim, {
      toValue: 1,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [mode, revealAnim]);

  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w !== width) setWidth(w);
  };

  const chartW = Math.max(0, width - Y_AXIS_W);
  const usableH = PLOT_H - TOP_PAD - BOTTOM_PAD;
  const slotW = n > 0 ? chartW / n : 0;
  const paired = mode === 'weekly';
  const baselineY = PLOT_H - BOTTOM_PAD;

  const barH = (val: number) => {
    if (val <= 0) return 0;
    return Math.max(5, (val / yMax) * usableH);
  };

  const barWidth = paired
    ? Math.max(6, Math.min(16, slotW * 0.34))
    : Math.max(4, Math.min(20, slotW * 0.56));
  const barRadius = Math.min(5, barWidth / 2);

  const deltaPct =
    data.prevTotal > 0 ? Math.round(((data.curTotal - data.prevTotal) / data.prevTotal) * 100) : null;

  const selBucket = selected !== null ? data.buckets[selected] : null;
  const selCenterX = selected !== null ? Y_AXIS_W + slotW * selected + slotW / 2 : 0;
  const selTopY =
    selBucket !== null
      ? baselineY - Math.max(barH(selBucket.cur), barH(selBucket.prev), 8)
      : 0;
  const popupLeft = Math.max(0, Math.min(width - POPUP_W, selCenterX - POPUP_W / 2));

  const modeLabel = (md: Mode) =>
    md === 'daily' ? t('graphDaily') : md === 'weekly' ? t('graphWeekly') : t('graphMonthly');

  const yTicks = [1, 0.5, 0];

  return (
    <View>
      {/* Top row: 1-tap segmented mode switcher + delta badge */}
      <View style={styles.headerRow}>
        <View style={[styles.segTrack, { backgroundColor: segBg }]}>
          {MODES.map((md) => {
            const active = md === mode;
            return (
              <Pressable
                key={md}
                onPress={() => setMode(md)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[
                  styles.segPill,
                  active && [styles.segPillActive, { backgroundColor: segActiveBg }],
                ]}>
                <Text
                  style={[
                    styles.segText,
                    { color: active ? ink : muted },
                    active && styles.segTextActive,
                  ]}>
                  {modeLabel(md)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {deltaPct !== null ? (
          <View
            style={[
              styles.chip,
              {
                backgroundColor:
                  deltaPct >= 0
                    ? darkMode
                      ? 'rgba(16,185,129,0.18)'
                      : '#ECFDF5'
                    : darkMode
                      ? 'rgba(239,68,68,0.18)'
                      : '#FEF2F2',
              },
            ]}>
            <Text style={[styles.chipText, { color: deltaPct >= 0 ? emerald : '#DC2626' }]}>
              {deltaPct >= 0 ? '▲' : '▼'} {Math.abs(deltaPct)}%
            </Text>
          </View>
        ) : (
          <Text style={[styles.noPrev, { color: muted }]} numberOfLines={1}>
            {t('graphNoEarlierData')}
          </Text>
        )}
      </View>

      {/* Period totals summary */}
      <View style={styles.totalsRow}>
        <View style={styles.totalItem}>
          <View style={[styles.legendDot, { backgroundColor: emerald }]} />
          <Text style={[styles.totalsText, { color: muted }]}>
            {data.curName}:{' '}
            <Text style={[styles.totalsVal, { color: ink }]}>{fmtRs(data.curTotal)}</Text>
          </Text>
        </View>
        <View style={styles.totalItem}>
          <View style={[styles.legendDot, { backgroundColor: prevBarColor }]} />
          <Text style={[styles.totalsText, { color: muted }]}>
            {data.prevName}:{' '}
            <Text style={[styles.totalsVal, { color: muted }]}>{fmtRs(data.prevTotal)}</Text>
          </Text>
        </View>
      </View>

      {/* Bar chart plot */}
      <View style={{ height: PLOT_H + LABEL_H }} onLayout={onLayout}>
        {width > 0 && (
          <>
            {/* Y-axis labels */}
            {yTicks.map((frac) => {
              const y = TOP_PAD + (1 - frac) * usableH;
              return (
                <Text
                  key={`yl-${frac}`}
                  style={[styles.yLabel, { color: muted, top: y - 7 }]}
                  numberOfLines={1}>
                  {fmtCompactY(hasAnyData ? yMax * frac : frac * 1000)}
                </Text>
              );
            })}

            {/* SVG gridlines + rounded bars */}
            <Animated.View
              style={[
                styles.plotSvgWrap,
                {
                  left: Y_AXIS_W,
                  width: chartW,
                  height: PLOT_H,
                  opacity: revealAnim,
                },
              ]}>
              <Svg width={chartW} height={PLOT_H}>
                <Defs>
                  <LinearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={emeraldTop} stopOpacity={1} />
                    <Stop offset="1" stopColor={emerald} stopOpacity={0.92} />
                  </LinearGradient>
                </Defs>

                {/* Horizontal dashed gridlines */}
                {yTicks.map((frac) => {
                  const y = TOP_PAD + (1 - frac) * usableH;
                  return (
                    <Line
                      key={`gl-${frac}`}
                      x1={0}
                      y1={y}
                      x2={chartW}
                      y2={y}
                      stroke={gridColor}
                      strokeWidth={1}
                      strokeDasharray={frac === 0 ? undefined : '4 4'}
                    />
                  );
                })}

                {/* Bars */}
                {data.buckets.map((b, i) => {
                  const cx = slotW * i + slotW / 2;
                  const dimmed = selected !== null && selected !== i;
                  const isSel = selected === i;
                  const ch = barH(b.cur);
                  const ph = barH(b.prev);

                  if (paired) {
                    const pairGap = 2;
                    const px = cx - pairGap / 2 - barWidth;
                    const bx = cx + pairGap / 2;
                    return (
                      <React.Fragment key={`b-${i}`}>
                        {/* Subtle selection highlight column */}
                        {isSel && (
                          <Rect
                            x={slotW * i + 2}
                            y={TOP_PAD - 2}
                            width={Math.max(0, slotW - 4)}
                            height={usableH + 4}
                            rx={8}
                            fill={darkMode ? 'rgba(52,211,153,0.10)' : 'rgba(5,150,105,0.07)'}
                          />
                        )}
                        {/* Previous bar */}
                        <Rect
                          x={px}
                          y={ph > 0 ? baselineY - ph : baselineY - 4}
                          width={barWidth}
                          height={ph > 0 ? ph : 4}
                          rx={barRadius}
                          fill={ph > 0 ? prevBarColor : trackColor}
                          opacity={dimmed ? 0.4 : 0.9}
                        />
                        {/* Current bar */}
                        <Rect
                          x={bx}
                          y={ch > 0 ? baselineY - ch : baselineY - 4}
                          width={barWidth}
                          height={ch > 0 ? ch : 4}
                          rx={barRadius}
                          fill={ch > 0 ? 'url(#barGrad)' : trackColor}
                          opacity={dimmed ? 0.4 : 1}
                        />
                      </React.Fragment>
                    );
                  }

                  // Layered single-slot bars (clean & roomy for Daily / Monthly)
                  const bx = cx - barWidth / 2;
                  const prevW = barWidth * 1.15;
                  return (
                    <React.Fragment key={`b-${i}`}>
                      {isSel && (
                        <Rect
                          x={slotW * i + 1}
                          y={TOP_PAD - 2}
                          width={Math.max(0, slotW - 2)}
                          height={usableH + 4}
                          rx={6}
                          fill={darkMode ? 'rgba(52,211,153,0.10)' : 'rgba(5,150,105,0.07)'}
                        />
                      )}
                      {ph > 0 && (
                        <Rect
                          x={cx - prevW / 2}
                          y={baselineY - ph}
                          width={prevW}
                          height={ph}
                          rx={barRadius}
                          fill={prevBarColor}
                          opacity={dimmed ? 0.28 : 0.55}
                        />
                      )}
                      <Rect
                        x={bx}
                        y={ch > 0 ? baselineY - ch : baselineY - 4}
                        width={barWidth}
                        height={ch > 0 ? ch : 4}
                        rx={barRadius}
                        fill={ch > 0 ? 'url(#barGrad)' : trackColor}
                        opacity={dimmed ? 0.35 : 1}
                      />
                    </React.Fragment>
                  );
                })}
              </Svg>
            </Animated.View>

            {/* Full-height invisible tap targets per bucket */}
            <View style={[styles.hitRow, { left: Y_AXIS_W, width: chartW, height: PLOT_H }]}>
              {data.buckets.map((b, i) => (
                <Pressable
                  key={`hit-${i}`}
                  onPress={() => setSelected(selected === i ? null : i)}
                  style={{ flex: 1, height: '100%' }}
                  accessibilityRole="button"
                  accessibilityLabel={`${b.title}: ${fmtRs(b.cur)}`}
                />
              ))}
            </View>

            {/* X-axis labels */}
            {data.buckets.map((b, i) => {
              if (i % data.labelEvery !== 0 && i !== n - 1) return null;
              const cx = Y_AXIS_W + slotW * i + slotW / 2;
              return (
                <Text
                  key={`xl-${i}`}
                  style={[
                    styles.xLabel,
                    {
                      color: selected === i ? emerald : muted,
                      fontWeight: selected === i ? '800' : '600',
                      left: Math.max(Y_AXIS_W - 6, Math.min(width - 36, cx - 18)),
                      top: PLOT_H + 3,
                    },
                  ]}
                  numberOfLines={1}>
                  {b.short}
                </Text>
              );
            })}

            {/* Floating tooltip card */}
            {selBucket && selected !== null && (
              <View
                pointerEvents="none"
                style={[
                  styles.popup,
                  {
                    backgroundColor: popupBg,
                    width: POPUP_W,
                    left: popupLeft,
                    top: Math.max(0, Math.min(PLOT_H - 64, selTopY - 68)),
                  },
                ]}>
                <Text style={styles.popupTitle} numberOfLines={1}>
                  {selBucket.title}
                </Text>
                <View style={styles.popupRow}>
                  <View style={[styles.dot, { backgroundColor: emeraldTop }]} />
                  <Text style={styles.popupLbl}>{data.curName}</Text>
                  <Text style={styles.popupVal}>{fmtRs(selBucket.cur)}</Text>
                </View>
                <View style={styles.popupRow}>
                  <View style={[styles.dot, { backgroundColor: '#94A3B8' }]} />
                  <Text style={styles.popupLbl}>{data.prevName}</Text>
                  <Text style={[styles.popupVal, { opacity: 0.78 }]}>{fmtRs(selBucket.prev)}</Text>
                </View>
              </View>
            )}
          </>
        )}
      </View>

      {/* Subtle footer hint */}
      <Text style={[styles.hintText, { color: muted }]}>{t('graphTapPoint')}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10,
  },
  segTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    padding: 3,
    gap: 2,
  },
  segPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 8,
  },
  segPillActive: {
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  segText: { fontSize: 12, fontWeight: '600' },
  segTextActive: { fontWeight: '800' },
  chip: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  chipText: { fontSize: 11.5, fontWeight: '800', fontVariant: ['tabular-nums'] },
  noPrev: { fontSize: 11, fontWeight: '600', flexShrink: 1 },
  totalsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 8,
  },
  totalItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 7, height: 7, borderRadius: 3.5 },
  totalsText: { fontSize: 12, fontWeight: '600' },
  totalsVal: { fontWeight: '800', fontVariant: ['tabular-nums'] },
  plotSvgWrap: { position: 'absolute', top: 0 },
  hitRow: { position: 'absolute', top: 0, flexDirection: 'row' },
  yLabel: {
    position: 'absolute',
    left: 0,
    width: Y_AXIS_W - 6,
    textAlign: 'right',
    fontSize: 9.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  xLabel: {
    position: 'absolute',
    width: 36,
    textAlign: 'center',
    fontSize: 9.5,
    fontVariant: ['tabular-nums'],
  },
  popup: {
    position: 'absolute',
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
    zIndex: 10,
  },
  popupTitle: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 4,
    fontVariant: ['tabular-nums'],
  },
  popupRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 1 },
  dot: { width: 6, height: 6, borderRadius: 3, marginRight: 6 },
  popupLbl: { color: '#CBD5E1', fontSize: 11, fontWeight: '600', flex: 1 },
  popupVal: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800', fontVariant: ['tabular-nums'] },
  hintText: { fontSize: 10.5, fontWeight: '500', textAlign: 'right', marginTop: 4 },
});
