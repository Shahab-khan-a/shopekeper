import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { CustomerKhata } from '@/types';
import { useShop } from '@/context/ShopContext';
import { KhataModal } from '@/components/KhataModal';
import { CustomerActionSheet } from '@/components/CustomerActionSheet';
import { CustomerModal, CustomerModalMode } from '@/components/CustomerModal';
import { SubScreenHeader } from '@/components/SubScreenHeader';
import { Parchi } from '@/components/Parchi';
import { CoachMark } from '@/components/CoachMark';
import { Colors, Shadows, Spacing } from '@/constants/theme';
import { SearchBar } from '@/components/ui/SearchBar';
import { EmptyState } from '@/components/ui/EmptyState';

/**
 * Khata — B · Wasool Cards (user lock 2026-12-04).
 * Emerald hero with the total receivable; every debtor is a card whose
 * AGE METER fills and reddens the older the debt gets, oldest first.
 * No "AGE METER" text label (that was a concept-image slip) — the bar plus
 * the days pill carry it. Tap a card → the existing CustomerActionSheet.
 * No character on debt rows (research rule); Parchi nods in the header only.
 */

type KhataFilter = 'all' | 'pending' | 'overdue' | 'settled';

const OVERDUE_DAYS = 7;
const METER_FULL_DAYS = 45;

const daysSince = (isoOrMs?: string | number) => {
  if (!isoOrMs) return 0;
  const d = typeof isoOrMs === 'number' ? new Date(isoOrMs) : new Date(isoOrMs);
  if (Number.isNaN(d.getTime())) return 0;
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24)));
};

const getLastActivityDate = (c: CustomerKhata) => {
  if (c.transactions?.length) {
    const sorted = [...c.transactions].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
    return sorted[0]?.date;
  }
  return c.lastUpdated || c.updatedAt;
};

const isOverdueCustomer = (c: CustomerKhata) => {
  if (c.totalDebt <= 0) return false;
  return daysSince(getLastActivityDate(c)) >= OVERDUE_DAYS;
};

type AgeBand = { avatar: string; fill: string; pillBg: string; pillText: string };
const ageBand = (days: number): AgeBand => {
  if (days >= 30)
    return { avatar: '#991B1B', fill: '#DC2626', pillBg: '#FEF3C7', pillText: '#92400E' };
  if (days >= 15)
    return { avatar: '#EA580C', fill: '#F97316', pillBg: '#FEF3C7', pillText: '#92400E' };
  if (days >= OVERDUE_DAYS)
    return { avatar: '#D97706', fill: '#F59E0B', pillBg: '#FEF3C7', pillText: '#92400E' };
  return { avatar: '#059669', fill: '#059669', pillBg: '#DCFCE7', pillText: '#166534' };
};

const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('') || '?';

export const KhataScreen: React.FC = () => {
  const {
    khata,
    totalUdhaarReceivable,
    settings,
    t,
    language,
    showAlert,
    addCustomer,
    addCustomerCredit,
    setActiveTab,
    teaching,
    markHintSeen,
  } = useShop();
  const theme = settings.darkMode ? Colors.dark : Colors.light;
  const isUrdu = language === 'ur';
  const sym = settings.currencySymbol;

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<KhataFilter>('all');
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerKhata | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [customerModalMode, setCustomerModalMode] = useState<CustomerModalMode>('add_customer');
  const [actionSheetCustomerId, setActionSheetCustomerId] = useState<string | null>(null);
  const firstCardRef = useRef<any>(null);

  // One-time Khata hint completes when the keeper taps a customer card —
  // the tap IS the lesson.
  useEffect(() => {
    if (!teaching.hints.khata && actionSheetCustomerId) markHintSeen('khata');
  }, [actionSheetCustomerId, teaching.hints.khata, markHintSeen]);
  const actionSheetCustomer = useMemo(
    () => khata.find((c) => c.id === actionSheetCustomerId) || null,
    [khata, actionSheetCustomerId]
  );

  const pendingCount = useMemo(() => khata.filter((c) => c.totalDebt > 0).length, [khata]);
  const settledCount = useMemo(() => khata.filter((c) => c.totalDebt <= 0).length, [khata]);
  const overdueCustomers = useMemo(() => khata.filter(isOverdueCustomer), [khata]);
  const oldestDays = useMemo(
    () =>
      khata
        .filter((c) => c.totalDebt > 0)
        .reduce((max, c) => Math.max(max, daysSince(getLastActivityDate(c))), 0),
    [khata]
  );

  const filteredCustomers = useMemo(() => {
    const list = khata.filter((c) => {
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        (c.nameUrdu && c.nameUrdu.includes(q)) ||
        c.phone.includes(q) ||
        (c.address && c.address.toLowerCase().includes(q));

      if (!matchSearch) return false;
      if (selectedFilter === 'pending') return c.totalDebt > 0;
      if (selectedFilter === 'settled') return c.totalDebt <= 0;
      if (selectedFilter === 'overdue') return isOverdueCustomer(c);
      return true;
    });

    return [...list].sort((a, b) => {
      if (selectedFilter === 'settled') return a.name.localeCompare(b.name);
      const aDebt = a.totalDebt > 0;
      const bDebt = b.totalDebt > 0;
      if (aDebt && bDebt) {
        // Oldest debt first — the Wasool Cards order.
        return daysSince(getLastActivityDate(b)) - daysSince(getLastActivityDate(a)) || b.totalDebt - a.totalDebt;
      }
      if (aDebt) return -1;
      if (bDebt) return 1;
      return a.name.localeCompare(b.name);
    });
  }, [khata, searchQuery, selectedFilter]);

  const handleOpenAddCustomer = () => {
    setSelectedCustomer(null);
    setCustomerModalMode('add_customer');
    setIsCustomerModalOpen(true);
  };

  const handleSaveCustomer = async (data: {
    name: string;
    nameUrdu?: string;
    phone?: string;
    address?: string;
    initialBalance: number;
  }) => {
    try {
      await addCustomer({
        name: data.name,
        nameUrdu: data.nameUrdu,
        phone: data.phone || '',
        address: data.address,
        totalDebt: data.initialBalance,
        balance: data.initialBalance,
      });
      showAlert({
        type: 'success',
        title: t('khatCustSavedTitle'),
        // Name is customer data (nameUrdu in Urdu mode) — data selection, not UI text.
        message: `${isUrdu ? data.nameUrdu || data.name : data.name}${t('khatCustSavedSuffix')}`,
      });
    } catch (err) {
      console.error('[KhataScreen] Error saving customer:', err);
      showAlert({
        type: 'warning',
        title: t('khatSaveFailTitle'),
        message: t('khatSaveFailMsg'),
      });
    }
  };

  const handleSaveCredit = async (customerId: string, amount: number, note?: string) => {
    try {
      await addCustomerCredit(customerId, amount, note);
      showAlert({
        type: 'success',
        title: t('khatCreditSavedTitle'),
        // Urdu puts the amount first; en/roman lead with "Added" — fragment order only.
        message: isUrdu
          ? `${sym}${amount.toLocaleString()}${t('khatCreditMsgPost')}`
          : `${t('khatCreditMsgPre')}${sym}${amount.toLocaleString()}${t('khatCreditMsgPost')}`,
      });
    } catch (err) {
      console.error('[KhataScreen] Error recording credit:', err);
      showAlert({
        type: 'warning',
        title: t('khatCreditFailTitle'),
        message: t('khatCreditFailMsg'),
      });
    }
  };

  const filterChips: { key: KhataFilter; label: string }[] = [
    { key: 'all', label: `${t('khatFilterAll')} (${khata.length})` },
    { key: 'pending', label: `${t('khatFilterDue')} (${pendingCount})` },
    { key: 'overdue', label: `${t('khatFilterOverdue')} (${overdueCustomers.length})` },
    { key: 'settled', label: `${t('khatFilterSettled')} (${settledCount})` },
  ];

  const renderCard = (customer: CustomerKhata, index?: number) => {
    const days = daysSince(getLastActivityDate(customer));
    const settled = customer.totalDebt <= 0;
    const band = ageBand(days);
    const fillPct = settled ? 0 : Math.min(100, Math.max(4, (days / METER_FULL_DAYS) * 100));
    return (
      <Pressable
        key={customer.id}
        ref={index === 0 ? firstCardRef : undefined}
        onPress={() => setActionSheetCustomerId(customer.id)}
        style={({ pressed }) => [
          styles.card,
          {
            backgroundColor: theme.card,
            borderColor: theme.border,
            opacity: pressed ? 0.92 : 1,
            transform: [{ scale: pressed ? 0.99 : 1 }],
          },
        ]}>
        <View style={styles.cardTop}>
          <View
            style={[
              styles.avatar,
              { backgroundColor: settled ? '#94A3B8' : band.avatar },
            ]}>
            <Text style={styles.avatarText}>{initialsOf(customer.name)}</Text>
          </View>
          <Text style={[styles.cardName, { color: theme.text }]} numberOfLines={1}>
            {customer.name}
          </Text>
          <Text style={[styles.cardAmount, { color: settled ? theme.textMuted : theme.text }]}>
            {sym} {Math.abs(customer.totalDebt).toLocaleString()}
          </Text>
        </View>
        <View style={styles.meterRow}>
          <View
            style={[
              styles.meterTrack,
              {
                backgroundColor: settings.darkMode ? '#334155' : '#EDEAE0',
                // RTL mirror (Khata cycle): the age fill must grow from the
                // right in Urdu, matching reading direction (render QA fix).
                flexDirection: 'row',
                justifyContent: isUrdu ? 'flex-end' : 'flex-start',
              },
            ]}>
            {!settled && (
              <View style={[styles.meterFill, { width: `${fillPct}%`, backgroundColor: band.fill }]} />
            )}
          </View>
          <View
            style={[
              styles.daysPill,
              {
                backgroundColor: settled
                  ? settings.darkMode
                    ? '#334155'
                    : '#F1F5F9'
                  : band.pillBg,
              },
            ]}>
            <Text
              style={[
                styles.daysPillText,
                { color: settled ? theme.textMuted : band.pillText },
              ]}>
              {settled
                ? t('khatSettled')
                : `${days} ${days === 1 ? t('khatDayOne') : t('khatDayMany')}`}
            </Text>
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <SubScreenHeader
        title={t('khatTitle')}
        subtitle={`${khata.length} ${khata.length === 1 ? t('khatCustomerOne') : t('khatCustomerMany')}`}
        onBack={() => setActiveTab('dashboard')}
        rightElement={<Parchi mood="nod" size={40} animated />}
      />
      <ScrollView
        style={styles.mainScroll}
        stickyHeaderIndices={[1]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        {/* Index 0: emerald hero */}
        <View style={styles.topSection}>
          <LinearGradient
            colors={['#065F46', '#059669']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.hero}>
            <Text style={styles.heroLabel}>
              {t('khatTotalReceivable')}
            </Text>
            <Text style={styles.heroValue}>
              {sym} {totalUdhaarReceivable.toLocaleString()}
            </Text>
            <View style={styles.heroSubRow}>
              <Ionicons name="people-outline" size={14} color="rgba(255,255,255,0.85)" />
              <Text style={styles.heroSub}>
                {`${pendingCount} ${pendingCount === 1 ? t('khatCustomerOne') : t('khatCustomerMany')} · ${t('khatOldestLabel')} ${oldestDays} ${oldestDays === 1 ? t('khatDayOne') : t('khatDayMany')}`}
              </Text>
              <Ionicons name="time-outline" size={14} color="rgba(255,255,255,0.85)" />
            </View>
          </LinearGradient>
        </View>

        {/* Index 1: sticky search */}
        <View style={[styles.stickySearchWrap, { backgroundColor: theme.background }]}>
          <View style={styles.stickySearchInner}>
            <SearchBar
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder={t('khatSearchPlaceholder')}
              height={42}
            />
          </View>
        </View>

        {/* Index 2: section header + filter chips + cards */}
        <View style={styles.contentWrap}>
          <View style={styles.sectionRow}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              {t('khatCustomerCards')}
            </Text>
            <View style={styles.activePill}>
              <Text style={styles.activePillText}>
                {`${pendingCount}${t('khatActiveSuffix')}`}
              </Text>
            </View>
          </View>

          <View style={styles.chipsRow}>
            {filterChips.map((chip) => {
              const active = selectedFilter === chip.key;
              return (
                <Pressable
                  key={chip.key}
                  onPress={() => setSelectedFilter(chip.key)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? '#065F46' : theme.card,
                      borderColor: active ? '#065F46' : theme.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.chipText,
                      { color: active ? '#FFFFFF' : theme.textSecondary },
                    ]}>
                    {chip.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {filteredCustomers.length === 0 ? (
            <EmptyState
              mascotMood="present"
              icon="people-outline"
              title={t('noKhataFound')}
              subtitle={
                searchQuery
                  ? t('khatSearchEmptySub')
                  : t('khatFilterEmptySub')
              }
              actionLabel={
                !searchQuery && selectedFilter === 'all'
                  ? t('khatAddCustomerBtn')
                  : undefined
              }
              onAction={
                !searchQuery && selectedFilter === 'all' ? handleOpenAddCustomer : undefined
              }
            />
          ) : (
            <View style={styles.cardsList}>{filteredCustomers.map(renderCard)}</View>
          )}
        </View>
      </ScrollView>

      {/* Floating Add Customer — hidden while the empty state shows its own Add
          button, so there is never more than one add path on screen */}
      {!(filteredCustomers.length === 0 && !searchQuery && selectedFilter === 'all') && (
      <Pressable
        onPress={handleOpenAddCustomer}
        accessibilityRole="button"
        accessibilityLabel={t('khatAddCustomerA11y')}
        style={({ pressed }) => [
          styles.floatingAddCustomerBtn,
          { [isUrdu ? 'left' : 'right']: 20 } as any,
          pressed && { transform: [{ scale: 0.95 }] },
        ]}>
        <Ionicons name="add" size={18} color="#FFFFFF" />
        <Text style={styles.floatingAddCustomerText}>
          {t('khatAddCustomer')}
        </Text>
      </Pressable>
      )}

      <CustomerActionSheet
        visible={actionSheetCustomer !== null}
        customer={actionSheetCustomer}
        onClose={() => setActionSheetCustomerId(null)}
      />

      {/* One-time Khata hint: what tapping a customer card opens. */}
      {!teaching.hints.khata && filteredCustomers.length > 0 && !actionSheetCustomerId && !isPaymentModalOpen && !isCustomerModalOpen && (
        <CoachMark
          targetRef={firstCardRef}
          stepTag={t('teachHintKhataTag')}
          title={t('teachHintKhataT')}
          body={t('teachHintKhataB')}
          kind="action"
          tapLine={t('teachTapGlowing')}
          nextLabel={t('teachNext')}
          skipLabel={t('teachSkip')}
          onSkip={() => markHintSeen('khata')}
        />
      )}

      <KhataModal
        customer={selectedCustomer}
        visible={isPaymentModalOpen}
        onClose={() => {
          setIsPaymentModalOpen(false);
          setSelectedCustomer(null);
        }}
      />

      <CustomerModal
        visible={isCustomerModalOpen}
        mode={customerModalMode}
        customer={selectedCustomer}
        currencySymbol={settings.currencySymbol}
        language={language}
        isDarkMode={settings.darkMode}
        onClose={() => {
          setIsCustomerModalOpen(false);
          setSelectedCustomer(null);
        }}
        onSaveCustomer={handleSaveCustomer}
        onSaveCredit={handleSaveCredit}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  mainScroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 120,
  },
  topSection: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 8,
    paddingBottom: 6,
    maxWidth: 720,
    marginHorizontal: 'auto',
    width: '100%',
  },
  hero: {
    borderRadius: 22,
    paddingVertical: 18,
    paddingHorizontal: 20,
    ...Shadows.md,
  },
  heroLabel: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2,
  },
  heroValue: {
    color: '#FFFFFF',
    fontSize: 40,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginTop: 4,
  },
  heroSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  heroSub: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 12.5,
    fontWeight: '600',
    flex: 1,
  },
  stickySearchWrap: {
    width: '100%',
    zIndex: 10,
    paddingHorizontal: Spacing.lg,
    paddingTop: 4,
    paddingBottom: 8,
  },
  stickySearchInner: {
    width: '100%',
    maxWidth: 720,
    marginHorizontal: 'auto',
  },
  contentWrap: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: 4,
    maxWidth: 720,
    marginHorizontal: 'auto',
    width: '100%',
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '800',
  },
  activePill: {
    backgroundColor: '#F59E0B',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 4,
  },
  activePillText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  cardsList: {
    gap: 12,
    paddingBottom: 28,
  },
  card: {
    borderWidth: 1,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 16,
    ...Shadows.sm,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
  },
  cardName: {
    flex: 1,
    fontSize: 16.5,
    fontWeight: '700',
  },
  cardAmount: {
    fontSize: 19,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  meterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    paddingLeft: 66,
  },
  meterTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  meterFill: {
    height: '100%',
    borderRadius: 4,
  },
  daysPill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  daysPillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  floatingAddCustomerBtn: {
    position: 'absolute',
    bottom: 104,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#059669',
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 14,
    ...Shadows.md,
    elevation: 6,
    zIndex: 99,
  },
  floatingAddCustomerText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
    letterSpacing: 0.1,
  },
});
