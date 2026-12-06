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

function timeAgo(ts: number, isUrdu: boolean): string {
  const mins = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (mins < 1) return isUrdu ? 'ابھی' : 'just now';
  if (mins < 60) return isUrdu ? `${mins} منٹ پہلے` : `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return isUrdu ? `${hrs} گھنٹے پہلے` : `${hrs} hr ago`;
  const days = Math.floor(hrs / 24);
  return isUrdu ? `${days} دن پہلے` : `${days} d ago`;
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
    language,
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
  const greeting = isUrdu
    ? owner
      ? `السلام علیکم، ${owner} بھائی`
      : 'السلام علیکم!'
    : owner
      ? `Assalam-o-Alaikum, ${owner} Bhai`
      : 'Assalam-o-Alaikum!';
  const shopLine = `${dateLabel} · ${isUrdu ? settings.shopNameUrdu || settings.shopName : settings.shopName}`;

  const handleRestartSetup = () => {
    showAlert({
      type: 'warning',
      title: isUrdu ? 'سیٹ اپ دوبارہ؟' : 'Restart Setup?',
      message: isUrdu
        ? 'آن بورڈنگ دوبارہ کھل جائے گی۔ آپ کا موجودہ ڈیٹا محفوظ رہے گا — لیکن اگر آپ ڈیمو منتخب کرتے ہیں تو ڈیمو ڈیٹا لوڈ ہو جائے گا۔'
        : 'Onboarding will open again. Your current data stays safe — unless you pick the demo, which loads demo data.',
      buttons: [
        { text: isUrdu ? 'رہنے دیں' : 'Cancel', style: 'cancel' },
        {
          text: isUrdu ? 'دوبارہ سیٹ اپ' : 'Restart Setup',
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
      ? isUrdu
        ? 'نقد'
        : 'Cash'
      : m === 'online'
        ? isUrdu
          ? 'آن لائن'
          : 'Online'
        : m === 'udhaar'
          ? isUrdu
            ? 'ادھار'
            : 'Khata'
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
              {isUrdu ? 'آج کی فروخت' : "TODAY'S SALES"}
            </Text>
            <Text style={[styles.heroAmount, { color: ink }]}>
              <Text style={styles.heroRs}>{settings.currencySymbol || 'Rs.'}</Text>
              {'  '}
              {fmt(displayTotal)}
            </Text>
            <Text style={[styles.heroMeta, { color: muted }, isUrdu && styles.rtl]}>
              {todayInfo.count} {isUrdu ? 'بل' : 'bills'} · {isUrdu ? 'منافع' : 'profit'} {fmtRs(todayProfit)}
            </Text>
            {todayInfo.first !== null ? (
              <Text style={[styles.bohani, { color: goldText }, isUrdu && styles.rtl]}>
                ✓ {isUrdu ? `پہلی بوهنی ${fmtClock(todayInfo.first)} — دن شروع` : `Pehli bohani ${fmtClock(todayInfo.first)} — din shuru`}
              </Text>
            ) : (
              <Text style={[styles.bohani, { color: muted }, isUrdu && styles.rtl]}>
                {isUrdu ? 'پہلی بوهنی کا انتظار ہے' : 'Pehli bohani ka intezaar hai'}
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
                <Text style={[styles.ringGoalLbl, { color: muted }]}>{isUrdu ? 'گول' : 'GOAL'}</Text>
              </View>
            </View>
            <Text style={[styles.ringCap, { color: muted }]}>
              {pct >= 100
                ? isUrdu
                  ? 'گول پورا — شاباش!'
                  : 'Goal pura — shabash!'
                : `${fmtRs(goal)} ${isUrdu ? 'روز کا' : 'a day'}`}
            </Text>
          </View>
        </View>

        {/* The one chart: Aaj vs Kal */}
        <View style={[styles.card, { backgroundColor: cardBg }, cardShadow]}>
          <DayCompareGraph
            sales={sales}
            businessHours={settings.businessHours}
            isUrdu={isUrdu}
            darkMode={dark}
          />
        </View>

        {/* Quick actions — rounded square buttons, 3 columns x 2 rows (user layout) */}
        <View style={[styles.btnRow, isUrdu && { flexDirection: 'row-reverse' }]}>
          {/* Khata */}
          <Pressable
            style={({ pressed }) => [
              styles.btnCard,
              { backgroundColor: cardBg },
              cardShadow,
              pressed && { transform: [{ scale: 0.96 }], opacity: 0.92 },
            ]}
            onPress={() => setActiveTab('khata')}
          >
            <View style={[styles.btnChip, { backgroundColor: dark ? 'rgba(5,150,105,0.22)' : '#DCFCE7' }]}>
              <Ionicons name="book-outline" size={21} color="#059669" />
            </View>
            <Text style={[styles.btnLabel, { color: ink }]} numberOfLines={1}>
              {isUrdu ? 'کھاتہ' : 'Khata'}
            </Text>
            <Text style={[styles.btnValue, { color: ink }]} numberOfLines={1}>
              {fmtRs(totalUdhaarReceivable)}
            </Text>
            <Text style={[styles.btnSub, { color: muted }]} numberOfLines={1}>
              {pendingKhataCount === 0
                ? isUrdu
                  ? 'سب صاف'
                  : 'All clear'
                : `${pendingKhataCount} ${isUrdu ? 'گاہک' : 'customers'}`}
            </Text>
          </Pressable>

          {/* Stock alert */}
          <Pressable
            style={({ pressed }) => [
              styles.btnCard,
              { backgroundColor: cardBg },
              cardShadow,
              pressed && { transform: [{ scale: 0.96 }], opacity: 0.92 },
            ]}
            onPress={() => setActiveTab('products')}
          >
            <View
              style={[
                styles.btnChip,
                {
                  backgroundColor: stockAlert
                    ? stockAlert.out
                      ? dark
                        ? 'rgba(220,38,38,0.22)'
                        : '#FEE2E2'
                      : dark
                        ? 'rgba(245,158,11,0.22)'
                        : '#FEF3C7'
                    : dark
                      ? 'rgba(148,163,184,0.18)'
                      : '#EEF1EA',
                },
              ]}
            >
              <Ionicons
                name="cube-outline"
                size={21}
                color={stockAlert ? (stockAlert.out ? '#DC2626' : '#D97706') : muted}
              />
            </View>
            <Text style={[styles.btnLabel, { color: ink }]} numberOfLines={1}>
              {isUrdu ? 'اسٹاک الرٹ' : 'Stock alert'}
            </Text>
            <Text
              style={[
                styles.btnValue,
                { color: stockAlert ? (stockAlert.out ? '#DC2626' : goldText) : ink },
              ]}
              numberOfLines={1}
            >
              {stockAlert
                ? stockAlert.out
                  ? isUrdu
                    ? 'ختم'
                    : 'Out'
                  : `${stockAlert.product.stock} left`
                : isUrdu
                  ? 'ٹھیک ہے'
                  : 'All fine'}
            </Text>
            <Text style={[styles.btnSub, { color: muted }]} numberOfLines={1}>
              {stockAlert ? stockAlert.product.name : isUrdu ? 'تمام اسٹاک ٹھیک' : 'All stock is fine'}
            </Text>
          </Pressable>

          {/* Last bill */}
          <Pressable
            style={({ pressed }) => [
              styles.btnCard,
              { backgroundColor: cardBg },
              cardShadow,
              pressed && { transform: [{ scale: 0.96 }], opacity: 0.92 },
            ]}
            onPress={() => setActiveTab(lastBill ? 'history' : 'sale')}
          >
            <View style={[styles.btnChip, { backgroundColor: dark ? 'rgba(148,163,184,0.18)' : '#EEF1EA' }]}>
              <Ionicons name="receipt-outline" size={21} color={muted} />
            </View>
            <Text style={[styles.btnLabel, { color: ink }]} numberOfLines={1}>
              {isUrdu ? 'آخری بل' : 'Last bill'}
            </Text>
            <Text style={[styles.btnValue, { color: ink }]} numberOfLines={1}>
              {lastBill ? fmtRs(lastBill.grandTotal ?? lastBill.total ?? 0) : '—'}
            </Text>
            <Text style={[styles.btnSub, { color: muted }]} numberOfLines={1}>
              {lastBill
                ? `${payLabel(lastBill.paymentMethod)} · ${timeAgo(new Date(lastBill.date).getTime(), isUrdu)}`
                : isUrdu
                  ? 'ابھی کوئی بل نہیں'
                  : 'No bills yet'}
            </Text>
          </Pressable>
        </View>

        <View style={[styles.btnRow, { marginTop: 10 }, isUrdu && { flexDirection: 'row-reverse' }]}>
          {/* New Bill */}
          <Pressable
            style={({ pressed }) => [
              styles.btnCard,
              { backgroundColor: cardBg },
              cardShadow,
              pressed && { transform: [{ scale: 0.96 }], opacity: 0.92 },
            ]}
            onPress={() => setActiveTab('sale')}
          >
            <View style={[styles.btnChip, { backgroundColor: dark ? 'rgba(5,150,105,0.22)' : '#DCFCE7' }]}>
              <Ionicons name="add-circle-outline" size={21} color="#059669" />
            </View>
            <Text style={[styles.btnLabel, { color: ink }]} numberOfLines={1}>
              {isUrdu ? 'نیا بل' : 'New Bill'}
            </Text>
            <Text style={[styles.btnValue, { color: ink }]} numberOfLines={1}>
              {isUrdu ? 'شروع کریں' : 'Start'}
            </Text>
            <Text style={[styles.btnSub, { color: muted }]} numberOfLines={1}>
              {isUrdu ? 'فروخت شروع کریں' : 'Start selling'}
            </Text>
          </Pressable>

          {/* Add Product */}
          <Pressable
            style={({ pressed }) => [
              styles.btnCard,
              { backgroundColor: cardBg },
              cardShadow,
              pressed && { transform: [{ scale: 0.96 }], opacity: 0.92 },
            ]}
            onPress={() => setActiveTab('products')}
          >
            <View style={[styles.btnChip, { backgroundColor: dark ? 'rgba(2,132,199,0.18)' : '#E0F2FE' }]}>
              <Ionicons name="pricetag-outline" size={21} color="#0284C7" />
            </View>
            <Text style={[styles.btnLabel, { color: ink }]} numberOfLines={1}>
              {isUrdu ? 'آئٹم شامل' : 'Add Item'}
            </Text>
            <Text style={[styles.btnValue, { color: ink }]} numberOfLines={1}>
              {isUrdu ? 'نیا' : 'New'}
            </Text>
            <Text style={[styles.btnSub, { color: muted }]} numberOfLines={1}>
              {isUrdu ? 'نیا پروڈکٹ' : 'New product'}
            </Text>
          </Pressable>

          {/* Day-End */}
          <Pressable
            style={({ pressed }) => [
              styles.btnCard,
              { backgroundColor: cardBg },
              cardShadow,
              pressed && { transform: [{ scale: 0.96 }], opacity: 0.92 },
            ]}
            onPress={openDayEnd}
          >
            <View style={[styles.btnChip, { backgroundColor: dark ? 'rgba(99,102,241,0.22)' : '#E0E7FF' }]}>
              <Ionicons name="moon-outline" size={21} color="#4F46E5" />
            </View>
            <Text style={[styles.btnLabel, { color: ink }]} numberOfLines={1}>
              {isUrdu ? 'دن بند' : 'Day-End'}
            </Text>
            <Text style={[styles.btnValue, { color: ink }]} numberOfLines={1}>
              {isUrdu ? 'بند کریں' : 'Close'}
            </Text>
            <Text style={[styles.btnSub, { color: muted }]} numberOfLines={1}>
              {isUrdu ? 'دن کا حساب' : "Day's summary"}
            </Text>
          </Pressable>
        </View>

        {/* Restart first-run setup */}
        <Pressable onPress={handleRestartSetup} style={styles.restartBtn} hitSlop={8}>
          <Ionicons name="refresh-outline" size={15} color={muted} />
          <Text style={[styles.restartText, { color: muted }]}>
            {isUrdu ? 'سیٹ اپ دوبارہ چلائیں' : 'Restart Setup'}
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
    padding: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnChip: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 7,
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
