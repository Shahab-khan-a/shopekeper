import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CustomerKhata } from '@/types';
import { useShop } from '@/context/ShopContext';
import { KhataModal } from '@/components/KhataModal';
import { CustomerActionSheet } from '@/components/CustomerActionSheet';
import { CustomerModal, CustomerModalMode } from '@/components/CustomerModal';
import { SubScreenHeader } from '@/components/SubScreenHeader';
import { HeroStatsCard } from '@/components/HeroStatsCard';
import { CoachMark } from '@/components/CoachMark';
import { Colors, Spacing } from '@/constants/theme';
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
  const isDark = settings.darkMode;
  const softBorder = isDark ? 'rgba(255,255,255,0.09)' : 'rgba(148,163,184,0.28)';
  const cardBg = isDark ? theme.card : '#FFFFFF';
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

  const filterChips: { key: KhataFilter; label: string; dotColor: string }[] = [
    { key: 'all', label: `${t('khatFilterAll')} (${khata.length})`, dotColor: '#059669' },
    { key: 'pending', label: `${t('khatFilterDue')} (${pendingCount})`, dotColor: '#D97706' },
    { key: 'overdue', label: `${t('khatFilterOverdue')} (${overdueCustomers.length})`, dotColor: '#DC2626' },
    { key: 'settled', label: `${t('khatFilterSettled')} (${settledCount})`, dotColor: '#64748B' },
  ];

  const oldestRaw = t('khatOldestLabel');
  const oldestLabel = oldestRaw ? oldestRaw.charAt(0).toUpperCase() + oldestRaw.slice(1) : '';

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
            backgroundColor: cardBg,
            borderColor: softBorder,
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
                backgroundColor: isDark ? '#334155' : '#E2E8F0',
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
                  ? isDark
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
        subtitle={`${filteredCustomers.length} ${filteredCustomers.length === 1 ? t('khatCustomerOne') : t('khatCustomerMany')}`}
        onBack={() => setActiveTab('dashboard')}
      />

      {/* Sticky summary card pinned at the top while customer cards scroll */}
      <View style={styles.stickyHeroWrap}>
        <HeroStatsCard
          bgImage={
            isDark
              ? require('../../assets/images/tile-bills-dark.jpg')
              : require('../../assets/images/tile-bills-light.jpg')
          }
          isDark={isDark}
          fallbackBg={isDark ? '#0B2E26' : '#ECFDF5'}
          borderColor={isDark ? 'rgba(52,211,153,0.32)' : 'rgba(5,150,105,0.22)'}
          dotColor={isDark ? '#34D399' : '#059669'}
          eyebrow={t('khatTotalReceivable')}
          eyebrowColor={isDark ? '#6EE7B7' : '#047857'}
          pillText={`${pendingCount}${t('khatActiveSuffix')}`}
          currencySymbol={sym}
          currencyColor={isDark ? '#34D399' : '#059669'}
          heroValue={totalUdhaarReceivable.toLocaleString()}
          scrimColor={isDark ? 'rgba(6, 36, 29, 0.72)' : 'rgba(236, 253, 245, 0.76)'}
          metrics={[
            {
              label: t('khatFilterDue'),
              value: `${pendingCount}`,
            },
            {
              label: t('khatFilterOverdue'),
              value: `${overdueCustomers.length}`,
              valueColor:
                overdueCustomers.length > 0
                  ? isDark
                    ? '#FCA5A5'
                    : '#DC2626'
                  : undefined,
            },
            {
              label: oldestLabel,
              value: `${oldestDays} ${oldestDays === 1 ? t('khatDayOne') : t('khatDayMany')}`,
              valueColor: isDark ? '#6EE7B7' : '#047857',
            },
          ]}
        />
      </View>

      <ScrollView
        style={styles.mainScroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.contentWrap}>
        {/* Search moved under the sticky card, with filter pills directly below it */}
        <View style={styles.searchFiltersBlock}>
          <SearchBar
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={t('khatSearchPlaceholder')}
            height={42}
          />

          <View style={styles.filtersRow}>
            {filterChips.map((chip) => {
              const active = selectedFilter === chip.key;
              return (
                <Pressable
                  key={chip.key}
                  onPress={() => setSelectedFilter(chip.key)}
                  style={({ pressed }) => [
                    styles.filterPill,
                    {
                      backgroundColor: active
                        ? isDark
                          ? 'rgba(52,211,153,0.16)'
                          : '#ECFDF5'
                        : cardBg,
                      borderColor: active
                        ? isDark
                          ? 'rgba(52,211,153,0.45)'
                          : 'rgba(5,150,105,0.38)'
                        : softBorder,
                    },
                    pressed && { opacity: 0.8 },
                  ]}>
                  <View style={[styles.filterPillDot, { backgroundColor: chip.dotColor }]} />
                  <Text
                    style={[
                      styles.filterPillText,
                      {
                        color: active
                          ? isDark
                            ? '#6EE7B7'
                            : '#047857'
                          : theme.text,
                      },
                    ]}>
                    {chip.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* List header */}
        <View style={styles.listHeader}>
          <Text style={[styles.listTitle, { color: theme.text }]}>
            {t('khatCustomerCards')}
          </Text>
          <Text style={[styles.listCount, { color: theme.textSecondary }]}>
            {t('showingOf')} {filteredCustomers.length} {t('ofLabel')} {khata.length}
          </Text>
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
      </ScrollView>

      {/* Floating Add Customer — round + button matching Products tab */}
      {!(filteredCustomers.length === 0 && !searchQuery && selectedFilter === 'all') && (
      <Pressable
        onPress={handleOpenAddCustomer}
        accessibilityRole="button"
        accessibilityLabel={t('khatAddCustomerA11y')}
        style={({ pressed }) => [
          styles.fab,
          { bottom: 16, [isUrdu ? 'left' : 'right']: 18 } as any,
          pressed && { opacity: 0.88, transform: [{ scale: 0.94 }] },
        ]}>
        <Ionicons name="add" size={30} color="#FFFFFF" />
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
  stickyHeroWrap: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 8,
    paddingBottom: 8,
    maxWidth: 720,
    marginHorizontal: 'auto',
    width: '100%',
  },
  contentWrap: {
    flexGrow: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: 4,
    paddingBottom: 120,
    maxWidth: 720,
    marginHorizontal: 'auto',
    width: '100%',
    gap: Spacing.md,
  },
  searchFiltersBlock: {
    gap: 10,
  },
  filtersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  filterPillDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  listTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  listCount: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  cardsList: {
    gap: 9,
  },
  card: {
    borderWidth: 1,
    borderRadius: 18,
    borderCurve: 'continuous',
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  cardName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  cardAmount: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  },
  meterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
    paddingStart: 51,
  },
  meterTrack: {
    flex: 1,
    height: 7,
    borderRadius: 4,
    overflow: 'hidden',
  },
  meterFill: {
    height: '100%',
    borderRadius: 4,
  },
  daysPill: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  daysPillText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  fab: {
    position: 'absolute',
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#065F46',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
    zIndex: 40,
  },
});
