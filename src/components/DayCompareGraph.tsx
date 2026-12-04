import React, { useMemo, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { Sale } from '@/types';

/**
 * DayCompareGraph — the Calm Ring home graph (custom-built, premium finish).
 * Aaj (today, solid emerald) vs Kal (yesterday, dashed warm grey), one smooth
 * line per day over the shop's opening hours, hourly points. Pressing a point
 * opens a small popup next to it with that hour's exact Aaj / Kal sales.
 */

interface DayCompareGraphProps {
  sales: Sale[];
  businessHours?: string; // e.g. "09:00 AM - 10:00 PM"
  isUrdu: boolean;
  darkMode: boolean;
}

const PLOT_H = 118;
const LABEL_H = 18;
const POPUP_W = 138;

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
      if (close <= open) close += 24; // overnight shop
      return { open, close };
    }
  }
  return { open: 8, close: 22 };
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

export const DayCompareGraph: React.FC<DayCompareGraphProps> = ({
  sales,
  businessHours,
  isUrdu,
  darkMode,
}) => {
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);

  const ink = darkMode ? '#F8FAFC' : '#14201B';
  const muted = darkMode ? '#94A3B8' : '#7A8A81';
  const emerald = darkMode ? '#34D399' : '#059669';
  const yLine = darkMode ? '#64748B' : '#C9C2A8';
  const popupBg = darkMode ? '#1E293B' : '#14201B';

  const data = useMemo(() => {
    const { open, close } = parseWindow(businessHours);
    const span = Math.max(4, Math.min(16, close - open));
    const hours: number[] = [];
    for (let i = 0; i < span; i++) hours.push((open + i) % 24);

    const today = new Array(span).fill(0) as number[];
    const yesterday = new Array(span).fill(0) as number[];

    const startToday = new Date();
    startToday.setHours(0, 0, 0, 0);
    const startYesterday = new Date(startToday.getTime() - 86400000);
    const endToday = startToday.getTime() + 86400000;

    let fullToday = 0;
    let fullYesterday = 0;
    for (const s of sales) {
      if (s.status === 'refunded' || s.status === 'cancelled') continue;
      const t = new Date(s.date).getTime();
      if (Number.isNaN(t)) continue;
      const amount = s.grandTotal ?? s.total ?? 0;
      const isToday = t >= startToday.getTime() && t < endToday;
      const isYesterday = t >= startYesterday.getTime() && t < startToday.getTime();
      // Full-day totals (any hour) drive the delta chip — the buckets below
      // only cover the shop's opening window.
      if (isToday) fullToday += amount;
      else if (isYesterday) fullYesterday += amount;
      const hour = new Date(t).getHours();
      const idx = hours.indexOf(hour);
      if (idx === -1) continue;
      if (isToday) today[idx] += amount;
      else if (isYesterday) yesterday[idx] += amount;
    }

    const todayTotal = fullToday;
    const yesterdayTotal = fullYesterday;
    const max = Math.max(1, ...today, ...yesterday);
    return { hours, today, yesterday, todayTotal, yesterdayTotal, max };
  }, [sales, businessHours]);

  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w !== width) setWidth(w);
  };

  const deltaPct =
    data.yesterdayTotal > 0
      ? Math.round(((data.todayTotal - data.yesterdayTotal) / data.yesterdayTotal) * 100)
      : null;

  const padX = 8;
  const topPad = 12;
  const plotH = PLOT_H - topPad - 8;
  const pts = (vals: number[]): Pt[] => {
    if (width <= 0) return [];
    const innerW = width - padX * 2;
    return vals.map((v, i) => ({
      x: padX + (innerW * i) / Math.max(1, vals.length - 1),
      y: topPad + (1 - v / data.max) * plotH,
    }));
  };
  const todayPts = pts(data.today);
  const yestPts = pts(data.yesterday);
  const todayPath = smoothPath(todayPts);
  const yestPath = smoothPath(yestPts);
  const areaPath =
    todayPts.length > 1
      ? `${todayPath} L ${todayPts[todayPts.length - 1].x.toFixed(1)} ${PLOT_H - 2} L ${todayPts[0].x.toFixed(1)} ${PLOT_H - 2} Z`
      : '';

  // Last hour that has a sale today — gets the "live" halo dot.
  const lastActiveIdx = useMemo(() => {
    for (let i = data.today.length - 1; i >= 0; i--) if (data.today[i] > 0) return i;
    return -1;
  }, [data.today]);

  const selPt = selected !== null && todayPts[selected] ? todayPts[selected] : null;
  const popupLeft = selPt ? Math.max(0, Math.min(width - POPUP_W, selPt.x - POPUP_W / 2)) : 0;
  const popupAbove = selPt ? selPt.y > 74 : true;

  return (
    <View>
      {/* Header: title + delta chip */}
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: muted }]}>
          {isUrdu ? 'آج بمقابلہ کل' : 'AAJ VS KAL'}
        </Text>
        {deltaPct !== null ? (
          <View
            style={[
              styles.chip,
              { backgroundColor: deltaPct >= 0 ? (darkMode ? '#064E3B' : '#ECFDF5') : darkMode ? '#450A0A' : '#FEF2F2' },
            ]}
          >
            <Text style={[styles.chipText, { color: deltaPct >= 0 ? emerald : '#DC2626' }]}>
              {deltaPct >= 0 ? '▲' : '▼'} {Math.abs(deltaPct)}% {isUrdu ? 'کل سے' : ''}
            </Text>
          </View>
        ) : (
          <Text style={[styles.noYest, { color: muted }]}>
            {isUrdu ? 'کل کا ڈیٹا نہیں' : 'No sales yesterday'}
          </Text>
        )}
      </View>

      {/* Plot */}
      <View style={{ height: PLOT_H + LABEL_H }} onLayout={onLayout}>
        {width > 0 && (
          <Svg width={width} height={PLOT_H}>
            <Defs>
              <LinearGradient id="todayFill" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={emerald} stopOpacity={darkMode ? 0.28 : 0.16} />
                <Stop offset="1" stopColor={emerald} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {areaPath ? <Path d={areaPath} fill="url(#todayFill)" /> : null}
            {yestPath ? (
              <Path d={yestPath} stroke={yLine} strokeWidth={2} strokeDasharray="5 5" fill="none" strokeLinecap="round" />
            ) : null}
            {todayPath ? (
              <Path d={todayPath} stroke={emerald} strokeWidth={2.6} fill="none" strokeLinecap="round" />
            ) : null}

            {yestPts.map((p, i) => (
              <Circle key={`y${i}`} cx={p.x} cy={p.y} r={2.6} fill={darkMode ? '#0A0F1E' : '#FFFFFF'} stroke={yLine} strokeWidth={1.6} />
            ))}
            {todayPts.map((p, i) => (
              <React.Fragment key={`t${i}`}>
                {i === lastActiveIdx && selected !== i && (
                  <Circle cx={p.x} cy={p.y} r={10} fill={emerald} opacity={0.18} />
                )}
                {selected === i && <Circle cx={p.x} cy={p.y} r={11} fill={emerald} opacity={0.2} />}
                <Circle
                  cx={p.x}
                  cy={p.y}
                  r={selected === i ? 5.5 : 4}
                  fill={darkMode ? '#0A0F1E' : '#FFFFFF'}
                  stroke={emerald}
                  strokeWidth={2.4}
                />
                {/* generous invisible hit target */}
                <Circle cx={p.x} cy={p.y} r={16} fill="transparent" onPress={() => setSelected(selected === i ? null : i)} />
              </React.Fragment>
            ))}
          </Svg>
        )}

        {/* X labels */}
        {width > 0 &&
          todayPts.map((p, i) =>
            i % 3 === 0 || i === todayPts.length - 1 ? (
              <Text
                key={`lbl${i}`}
                style={[
                  styles.xLabel,
                  { color: muted, left: Math.max(0, Math.min(width - 34, p.x - 17)), top: PLOT_H + 2 },
                ]}
              >
                {fmtHour(data.hours[i]).replace(' ', '')}
              </Text>
            ) : null
          )}

        {/* Tap-away layer (only while a popup is open) */}
        {selected !== null && (
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setSelected(null)} />
        )}

        {/* Point popup */}
        {selPt && selected !== null && (
          <View
            pointerEvents="none"
            style={[
              styles.popup,
              {
                backgroundColor: popupBg,
                width: POPUP_W,
                left: popupLeft,
                ...(popupAbove
                  ? { bottom: PLOT_H + LABEL_H - selPt.y + 12 }
                  : { top: selPt.y + 14 }),
              },
            ]}
          >
            <Text style={styles.popupHour}>
              {fmtHour(data.hours[selected])} – {fmtHour((data.hours[selected] + 1) % 24)}
            </Text>
            <View style={styles.popupRow}>
              <View style={[styles.dot, { backgroundColor: emerald }]} />
              <Text style={styles.popupLbl}>{isUrdu ? 'آج' : 'Aaj'}</Text>
              <Text style={styles.popupVal}>{fmtRs(data.today[selected])}</Text>
            </View>
            <View style={styles.popupRow}>
              <View style={[styles.dot, { backgroundColor: yLine }]} />
              <Text style={styles.popupLbl}>{isUrdu ? 'کل' : 'Kal'}</Text>
              <Text style={[styles.popupVal, { opacity: 0.75 }]}>{fmtRs(data.yesterday[selected])}</Text>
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
          <Text style={[styles.legendText, { color: muted }]}>{isUrdu ? 'آج' : 'Aaj'}</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendLine, { backgroundColor: yLine }]} />
          <Text style={[styles.legendText, { color: muted }]}>{isUrdu ? 'کل' : 'Kal'}</Text>
        </View>
        <Text style={[styles.legendText, { color: muted, marginLeft: 'auto' }]}>
          {isUrdu ? 'نقطہ دبائیں — تفصیل' : 'Tap a point for details'}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  title: { fontSize: 11.5, fontWeight: '800', letterSpacing: 0.8 },
  chip: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  chipText: { fontSize: 11, fontWeight: '800', fontVariant: ['tabular-nums'] },
  noYest: { fontSize: 11, fontWeight: '600' },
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
  popupHour: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
    marginBottom: 5,
    fontVariant: ['tabular-nums'],
  },
  popupRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 1.5 },
  dot: { width: 7, height: 7, borderRadius: 4, marginRight: 6 },
  popupLbl: { color: '#FFFFFF', opacity: 0.7, fontSize: 11.5, fontWeight: '600', width: 26 },
  popupVal: { color: '#FFFFFF', fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  caret: {
    position: 'absolute',
    width: 10,
    height: 10,
    transform: [{ rotate: '45deg' }],
  },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 2 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendLine: { width: 16, height: 2.6, borderRadius: 2 },
  legendText: { fontSize: 10.5, fontWeight: '600' },
});
