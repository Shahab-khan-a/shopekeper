import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors } from '@/constants/theme';
import { useShop } from '@/context/ShopContext';
import { DayCompareGraph } from '@/components/DayCompareGraph';
import { DayEndClosingModal } from '@/components/DayEndClosingModal';
import { CoachMark } from '@/components/CoachMark';
import { CASH_OUT_STORAGE_KEY } from '@/components/CashOutModal';
import { getPaymentBreakdown } from '@/utils/payment';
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
  paper: string;
  dark: boolean;
  ink: string;
  onPress: () => void;
}

// Neumorphic quick-action tile (user pick, 2026-12-06): extruded from the
// paper itself (dual boxShadow), icon + name only — the value/sub lines and
// the pressed-in icon well were both removed by the user after phone renders.
const NeuActionButton: React.FC<NeuActionButtonProps> = ({
  icon,
  iconColor,
  label,
  paper,
  dark,
  ink,
  onPress,
}) => {
  const outer = dark
    ? '2px 2px 6px rgba(0,0,0,0.28), -2px -2px 5px rgba(255,255,255,0.03)'
    : '2px 2px 6px rgba(15,23,42,0.08), -2px -2px 5px rgba(255,255,255,0.85)';
  const pressedShadow = dark
    ? 'inset 2px 2px 4px rgba(0,0,0,0.35), inset -2px -2px 4px rgba(255,255,255,0.03)'
    : 'inset 2px 2px 4px rgba(15,23,42,0.10), inset -2px -2px 4px rgba(255,255,255,0.85)';
  const frameBg = dark ? paper : '#FFFFFF';
  const innerBorder = dark ? `${iconColor}66` : `${iconColor}45`;
  const innerFill = dark ? `${iconColor}14` : `${iconColor}09`;
  return (
    <Pressable
      style={({ pressed }) => [
        styles.btnCard,
        { backgroundColor: frameBg, boxShadow: pressed ? pressedShadow : outer },
        pressed && { transform: [{ scale: 0.97 }] },
      ]}
      onPress={onPress}
    >
      <View
        style={[
          styles.btnInnerFrame,
          { borderColor: innerBorder, backgroundColor: innerFill },
        ]}
      >
        <Ionicons name={icon as any} size={26} color={iconColor} style={styles.btnIcon} />
        <Text
          style={[styles.btnLabel, { color: ink }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.85}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
};

export const DashboardScreen: React.FC = () => {
  const {
    todaySalesTotal,
    todayProfit,
    sales,
    khata,
    lowStockProducts,
    outOfStockProducts,
    settings,
    setActiveTab,
    requestSaleScanner,
    dayEndPending,
    clearDayEndRequest,
    language,
    t,
    teaching,
    markHintSeen,
    isDemoMode,
    isDemoBannerDismissed,
    dismissDemoBanner,
    switchToRealShop,
    showAlert,
  } = useShop();

  const theme = settings.darkMode ? Colors.dark : Colors.light;
  const isUrdu = language === 'ur';
  const dark = settings.darkMode;

  const paper = theme.background;
  const ink = dark ? theme.text : '#0F172A';
  const muted = theme.textMuted;
  const cardBg = dark ? theme.card : '#FFFFFF';
  const goldText = dark ? '#FBBF24' : '#B45309';
  const ringTrack = dark ? '#263449' : '#E2E8F0';
  const rowBorder = dark ? 'rgba(255,255,255,0.07)' : '#E2E8F0';
  const cardShadow = dark
    ? null
    : {
        shadowColor: '#0F172A',
        shadowOpacity: 0.03,
        shadowRadius: 5,
        shadowOffset: { width: 0, height: 2 },
        elevation: 1,
      };

  const displayTotal = useCountUp(todaySalesTotal);

  const goal = settings.dailyGoal && settings.dailyGoal > 0 ? settings.dailyGoal : 12000;
  const pct = Math.max(0, Math.min(100, Math.round((todaySalesTotal / goal) * 100)));

  // Goal ring sweep (500ms, on open / when the % changes)
  const ringAnim = useRef(new Animated.Value(0)).current;
  const checkAnim = useRef(new Animated.Value(pct >= 100 ? 1 : 0)).current;
  const [ringPct, setRingPct] = useState(0);
  const [dayEndOpen, setDayEndOpen] = useState(false);
  const heroRef = useRef<View>(null);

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
  useEffect(() => {
    if (pct >= 100) {
      checkAnim.setValue(0);
      Animated.spring(checkAnim, {
        toValue: 1,
        friction: 5,
        tension: 95,
        delay: 220,
        useNativeDriver: true,
      }).start();
    } else {
      checkAnim.setValue(0);
    }
  }, [pct, checkAnim]);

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

  const RING_SIZE = 92;
  const RING_STROKE = 9;
  const RING_R = (RING_SIZE - RING_STROKE) / 2;
  const RING_C = 2 * Math.PI * RING_R;

  const handleDemoStartFresh = () => {
    showAlert({
      type: 'info',
      title: t('setStartFreshConfirmTitle'),
      message: t('setStartFreshConfirmMsg'),
      buttons: [
        {
          text: t('setStartFreshConfirmBtn'),
          icon: 'storefront-outline',
          onPress: async () => {
            await switchToRealShop();
            showAlert({
              type: 'success',
              title: t('success'),
              message: t('setStartFreshDoneMsg'),
            });
          },
        },
        { text: t('cancel'), style: 'cancel' },
      ],
    });
  };

  return (
    <View style={[styles.root, { backgroundColor: paper }]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {isDemoMode && !isDemoBannerDismissed && (
          <View
            style={[
              styles.demoBanner,
              isUrdu && { flexDirection: 'row-reverse' },
              {
                backgroundColor: dark ? 'rgba(109, 40, 217, 0.16)' : '#F5F3FF',
                borderColor: dark ? 'rgba(167, 139, 250, 0.32)' : '#DDD6FE',
              },
            ]}>
            <View style={[styles.demoBannerLeft, isUrdu && { flexDirection: 'row-reverse' }]}>
              <View
                style={[
                  styles.demoBannerIcon,
                  { backgroundColor: dark ? 'rgba(167, 139, 250, 0.22)' : '#EDE9FE' },
                ]}>
                <Ionicons name="flask-outline" size={16} color={dark ? '#C4B5FD' : '#6D28D9'} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.demoBannerTitle, { color: ink }, isUrdu && styles.rtl]} numberOfLines={1}>
                  {t('demoBannerTitle')}
                </Text>
                <Text style={[styles.demoBannerSub, { color: muted }, isUrdu && styles.rtl]} numberOfLines={1}>
                  {t('demoBannerSub')}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={handleDemoStartFresh}
              hitSlop={6}
              style={({ pressed }) => [
                styles.demoBannerBtn,
                { opacity: pressed ? 0.85 : 1 },
              ]}>
              <Text style={styles.demoBannerBtnText} numberOfLines={1}>
                {t('demoBannerCta')}
              </Text>
            </Pressable>
            <Pressable
              onPress={dismissDemoBanner}
              hitSlop={8}
              accessibilityLabel={t('close')}
              style={({ pressed }) => [{ padding: 2, opacity: pressed ? 0.6 : 1 }]}>
              <Ionicons name="close" size={16} color={muted} />
            </Pressable>
          </View>
        )}

        {/* Hero: number + goal ring */}
        <View ref={heroRef} style={styles.heroRow}>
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
              <Text style={[styles.bohani, { color: goldText }, isUrdu && styles.rtl, isUrdu && styles.urduLine]}>
                ✓ {t('dashBohaniFirstPre')} {fmtClock(todayInfo.first)} {t('dashBohaniFirstPost')}
              </Text>
            ) : (
              <Text style={[styles.bohani, { color: muted }, isUrdu && styles.rtl, isUrdu && styles.urduLine]}>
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
                  stroke={pct >= 100 ? '#059669' : GOLD}
                  strokeWidth={RING_STROKE}
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray={`${RING_C}`}
                  strokeDashoffset={RING_C * (1 - ringPct / 100)}
                  transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
                />
              </Svg>
              <View style={styles.ringCenter}>
                {pct >= 100 ? (
                  <Animated.View
                    style={[
                      styles.ringCheckFull,
                      {
                        width: RING_SIZE,
                        height: RING_SIZE,
                        borderRadius: RING_SIZE / 2,
                        opacity: checkAnim,
                        transform: [
                          {
                            scale: checkAnim.interpolate({
                              inputRange: [0, 1],
                              outputRange: [0.65, 1],
                            }),
                          },
                        ],
                      },
                    ]}>
                    <Ionicons name="checkmark" size={38} color="#FFFFFF" />
                    <Text
                      style={[styles.ringGoalLbl, { color: 'rgba(255,255,255,0.92)', marginTop: -2 }]}
                      numberOfLines={1}>
                      100%
                    </Text>
                  </Animated.View>
                ) : (
                  <>
                    <Text style={[styles.ringPct, { color: ink }]} numberOfLines={1}>
                      {Math.round(ringPct)}%
                    </Text>
                    <Text style={[styles.ringGoalLbl, { color: muted }]} numberOfLines={1}>
                      {t('dashGoal')}
                    </Text>
                  </>
                )}
              </View>
            </View>
            <Text style={[styles.ringCap, { color: muted }]}>
              {pct >= 100 ? t('dashGoalDone') : `${fmtRs(goal)} ${t('dashPerDay')}`}
            </Text>
          </View>
        </View>

        {/* Quick actions — neumorphic tiles, icon + name only, 3 x 2; New Bill first.
            Day-End lives in Settings (header gear); the 6th tile is Barcode Scanner. */}
        <View style={[styles.btnRow, isUrdu && { flexDirection: 'row-reverse' }]}>
          <NeuActionButton
            icon="receipt"
            iconColor="#059669"
            label={t('dashNewBill')}
            paper={paper}
            dark={dark}
            ink={ink}
            onPress={() => setActiveTab('sale')}
          />
          <NeuActionButton
            icon="book"
            iconColor="#D97706"
            label={t('khata')}
            paper={paper}
            dark={dark}
            ink={ink}
            onPress={() => setActiveTab('khata')}
          />
          <NeuActionButton
            icon="settings-outline"
            iconColor="#475569"
            label={t('settings')}
            paper={paper}
            dark={dark}
            ink={ink}
            onPress={() => setActiveTab('settings')}
          />
        </View>

        <View style={[styles.btnRow, { marginTop: 12 }, isUrdu && { flexDirection: 'row-reverse' }]}>
          <NeuActionButton
            icon="arrow-undo"
            iconColor="#0284C7"
            label={t('dashLastBill')}
            paper={paper}
            dark={dark}
            ink={ink}
            onPress={() => setActiveTab('history')}
          />
          <NeuActionButton
            icon="add-circle"
            iconColor="#7C3AED"
            label={t('dashAddItem')}
            paper={paper}
            dark={dark}
            ink={ink}
            onPress={() => setActiveTab('products')}
          />
          <NeuActionButton
            icon="barcode-outline"
            iconColor="#0D9488"
            label={t('dashScanBarcode')}
            paper={paper}
            dark={dark}
            ink={ink}
            onPress={() => {
              requestSaleScanner();
              setActiveTab('sale');
            }}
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
      </ScrollView>
      {/* One-time Home hint: what the hero number and ring mean. */}
      {!teaching.hints.home && !dayEndOpen && (
        <CoachMark
          targetRef={heroRef}
          stepTag={t('teachHintHomeTag')}
          title={t('teachHintHomeT')}
          body={t('teachHintHomeB')}
          kind="look"
          tapLine={t('teachTapGlowing')}
          nextLabel={t('teachNext')}
          skipLabel={t('teachSkip')}
          onNext={() => markHintSeen('home')}
          onSkip={() => markHintSeen('home')}
        />
      )}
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
    </View>
  );
};

const styles = StyleSheet.create({
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  btnCard: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 18,
    padding: 5,
  },
  btnInnerFrame: {
    flex: 1,
    width: '100%',
    borderRadius: 13,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    paddingVertical: 8,
  },
  btnIcon: { marginBottom: 6 },
  btnLabel: { fontSize: 13, fontWeight: '800', textAlign: 'center' },

  root: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 30 },
  demoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  demoBannerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  demoBannerIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  demoBannerTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  demoBannerSub: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  demoBannerBtn: {
    backgroundColor: '#059669',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  demoBannerBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  rtl: { textAlign: 'right' },
  // Nastaliq needs ~1.8x line height or its ascenders clip at the top edge
  urduLine: { lineHeight: 22 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  heroLeft: { flex: 1 },
  heroLabel: { fontSize: 12, fontWeight: '800', letterSpacing: 1.6 },
  heroAmount: { fontSize: 44, fontWeight: '700', letterSpacing: -1, lineHeight: 50, fontVariant: ['tabular-nums'] },
  heroRs: { fontSize: 24, fontWeight: '700', opacity: 0.55 },
  heroMeta: { fontSize: 12.5, marginTop: 3, fontVariant: ['tabular-nums'] },
  bohani: { fontSize: 12, fontWeight: '700', marginTop: 6 },
  ringBox: { alignItems: 'center' },
  ringCenter: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringPct: {
    fontSize: 17.5,
    fontWeight: '800',
    lineHeight: 20,
    textAlign: 'center',
    includeFontPadding: false,
    fontVariant: ['tabular-nums'],
  },
  ringGoalLbl: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.3,
    textAlign: 'center',
    paddingHorizontal: 4,
    includeFontPadding: false,
  },
  ringCheckFull: {
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
    elevation: 4,
  },
  ringCap: { fontSize: 12, fontWeight: '600', marginTop: 6, textAlign: 'center' },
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
  rowSub: { fontSize: 12.5, marginTop: 1 },
  rowAmount: { fontSize: 15.5, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
