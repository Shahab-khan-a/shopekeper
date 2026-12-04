import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { Sale } from '@/types';

/**
 * DayCompareGraph — the Calm Ring home graph (custom-built, premium finish).
 * Three instant views behind one segmented toggle:
 *   Daily   — Aaj vs Kal, hourly over the shop's opening window
 *   Weekly  — Is hafta (last 7 days) vs Pichla hafta, per weekday
 *   Monthly — Is mahina (month-to-date) vs Pichla mahina, per day
 * Switching morphs the lines into their new shape (~280ms, interruptible) —
 * all data is already on the phone, so there is never any loading.
 * Pressing a point opens a small popup next to it with exact values.
 */

interface DayCompareGraphProps {
  sales: Sale[];
  businessHours?: string; // e.g. "09:00 AM - 10:00 PM"
  isUrdu: boolean;
  darkMode: boolean;
}

type Mode = 'daily' | 'weekly' | 'monthly';
const MODES: Mode[] = ['daily', 'weekly', 'monthly'];

const PLOT_H = 118;
const LABEL_H = 18;
const POPUP_W = 142;
const SAMPLES = 48;
const DAY = 86400000;

const fmtRs = (n: number) => `Rs. ${Math.round(n).toLocaleString('en-US')}`;

function fmtHour(h24: number): string {
  const h = ((h24 + 24) % 24 + 24) % 24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12} ${suffix}`;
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
  return { open: 8, close: 22 };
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

function buildModes(sales: Sale[], businessHours: string | undefined, isUrdu: boolean): Record<Mode, ModeData> {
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

  // ── Daily: hourly over the shop window, full-day totals for the chip ──
  const { open, close } = parseWindow(businessHours);
  const span = Math.max(4, Math.min(16, close - open));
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
      short: fmtHour(h).replace(' ', ''),
      cur,
      prev,
    });
  }
  const dCurTotal = sumDay(t0);
  const dPrevTotal = sumDay(t0 - DAY);

  // ── Weekly: last 7 days vs the 7 before, oldest → today ──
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
      // Never slice Urdu script (breaks joined letters) — only trim English.
      short: isUrdu
        ? d.toLocaleDateString(locale, { weekday: 'short' })
        : d.toLocaleDateString(locale, { weekday: 'short' }).slice(0, 3),
      cur,
      prev,
    });
  }

  // ── Monthly: month-to-date vs same days last month ──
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
    const prevValid = prevDate.getDate() === dnum; // e.g. no Feb 31
    const prev = prevValid ? sumDay(prevDate.getTime()) : 0;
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
      curName: isUrdu ? 'آج' : 'Aaj',
      prevName: isUrdu ? 'کل' : 'Kal',
      curTotal: dCurTotal,
      prevTotal: dPrevTotal,
      labelEvery: 3,
    },
    weekly: {
      buckets: weeklyBuckets,
      curName: isUrdu ? 'اس ہفتہ' : 'Is hafta',
      prevName: isUrdu ? 'پچھلا ہفتہ' : 'Pichla hafta',
      curTotal: wCur,
      prevTotal: wPrev,
      labelEvery: 1,
    },
    monthly: {
      buckets: monthlyBuckets,
      curName: isUrdu ? 'اس مہینہ' : 'Is mahina',
      prevName: isUrdu ? 'پچھلا مہینہ' : 'Pichla mahina',
      curTotal: mCur,
      prevTotal: mPrev,
      labelEvery: 5,
    },
  };
}

interface Pt {
  x: number;
  y: number;
}

function smoothPath(pts: Pt[]): string {
  if (pts.length < 2) return '';
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

/** Resample a bucket series to SAMPLES points (linear) for smooth morphing. */
function resample(vals: number[]): number[] {
  if (vals.length === 0) return new Array(SAMPLES).fill(0);
  if (vals.length === 1) return new Array(SAMPLES).fill(vals[0]);
  const out: number[] = [];
  for (let i = 0; i < SAMPLES; i++) {
    const pos = (i / (SAMPLES - 1)) * (vals.length - 1);
    const lo = Math.floor(pos);
    const hi = Math.min(vals.length - 1, lo + 1);
    out.push(vals[lo] + (vals[hi] - vals[lo]) * (pos - lo));
  }
  return out;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const DayCompareGraph: React.FC<DayCompareGraphProps> = ({
  sales,
  businessHours,
  isUrdu,
  darkMode,
}) => {
  const [width, setWidth] = useState(0);
  const [mode, setMode] = useState<Mode>('daily');
  const [selected, setSelected] = useState<number | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const ink = darkMode ? '#F8FAFC' : '#14201B';
  const muted = darkMode ? '#94A3B8' : '#7A8A81';
  const emerald = darkMode ? '#34D399' : '#059669';
  const yLine = darkMode ? '#64748B' : '#C9C2A8';
  const popupBg = darkMode ? '#1E293B' : '#14201B';
  const segBg = darkMode ? '#1E293B' : '#EFECE1';

  const modes = useMemo(() => buildModes(sales, businessHours, isUrdu), [sales, businessHours, isUrdu]);
  const data = modes[mode];

  const targetMax = Math.max(1, ...data.buckets.map((b) => Math.max(b.cur, b.prev)));
  const targetCur = useMemo(() => resample(data.buckets.map((b) => b.cur)), [data]);
  const targetPrev = useMemo(() => resample(data.buckets.map((b) => b.prev)), [data]);

  // ── Line morph state (values in data space, plus the y-scale) ──
  // The morph runs on resampled samples; AT REST the line is drawn through the
  // exact bucket points, so every dot sits precisely on the line.
  const [dispCur, setDispCur] = useState<number[]>(targetCur);
  const [dispPrev, setDispPrev] = useState<number[]>(targetPrev);
  const [dispMax, setDispMax] = useState<number>(targetMax);
  const [morphing, setMorphing] = useState(false);
  const dispRef = useRef({ cur: targetCur, prev: targetPrev, max: targetMax });
  const rafRef = useRef(0);

  useEffect(() => {
    const from = { cur: dispRef.current.cur, prev: dispRef.current.prev, max: dispRef.current.max };
    if (from.cur === targetCur && from.prev === targetPrev && from.max === targetMax) return;
    setMorphing(true);
    const startT = Date.now();
    const dur = 280;
    cancelAnimationFrame(rafRef.current);
    const tick = () => {
      const p = Math.min(1, (Date.now() - startT) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      const cur = from.cur.map((v, i) => lerp(v, targetCur[i], e));
      const prev = from.prev.map((v, i) => lerp(v, targetPrev[i], e));
      const max = lerp(from.max, targetMax, e);
      dispRef.current = { cur, prev, max };
      setDispCur(cur);
      setDispPrev(prev);
      setDispMax(max);
      if (p < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setMorphing(false);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [targetCur, targetPrev, targetMax]);

  // ── Dots fade in as the morph settles, so they land on the finished line ──
  const dotAnim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    dotAnim.setValue(0);
    Animated.timing(dotAnim, { toValue: 1, duration: 220, delay: 110, useNativeDriver: true }).start();
    setSelected(null);
  }, [mode, dotAnim]);

  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w !== width) setWidth(w);
  };

  const padX = 8;
  const topPad = 12;
  const plotH = PLOT_H - topPad - 8;
  const toPts = (samples: number[]): Pt[] => {
    if (width <= 0) return [];
    const innerW = width - padX * 2;
    return samples.map((v, i) => ({
      x: padX + (innerW * i) / (SAMPLES - 1),
      y: topPad + (1 - v / dispMax) * plotH,
    }));
  };
  const bucketPt = (b: Bucket, i: number, which: 'cur' | 'prev'): Pt => {
    const innerW = width - padX * 2;
    const n = data.buckets.length;
    return {
      x: padX + (innerW * i) / Math.max(1, n - 1),
      y: topPad + (1 - b[which] / targetMax) * plotH,
    };
  };

  // At rest: line through the EXACT bucket points (dots sit on the line).
  // While morphing: line through the resampled samples.
  const exactCurPts = data.buckets.map((b, i) => bucketPt(b, i, 'cur'));
  const exactPrevPts = data.buckets.map((b, i) => bucketPt(b, i, 'prev'));
  const curLinePts = morphing ? toPts(dispCur) : exactCurPts;
  const prevLinePts = morphing ? toPts(dispPrev) : exactPrevPts;
  const curPath = smoothPath(curLinePts);
  const prevPath = smoothPath(prevLinePts);
  const areaPath =
    curLinePts.length > 1
      ? `${curPath} L ${curLinePts[curLinePts.length - 1].x.toFixed(1)} ${PLOT_H - 2} L ${curLinePts[0].x.toFixed(1)} ${PLOT_H - 2} Z`
      : '';
  const hitR = data.buckets.length > 20 ? 7 : data.buckets.length > 10 ? 12 : 15;

  const deltaPct =
    data.prevTotal > 0 ? Math.round(((data.curTotal - data.prevTotal) / data.prevTotal) * 100) : null;

  const lastActiveIdx = useMemo(() => {
    for (let i = data.buckets.length - 1; i >= 0; i--) if (data.buckets[i].cur > 0) return i;
    return -1;
  }, [data]);

  const selBucket = selected !== null ? data.buckets[selected] : null;
  const selPt = selBucket && selected !== null ? bucketPt(selBucket, selected, 'cur') : null;
  const popupLeft = selPt ? Math.max(0, Math.min(width - POPUP_W, selPt.x - POPUP_W / 2)) : 0;
  const popupAbove = selPt ? selPt.y > 74 : true;

  const modeLabel = (md: Mode) =>
    md === 'daily'
      ? isUrdu
        ? 'روزانہ'
        : 'Daily'
      : md === 'weekly'
        ? isUrdu
          ? 'ہفتہ وار'
          : 'Weekly'
        : isUrdu
          ? 'ماہانہ'
          : 'Monthly';

  return (
    <View>
      {/* Dropdown selector + delta chip */}
      <View style={styles.headerRow}>
        <Pressable
          style={[styles.ddBtn, { backgroundColor: segBg }]}
          onPress={() => setMenuOpen((o) => !o)}
        >
          <Text style={[styles.ddBtnText, { color: ink }]}>{modeLabel(mode)}</Text>
          <Ionicons name={menuOpen ? 'chevron-up' : 'chevron-down'} size={15} color={muted} />
        </Pressable>
        {deltaPct !== null ? (
          <View
            style={[
              styles.chip,
              { backgroundColor: deltaPct >= 0 ? (darkMode ? '#064E3B' : '#ECFDF5') : darkMode ? '#450A0A' : '#FEF2F2' },
            ]}
          >
            <Text style={[styles.chipText, { color: deltaPct >= 0 ? emerald : '#DC2626' }]}>
              {deltaPct >= 0 ? '▲' : '▼'} {Math.abs(deltaPct)}%
            </Text>
          </View>
        ) : (
          <Text style={[styles.noPrev, { color: muted }]}>
            {isUrdu ? 'پچھلا ڈیٹا نہیں' : 'No earlier data'}
          </Text>
        )}
      </View>

      {/* Period totals line */}
      <View style={styles.totalsRow}>
        <Text style={[styles.totalsText, { color: ink }]}>
          {data.curName}: <Text style={styles.totalsVal}>{fmtRs(data.curTotal)}</Text>
        </Text>
        <Text style={[styles.totalsText, { color: muted }]}>
          {data.prevName}: {fmtRs(data.prevTotal)}
        </Text>
      </View>

      {/* Plot */}
      <View style={{ height: PLOT_H + LABEL_H }} onLayout={onLayout}>
        {width > 0 && (
          <Svg width={width} height={PLOT_H}>
            <Defs>
              <LinearGradient id="curFill" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={emerald} stopOpacity={darkMode ? 0.28 : 0.16} />
                <Stop offset="1" stopColor={emerald} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {areaPath ? <Path d={areaPath} fill="url(#curFill)" /> : null}
            {prevPath ? (
              <Path d={prevPath} stroke={yLine} strokeWidth={2} strokeDasharray="5 5" fill="none" strokeLinecap="round" />
            ) : null}
            {curPath ? (
              <Path d={curPath} stroke={emerald} strokeWidth={2.6} fill="none" strokeLinecap="round" />
            ) : null}
          </Svg>
        )}

        {/* Dots + hit targets (final positions; fade in while lines morph) */}
        {width > 0 && (
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: dotAnim }]} pointerEvents="box-none">
            <Svg width={width} height={PLOT_H}>
              {data.buckets.map((b, i) => {
                const pp = bucketPt(b, i, 'prev');
                return <Circle key={`p${i}`} cx={pp.x} cy={pp.y} r={2.6} fill={darkMode ? '#0A0F1E' : '#FFFFFF'} stroke={yLine} strokeWidth={1.6} />;
              })}
              {data.buckets.map((b, i) => {
                const cp = bucketPt(b, i, 'cur');
                return (
                  <React.Fragment key={`c${i}`}>
                    {i === lastActiveIdx && selected !== i && (
                      <Circle cx={cp.x} cy={cp.y} r={10} fill={emerald} opacity={0.18} />
                    )}
                    {selected === i && <Circle cx={cp.x} cy={cp.y} r={11} fill={emerald} opacity={0.2} />}
                    <Circle
                      cx={cp.x}
                      cy={cp.y}
                      r={selected === i ? 5.5 : 4}
                      fill={darkMode ? '#0A0F1E' : '#FFFFFF'}
                      stroke={emerald}
                      strokeWidth={2.4}
                    />
                    <Circle
                      cx={cp.x}
                      cy={cp.y}
                      r={hitR}
                      fill="transparent"
                      onPress={() => setSelected(selected === i ? null : i)}
                    />
                  </React.Fragment>
                );
              })}
            </Svg>
          </Animated.View>
        )}

        {/* X labels */}
        {width > 0 &&
          data.buckets.map((b, i) => {
            if (i % data.labelEvery !== 0 && i !== data.buckets.length - 1) return null;
            const p = bucketPt(b, i, 'cur');
            return (
              <Text
                key={`lbl${i}`}
                style={[styles.xLabel, { color: muted, left: Math.max(0, Math.min(width - 34, p.x - 17)), top: PLOT_H + 2 }]}
              >
                {b.short}
              </Text>
            );
          })}

        {/* Tap-away layer */}
        {selected !== null && <Pressable style={StyleSheet.absoluteFill} onPress={() => setSelected(null)} />}

        {/* Point popup */}
        {selPt && selBucket && (
          <View
            pointerEvents="none"
            style={[
              styles.popup,
              {
                backgroundColor: popupBg,
                width: POPUP_W,
                left: popupLeft,
                ...(popupAbove ? { bottom: PLOT_H + LABEL_H - selPt.y + 12 } : { top: selPt.y + 14 }),
              },
            ]}
          >
            <Text style={styles.popupTitle}>{selBucket.title}</Text>
            <View style={styles.popupRow}>
              <View style={[styles.dot, { backgroundColor: emerald }]} />
              <Text style={styles.popupLbl}>{data.curName}</Text>
              <Text style={styles.popupVal}>{fmtRs(selBucket.cur)}</Text>
            </View>
            <View style={styles.popupRow}>
              <View style={[styles.dot, { backgroundColor: yLine }]} />
              <Text style={styles.popupLbl}>{data.prevName}</Text>
              <Text style={[styles.popupVal, { opacity: 0.75 }]}>{fmtRs(selBucket.prev)}</Text>
            </View>
            <View
              style={[
                styles.caret,
                {
                  backgroundColor: popupBg,
                  left: Math.max(8, Math.min(POPUP_W - 18, selPt.x - popupLeft - 5)),
                  ...(popupAbove ? { bottom: -5 } : { top: -5 }),
                },
              ]}
            />
          </View>
        )}
      </View>

      {/* Legend */}
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.legendLine, { backgroundColor: emerald }]} />
          <Text style={[styles.legendText, { color: muted }]}>{data.curName}</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendLine, { backgroundColor: yLine }]} />
          <Text style={[styles.legendText, { color: muted }]}>{data.prevName}</Text>
        </View>
        <Text style={[styles.legendText, { color: muted, marginLeft: 'auto' }]}>
          {isUrdu ? 'نقطہ دبائیں — تفصیل' : 'Tap a point for details'}
        </Text>
      </View>

      {/* Dropdown menu (overlays the plot; backdrop tap closes it) */}
      {menuOpen && (
        <>
          <Pressable style={styles.menuBackdrop} onPress={() => setMenuOpen(false)} />
          <View
            style={[
              styles.ddMenu,
              {
                backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                borderColor: darkMode ? '#334155' : '#E7E3D3',
              },
            ]}
          >
            {MODES.map((md) => {
              const active = md === mode;
              const mdData = modes[md];
              return (
                <Pressable
                  key={md}
                  style={[
                    styles.ddRow,
                    active && { backgroundColor: darkMode ? '#064E3B' : '#ECFDF5' },
                  ]}
                  onPress={() => {
                    setMode(md);
                    setMenuOpen(false);
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.ddRowTitle, { color: active ? emerald : ink }]}>
                      {modeLabel(md)}
                    </Text>
                    <Text style={[styles.ddRowSub, { color: muted }]}>
                      {mdData.curName} vs {mdData.prevName} · {fmtRs(mdData.curTotal)}
                    </Text>
                  </View>
                  {active && <Ionicons name="checkmark" size={17} color={emerald} />}
                </Pressable>
              );
            })}
          </View>
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 8,
    zIndex: 40,
  },
  ddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  ddBtnText: { fontSize: 13, fontWeight: '800' },
  menuBackdrop: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 20,
  },
  ddMenu: {
    position: 'absolute',
    top: 42,
    left: 0,
    width: 208,
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    zIndex: 30,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  ddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  ddRowTitle: { fontSize: 13.5, fontWeight: '800' },
  ddRowSub: { fontSize: 11, fontWeight: '600', marginTop: 1, fontVariant: ['tabular-nums'] },
  chip: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  chipText: { fontSize: 11.5, fontWeight: '800', fontVariant: ['tabular-nums'] },
  noPrev: { fontSize: 11, fontWeight: '600' },
  totalsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 },
  totalsText: { fontSize: 12, fontWeight: '600' },
  totalsVal: { fontWeight: '800', fontVariant: ['tabular-nums'] },
  xLabel: {
    position: 'absolute',
    width: 34,
    textAlign: 'center',
    fontSize: 9.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  popup: {
    position: 'absolute',
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 9,
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 8,
    zIndex: 10,
  },
  popupTitle: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.3,
    marginBottom: 5,
    fontVariant: ['tabular-nums'],
  },
  popupRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 1.5 },
  dot: { width: 7, height: 7, borderRadius: 4, marginRight: 6 },
  popupLbl: { color: '#FFFFFF', opacity: 0.7, fontSize: 11.5, fontWeight: '600', flex: 1 },
  popupVal: { color: '#FFFFFF', fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  caret: { position: 'absolute', width: 10, height: 10, transform: [{ rotate: '45deg' }] },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 2 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendLine: { width: 16, height: 2.6, borderRadius: 2 },
  legendText: { fontSize: 10.5, fontWeight: '600' },
});
