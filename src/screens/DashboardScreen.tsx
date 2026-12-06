import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors } from '@/constants/theme';
import { useShop } from '@/context/ShopContext';
import { Parchi } from '@/components/Parchi';
import { DayCompareGraph } from '@/components/DayCompareGraph';
import { DayEndClosingModal } from '@/components/DayEndClosingModal';
import { CASH_OUT_STORAGE_KEY } from '@/components/CashOutModal';
import { getPaymentBreakdown } from '@/utils/payment';
import { ONBOARDING_FLAG, requestOnboardingRestart } from '@/utils/onboardingGate';
import { Sale } from '@/types';
import type { TranslationKey } from '@/constants/translations';

/**
 * Home — "Calm Ring" (locked by the user 2026-12-03, built from the
 * premium-UX research): greeting with Parchi, today's number in the open
 * with the gold goal ring beside it, one chart only (Aaj vs Kal with
 * tap-a-point details), and one quiet list — Khata, stock, last bill.
 * Anything that does not change the next hour does not live here.
 */

const GOLD = '#F5B841';
const LAST_TOTAL_KEY = '@shopkeeper_last_home_total';

const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
const fmtRs = (n: number) => `Rs. ${fmt(n)}`;

function fmtClock(ts: number): string {
  const d = new Date(ts);
  let h = d.getHours();
  const suffix = h >= 12 ? 'PM' : 'AM';
  h = h % 12 === 0 ? 12 : h % 12;
  const m = d.getMinutes().toString().padStart(2, '0');
  return `${h}:${m} ${suffix}`;
}

function timeAgo(ts: number, tr: (key: TranslationKey) => string): string {
  const mins = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (mins < 1) return tr('dashJustNow');
  if (mins < 60) return `${mins} ${tr('dashMinAgo')}`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} ${tr('dashHrAgo')}`;
  const days = Math.floor(hrs / 24);
  return `${days} ${tr('dashDayAgo')}`;
}

/** Count-up from the last value this screen showed (never from zero). */
function useCountUp(target: number): number {
  const [display, setDisplay] = useState(target);
  const fromRef = useRef<number | null>(null);

  useEffect(() => {
    let raf = 0;
    let cancelled = false;
    const animateFrom = (from: number) => {
      if (cancelled || from === target) {
        setDisplay(target);
        return;
      }
      const startT = Date.now();
      const dur = 400;
      const tick = () => {
        if (cancelled) return;
        const p = Math.min(1, (Date.now() - startT) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        setDisplay(Math.round(from + (target - from) * eased));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };

    if (fromRef.current === null) {
      AsyncStorage.getItem(LAST_TOTAL_KEY)
        .then((v) => {
          const stored = v ? parseInt(v, 10) : NaN;
          fromRef.current = Number.isNaN(stored) ? target : stored;
          animateFrom(fromRef.current);
        })
        .catch(() => {
          fromRef.current = target;
          setDisplay(target);
        });
    } else {
      animateFrom(fromRef.current);
    }
    fromRef.current = target;
    AsyncStorage.setItem(LAST_TOTAL_KEY, String(target)).catch(() => {});
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [target]);

  return display;
}

interface NeuActionButtonProps {
  icon: string;
  iconColor: string;
  label: string;
  value: string;
  sub: string;
  valueColor: string;
  paper: string;
  dark: boolean;
  ink: string;
  muted: string;
  onPress: () => void;
}

// Neumorphic quick-action tile — N2 Centre Well layout (user pick, 2026-12-06):
// the tile is extruded from the paper itself (dual boxShadow), the icon sits in
// a pressed-in circular well, label / value / sub are centred under it.
const NeuActionButton: React.FC<NeuActionButtonProps> = ({
  icon,
  iconColor,
  label,
  value,
  sub,
  valueColor,
  paper,
  dark,
  ink,
  muted,
  onPress,
}) => {
  const outer = dark
    ? '7px 7px 14px rgba(0,0,0,0.50), -7px -7px 14px rgba(255,255,255,0.06)'
    : '7px 7px 14px rgba(163,155,120,0.38), -7px -7px 14px rgba(255,255,255,0.95)';
  const pressedShadow = dark
    ? 'inset 4px 4px 9px rgba(0,0,0,0.55), inset -4px -4px 9px rgba(255,255,255,0.06)'
    : 'inset 4px 4px 9px rgba(163,155,120,0.38), inset -4px -4px 9px rgba(255,255,255,0.95)';
  const wellShadow = dark
    ? 'inset 3px 3px 7px rgba(0,0,0,0.55), inset -3px -3px 7px rgba(255,255,255,0.07)'
    : 'inset 3px 3px 7px rgba(163,155,120,0.42), inset -3px -3px 7px rgba(255,255,255,0.95)';
  return (
    <Pressable
      style={({ pressed }) => [
        styles.btnCard,
        { backgroundColor: paper, boxShadow: pressed ? pressedShadow : outer },
        pressed && { transform: [{ scale: 0.97 }] },
      ]}
      onPress={onPress}
    >
      <View style={[styles.btnWell, { backgroundColor: paper, boxShadow: wellShadow }]}>
        <Ionicons name={icon as any} size={22} color={iconColor} />
      </View>
      <Text style={[styles.btnLabel, { color: ink }]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.btnValue, { color: valueColor }]} numberOfLines={1}>
        {value}
      </Text>
      <Text style={[styles.btnSub, { color: muted }]} numberOfLines={1}>
        {sub}
      </Text>
    </Pressable>
  );
};

export const DashboardScreen: React.FC = () => {
  const {
    todaySalesTotal,
    todayProfit,
    sales,
    khata,
    totalUdhaarReceivable,
    lowStockProducts,
    outOfStockProducts,
    settings,
    setActiveTab,
    dayEndPending,
    clearDayEndRequest,
    language,
    t,
    showAlert,
  } = useShop();

  const theme = settings.darkMode ? Colors.dark : Colors.light;
  const isUrdu = language === 'ur';
  const dark = settings.darkMode;

  const paper = dark ? theme.background : '#F7F6F2';
  const ink = dark ? theme.text : '#14201B';
  const muted = dark ? theme.textMuted : '#7A8A81';
  const cardBg = dark ? theme.card : '#FFFFFF';
  const goldText = dark ? '#FBBF24' : '#B45309';
  const ringTrack = dark ? '#263449' : '#E7E3D3';
  const rowBorder = dark ? 'rgba(255,255,255,0.07)' : '#F0EBDB';
  const cardShadow = dark
    ? null
    : {
        shadowColor: '#655420',
        shadowOpacity: 0.08,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 4 },
        elevation: 3,
      };

  const displayTotal = useCountUp(todaySalesTotal);

  const goal = settings.dailyGoal && settings.dailyGoal > 0 ? settings.dailyGoal : 12000;
  const pct = Math.max(0, Math.min(100, Math.round((todaySalesTotal / goal) * 100)));

  // Goal ring sweep (500ms, on open / when the % changes)
  const ringAnim = useRef(new Animated.Value(0)).current;
  const [ringPct, setRingPct] = useState(0);
  const [dayEndOpen, setDayEndOpen] = useState(false);

  // Day-End figures, computed from the real data when the button is tapped:
  // cash/online/udhaar split per bill, khata vasooli received today, cash-out
  // entries today, and the net cash that should be in the drawer.
  const [dayEndData, setDayEndData] = useState<{
    list: Sale[];
    total: number;
    cash: number;
    online: number;
    udhaar: number;
    vasooli: number;
    cashOut: number;
    net: number;
    profit: number;
  } | null>(null);

  const openDayEnd = async () => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const startMs = start.getTime();
    const list = (sales || []).filter((sl) => {
      if (sl.status === 'refunded' || sl.status === 'cancelled') return false;
      const t = new Date(sl.date).getTime();
      return !Number.isNaN(t) && t >= startMs;
    });
    let cash = 0;
    let online = 0;
    let udhaar = 0;
    for (const sl of list) {
      const bd = getPaymentBreakdown(sl);
      if (sl.paymentMethod === 'online') online += bd.cleanPaid;
      else cash += bd.cleanPaid;
      udhaar += bd.baki;
    }
    let vasooli = 0;
    for (const c of khata || []) {
      for (const tx of c.transactions || []) {
        if (tx.type !== 'payment' && tx.type !== 'payment_received') continue;
        const t = new Date(tx.date).getTime();
        if (!Number.isNaN(t) && t >= startMs) vasooli += tx.amount || 0;
      }
    }
    let cashOut = 0;
    try {
      const raw = await AsyncStorage.getItem(CASH_OUT_STORAGE_KEY);
      if (raw) {
        const entries = JSON.parse(raw) as { amount: number; createdAt: number }[];
        for (const e of entries) if (e.createdAt >= startMs) cashOut += e.amount || 0;
      }
    } catch {
      cashOut = 0;
    }
    setDayEndData({
      list,
      total: todaySalesTotal,
      cash,
      online,
      udhaar,
      vasooli,
      cashOut,
      net: cash + vasooli - cashOut,
      profit: todayProfit,
    });
    setDayEndOpen(true);
  };
  // Day-End now lives in Settings (grid tile replaced by Settings, 2026-12-06):
  // the Settings row raises dayEndPending and navigates here; open the tally.
  useEffect(() => {
    if (dayEndPending) {
      clearDayEndRequest();
      openDayEnd();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayEndPending]);
  useEffect(() => {
    const id = ringAnim.addListener(({ value }) => setRingPct(value));
    return () => ringAnim.removeListener(id);
  }, [ringAnim]);
  useEffect(() => {
    Animated.timing(ringAnim, { toValue: pct, duration: 500, useNativeDriver: false }).start();
  }, [pct, ringAnim]);

  const todayInfo = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    let count = 0;
    let first: number | null = null;
    let last: Sale | null = null;
    for (const s of sales) {
      if (s.status === 'refunded' || s.status === 'cancelled') continue;
      const t = new Date(s.date).getTime();
      if (Number.isNaN(t) || t < start.getTime()) continue;
      count += 1;
      if (first === null || t < first) first = t;
      if (!last || t > new Date(last.date).getTime()) last = s;
    }
    return { count, first, last };
  }, [sales]);

  const pendingKhataCount = useMemo(
    () => (khata || []).filter((c) => (c.totalDebt ?? c.balance ?? 0) > 0).length,
    [khata]
  );

  const overdue = useMemo(() => {
    let best: { name: string; days: number } | null = null;
    for (const c of khata || []) {
      const debt = c.totalDebt ?? c.balance ?? 0;
      if (debt <= 0) continue;
      const upd = c.lastUpdated ?? c.updatedAt ?? c.createdAt ?? Date.now();
      const days = Math.floor((Date.now() - upd) / 86400000);
      if (!best || days > best.days) best = { name: c.name, days };
    }
    return best;
  }, [khata]);

  const stockAlert = useMemo(() => {
    if (outOfStockProducts.length > 0) {
      const p = outOfStockProducts[0];
      return { product: p, out: true, extra: outOfStockProducts.length - 1 + lowStockProducts.length };
    }
    if (lowStockProducts.length > 0) {
      const p = lowStockProducts[0];
      return { product: p, out: false, extra: lowStockProducts.length - 1 };
    }
    return null;
  }, [lowStockProducts, outOfStockProducts]);

  const dateLabel = useMemo(
    () =>
      new Date().toLocaleDateString(isUrdu ? 'ur-PK' : 'en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }),
    [isUrdu]
  );

  const owner = (settings.ownerName || '').trim();
  const greeting = owner
    ? `${t('dashGreeting')}${t('dashGreetJoin')}${owner} ${t('dashBhai')}`
    : `${t('dashGreeting')}!`;
  const shopLine = `${dateLabel} · ${isUrdu ? settings.shopNameUrdu || settings.shopName : settings.shopName}`;

  const handleRestartSetup = () => {
    showAlert({
      type: 'warning',
      title: t('dashRestartTitle'),
      message: t('dashRestartMsg'),
      buttons: [
        { text: t('dashStayBtn'), style: 'cancel' },
        {
          text: t('dashRestartBtn'),
          style: 'primary',
          onPress: async () => {
            await AsyncStorage.removeItem(ONBOARDING_FLAG).catch(() => {});
            requestOnboardingRestart();
          },
        },
      ],
    });
  };

  const RING_SIZE = 92;
  const RING_STROKE = 9;
  const RING_R = (RING_SIZE - RING_STROKE) / 2;
  const RING_C = 2 * Math.PI * RING_R;

  const lastBill: Sale | null =
    todayInfo.last ??
    sales.filter((s) => s.status !== 'refunded' && s.status !== 'cancelled')[0] ??
    null;
  const payLabel = (m?: string) =>
    m === 'cash'
      ? t('dashPayCash')
      : m === 'online'
        ? t('dashPayOnline')
        : m === 'udhaar'
          ? t('dashPayKhata')
          : '';

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: paper }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Greeting */}
        <View style={styles.greetRow}>
          <Parchi mood={pct >= 100 ? 'proud' : 'greeting'} size={46} animated />
          <View style={styles.greetText}>
            <Text style={[styles.greetHi, { color: ink }, isUrdu && styles.rtl]}>{greeting}</Text>
            <Text style={[styles.greetSub, { color: muted }, isUrdu && styles.rtl]}>{shopLine}</Text>
          </View>
        </View>

        {/* Hero: number + goal ring */}
        <View style={styles.heroRow}>
          <View style={styles.heroLeft}>
            <Text style={[styles.heroLabel, { color: muted }, isUrdu && styles.rtl]}>
              {t('dashTodaySales')}
            </Text>
            <Text style={[styles.heroAmount, { color: ink }]}>
              <Text style={styles.heroRs}>{settings.currencySymbol || 'Rs.'}</Text>
              {'  '}
              {fmt(displayTotal)}
            </Text>
            <Text style={[styles.heroMeta, { color: muted }, isUrdu && styles.rtl]}>
              {todayInfo.count} {t('dashBillsWord')} · {t('dashProfitWord')} {fmtRs(todayProfit)}
            </Text>
            {todayInfo.first !== null ? (
              <Text style={[styles.bohani, { color: goldText }, isUrdu && styles.rtl]}>
                ✓ {t('dashBohaniFirstPre')} {fmtClock(todayInfo.first)} {t('dashBohaniFirstPost')}
              </Text>
            ) : (
              <Text style={[styles.bohani, { color: muted }, isUrdu && styles.rtl]}>
                {t('dashBohaniWaiting')}
              </Text>
            )}
          </View>

          <View style={styles.ringBox}>
            <View style={{ width: RING_SIZE, height: RING_SIZE }}>
              <Svg width={RING_SIZE} height={RING_SIZE}>
                <Circle
                  cx={RING_SIZE / 2}
                  cy={RING_SIZE / 2}
                  r={RING_R}
                  stroke={ringTrack}
                  strokeWidth={RING_STROKE}
                  fill="none"
                />
                <Circle
                  cx={RING_SIZE / 2}
                  cy={RING_SIZE / 2}
                  r={RING_R}
                  stroke={GOLD}
                  strokeWidth={RING_STROKE}
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray={`${RING_C}`}
                  strokeDashoffset={RING_C * (1 - ringPct / 100)}
                  transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
                />
              </Svg>
              <View style={styles.ringCenter}>
                <Text style={[styles.ringPct, { color: ink }]}>{Math.round(ringPct)}%</Text>
                <Text style={[styles.ringGoalLbl, { color: muted }]}>{t('dashGoal')}</Text>
              </View>
            </View>
            <Text style={[styles.ringCap, { color: muted }]}>
              {pct >= 100 ? t('dashGoalDone') : `${fmtRs(goal)} ${t('dashPerDay')}`}
            </Text>
          </View>
        </View>

        {/* Quick actions — neumorphic N2 Centre Well tiles, 3 x 2; New Bill first.
            Day-End moved to Settings (2026-12-06); the 6th tile is Settings. */}
        <View style={[styles.btnRow, isUrdu && { flexDirection: 'row-reverse' }]}>
          <NeuActionButton
            icon="receipt"
            iconColor="#059669"
            label={t('dashNewBill')}
            value={t('dashStart')}
            sub={t('dashStartSelling')}
            valueColor={ink}
            paper={paper}
            dark={dark}
            ink={ink}
            muted={muted}
            onPress={() => setActiveTab('sale')}
          />
          <NeuActionButton
            icon="book"
            iconColor="#D97706"
            label={t('khata')}
            value={fmtRs(totalUdhaarReceivable)}
            sub={
              pendingKhataCount === 0
                ? t('dashAllClear')
                : `${pendingKhataCount} ${t('dashCustomersWord')}`
            }
            valueColor={ink}
            paper={paper}
            dark={dark}
            ink={ink}
            muted={muted}
            onPress={() => setActiveTab('khata')}
          />
          <NeuActionButton
            icon="alert-circle"
            iconColor="#DC2626"
            label={t('dashStockAlert')}
            value={
              stockAlert
                ? stockAlert.out
                  ? t('dashOut')
                  : `${stockAlert.product.stock} ${t('dashLeftSuffix')}`
                : t('dashAllFine')
            }
            sub={stockAlert ? stockAlert.product.name : t('dashAllStockFine')}
            valueColor={stockAlert ? (stockAlert.out ? '#DC2626' : goldText) : ink}
            paper={paper}
            dark={dark}
            ink={ink}
            muted={muted}
            onPress={() => setActiveTab('products')}
          />
        </View>

        <View style={[styles.btnRow, { marginTop: 12 }, isUrdu && { flexDirection: 'row-reverse' }]}>
          <NeuActionButton
            icon="arrow-undo"
            iconColor="#0284C7"
            label={t('dashLastBill')}
            value={lastBill ? fmtRs(lastBill.grandTotal ?? lastBill.total ?? 0) : '—'}
            sub={
              lastBill
                ? `${payLabel(lastBill.paymentMethod)} · ${timeAgo(new Date(lastBill.date).getTime(), t)}`
                : t('dashNoBillsYet')
            }
            valueColor={ink}
            paper={paper}
            dark={dark}
            ink={ink}
            muted={muted}
            onPress={() => setActiveTab(lastBill ? 'history' : 'sale')}
          />
          <NeuActionButton
            icon="add-circle"
            iconColor="#7C3AED"
            label={t('dashAddItem')}
            value={t('dashNew')}
            sub={t('dashNewProduct')}
            valueColor={ink}
            paper={paper}
            dark={dark}
            ink={ink}
            muted={muted}
            onPress={() => setActiveTab('products')}
          />
          <NeuActionButton
            icon="settings"
            iconColor="#64748B"
            label={t('settings')}
            value={t('dashSettingsValue')}
            sub={t('dashSettingsSub')}
            valueColor={ink}
            paper={paper}
            dark={dark}
            ink={ink}
            muted={muted}
            onPress={() => setActiveTab('settings')}
          />
        </View>

        {/* The one chart: Aaj vs Kal */}
        <View style={[styles.card, { backgroundColor: cardBg }, cardShadow]}>
          <DayCompareGraph
            sales={sales}
            businessHours={settings.businessHours}
            darkMode={dark}
          />
        </View>

        {/* Restart first-run setup */}
        <Pressable onPress={handleRestartSetup} style={styles.restartBtn} hitSlop={8}>
          <Ionicons name="refresh-outline" size={15} color={muted} />
          <Text style={[styles.restartText, { color: muted }]}>
            {t('dashRestartLink')}
          </Text>
        </Pressable>
      </ScrollView>
      {dayEndData && (
        <DayEndClosingModal
          visible={dayEndOpen}
          onClose={() => setDayEndOpen(false)}
          todaySales={dayEndData.list}
          todaySalesTotal={dayEndData.total}
          todayCash={dayEndData.cash}
          todayOnline={dayEndData.online}
          todayUdhaar={dayEndData.udhaar}
          todayVasooli={dayEndData.vasooli}
          todayCashOutTotal={dayEndData.cashOut}
          todayNetCashInDrawer={dayEndData.net}
          todayGrossProfit={dayEndData.profit}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  btnRow: { flexDirection: 'row', gap: 10 },
  btnCard: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    paddingVertical: 10,
  },
  btnWell: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  btnLabel: { fontSize: 12, fontWeight: '800', textAlign: 'center' },
  btnValue: { fontSize: 13.5, fontWeight: '800', fontVariant: ['tabular-nums'], marginTop: 2, textAlign: 'center' },
  btnSub: { fontSize: 10, marginTop: 1, textAlign: 'center' },

  root: { flex: 1 },
  content: { padding: 16, paddingBottom: 30 },
  greetRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  greetText: { flex: 1 },
  greetHi: { fontSize: 16.5, fontWeight: '800' },
  greetSub: { fontSize: 11.5, marginTop: 1 },
  rtl: { textAlign: 'right' },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 22 },
  heroLeft: { flex: 1 },
  heroLabel: { fontSize: 10.5, fontWeight: '800', letterSpacing: 1.6 },
  heroAmount: { fontSize: 44, fontWeight: '700', letterSpacing: -1, lineHeight: 50, fontVariant: ['tabular-nums'] },
  heroRs: { fontSize: 24, fontWeight: '700', opacity: 0.55 },
  heroMeta: { fontSize: 12.5, marginTop: 3, fontVariant: ['tabular-nums'] },
  bohani: { fontSize: 11.5, fontWeight: '700', marginTop: 6 },
  ringBox: { alignItems: 'center' },
  ringCenter: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringPct: { fontSize: 17.5, fontWeight: '800', lineHeight: 20, fontVariant: ['tabular-nums'] },
  ringGoalLbl: { fontSize: 8.5, fontWeight: '800', letterSpacing: 1.1 },
  ringCap: { fontSize: 10.5, fontWeight: '600', marginTop: 6, textAlign: 'center' },
  card: { borderRadius: 16, padding: 15, marginTop: 16 },
  listCard: { paddingVertical: 2, paddingHorizontal: 15 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 13,
    borderBottomWidth: 1,
  },
  rowLast: { borderBottomWidth: 0 },
  sevDot: { width: 9, height: 9, borderRadius: 5 },
  rowGrow: { flex: 1 },
  rowTitle: { fontSize: 14.5, fontWeight: '700' },
  rowSub: { fontSize: 11.5, marginTop: 1 },
  rowAmount: { fontSize: 15.5, fontWeight: '800', fontVariant: ['tabular-nums'] },
  restartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 22,
    paddingVertical: 8,
  },
  restartText: { fontSize: 12.5, fontWeight: '600' },
});
