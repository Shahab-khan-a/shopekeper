import React, { useMemo, useState } from 'react';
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
import { CustomerKhataCard } from '@/components/CustomerKhataCard';
import { CustomerActionSheet } from '@/components/CustomerActionSheet';
import { CustomerModal, CustomerModalMode } from '@/components/CustomerModal';
import { HeroStatsCard } from '@/components/HeroStatsCard';
import { SubScreenHeader } from '@/components/SubScreenHeader';
import { Parchi } from '@/components/Parchi';
import { formatCompactPrice } from '@/utils/formatters';
import { Colors, Shadows, Spacing } from '@/constants/theme';
import { SearchBar } from '@/components/ui/SearchBar';
import { EmptyState } from '@/components/ui/EmptyState';

type KhataFilter = 'all' | 'pending' | 'overdue' | 'settled';

const OVERDUE_DAYS = 7;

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
  } = useShop();
  const theme = settings.darkMode ? Colors.dark : Colors.light;
  const isUrdu = language === 'ur';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<KhataFilter>('all');
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerKhata | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [customerModalMode, setCustomerModalMode] = useState<CustomerModalMode>('add_customer');
  const [actionSheetCustomerId, setActionSheetCustomerId] = useState<string | null>(null);
  const actionSheetCustomer = useMemo(
    () => khata.find((c) => c.id === actionSheetCustomerId) || null,
    [khata, actionSheetCustomerId]
  );



  const pendingCount = useMemo(() => khata.filter((c) => c.totalDebt > 0).length, [khata]);
  const settledCount = useMemo(() => khata.filter((c) => c.totalDebt <= 0).length, [khata]);
  const overdueCustomers = useMemo(() => khata.filter(isOverdueCustomer), [khata]);

  const recoveredThisMonth = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    let sum = 0;
    khata.forEach((c) => {
      c.transactions?.forEach((tx) => {
        if (tx.type !== 'payment_received' && tx.type !== 'payment') return;
        const d = new Date(tx.date);
        if (d.getFullYear() === y && d.getMonth() === m) sum += tx.amount;
      });
    });
    return sum;
  }, [khata]);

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
      return (b.totalDebt || 0) - (a.totalDebt || 0);
    });
  }, [khata, searchQuery, selectedFilter]);

  const handleRecordPayment = (customer: CustomerKhata) => {
    setSelectedCustomer(customer);
    setIsPaymentModalOpen(true);
  };

  const handleOpenAddCustomer = () => {
    setSelectedCustomer(null);
    setCustomerModalMode('add_customer');
    setIsCustomerModalOpen(true);
  };

  const handleOpenAddCredit = (customer: CustomerKhata) => {
    setSelectedCustomer(customer);
    setCustomerModalMode('add_credit');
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
        title: isUrdu ? 'گاہک محفوظ ہو گیا' : 'Customer Saved',
        message: isUrdu
          ? `${data.nameUrdu || data.name} کو کھاتے میں کامیابی سے شامل کر دیا گیا۔`
          : `${data.name} has been added to customer ledger.`,
      });
    } catch (err) {
      console.error('[KhataScreen] Error saving customer:', err);
      showAlert({
        type: 'warning',
        title: isUrdu ? 'محفوظ نہیں ہو سکا' : 'Could Not Save Customer',
        message: isUrdu ? 'گاہک محفوظ کرنے میں خرابی پیش آگئی۔ دوبارہ کوشش کریں۔' : 'Failed to save customer. Please try again.',
      });
    }
  };

  const handleSaveCredit = async (customerId: string, amount: number, note?: string) => {
    try {
      await addCustomerCredit(customerId, amount, note);
      showAlert({
        type: 'success',
        title: isUrdu ? 'ادھار درج ہو گیا' : 'Credit Recorded',
        message: isUrdu
          ? `${settings.currencySymbol}${amount.toLocaleString()} کا نیا ادھار درج کر دیا گیا۔`
          : `Added ${settings.currencySymbol}${amount.toLocaleString()} credit entry.`,
      });
    } catch (err) {
      console.error('[KhataScreen] Error recording credit:', err);
      showAlert({
        type: 'warning',
        title: isUrdu ? 'ادھار درج نہیں ہو سکا' : 'Could Not Record Credit',
        message: isUrdu ? 'ادھار کی انٹری محفوظ کرنے میں خرابی پیش آگئی۔ دوبارہ کوشش کریں۔' : 'Failed to record credit entry. Please try again.',
      });
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <SubScreenHeader
        title={isUrdu ? 'ادھار کھاتہ' : 'Khata'}
        subtitle={`${khata.length} ${isUrdu ? 'گاہک' : khata.length === 1 ? 'customer' : 'customers'}`}
        onBack={() => setActiveTab('dashboard')}
        rightElement={<Parchi mood="nod" size={40} animated />}
      />
      <ScrollView
        style={styles.khataMainScroll}
        stickyHeaderIndices={[1]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.khataScrollContent}>
        {/* Index 0: Executive Hero Ledger Summary Card */}
        <View style={styles.topSection}>
          <View style={styles.heroCardShadowWrap}>
            <HeroStatsCard
              bgImage={require('../../assets/images/khata-card-bg.jpg')}
              isDark={settings.darkMode}
              tone="rich"
              fallbackBg={settings.darkMode ? '#4C0519' : '#9F1239'}
              borderColor={
                settings.darkMode
                  ? 'rgba(251, 113, 133, 0.28)'
                  : 'rgba(190, 18, 60, 0.24)'
              }
              scrimColor={
                settings.darkMode
                  ? 'rgba(15, 23, 42, 0.42)'
                  : 'rgba(69, 10, 26, 0.22)'
              }
              dotColor={totalUdhaarReceivable > 0 ? '#FDE047' : '#4ADE80'}
              eyebrow={isUrdu ? 'کل واجب الادا ادھار' : 'UDHAAR RECEIVABLE'}
              eyebrowColor="#FFE4E6"
              pillText={
                pendingCount === 0
                  ? isUrdu
                    ? 'تمام صاف ✓'
                    : 'All Clear ✓'
                  : isUrdu
                    ? `${pendingCount} ادھار کھاتے`
                    : `${pendingCount} ${pendingCount === 1 ? 'due account' : 'due accounts'}`
              }
              pillBg="rgba(15, 23, 42, 0.34)"
              pillBorder="rgba(255, 255, 255, 0.28)"
              pillTextColor="#FFFFFF"
              currencySymbol={settings.currencySymbol}
              currencyColor="#FECDD3"
              heroValue={totalUdhaarReceivable.toLocaleString()}
              heroValueColor="#FFFFFF"
              dividerColor="rgba(255, 255, 255, 0.2)"
              metrics={[
                {
                  label: isUrdu ? 'اس ماہ وصولی' : 'Received (Mo)',
                  value: `${settings.currencySymbol}${formatCompactPrice(recoveredThisMonth)}`,
                  valueColor: '#6EE7B7',
                },
                {
                  label: isUrdu ? 'ادھار گاہک' : 'Due Accounts',
                  value: String(pendingCount),
                  valueColor: '#FFFFFF',
                },
                overdueCustomers.length > 0
                  ? {
                      label: isUrdu ? '7+ دن تاخیر' : 'Overdue 7d+',
                      value: String(overdueCustomers.length),
                      valueColor: '#FDE047',
                    }
                  : {
                      label: isUrdu ? 'صاف کھاتے' : 'Settled',
                      value: String(settledCount),
                      valueColor: '#A7F3D0',
                    },
              ]}
            />
          </View>
        </View>

        {/* Index 1: Sticky Search Bar (Pins firmly to the top on scroll) */}
        <View
          style={[
            styles.stickySearchWrap,
            { backgroundColor: theme.background },
          ]}>
          <View style={styles.stickySearchInner}>
            <SearchBar
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder={
                isUrdu
                  ? 'گاہک کا نام یا نمبر تلاش کریں...'
                  : 'Search by name or phone...'
              }
              height={42}
            />
          </View>
        </View>

        {/* Index 2: Centered Filter Tabs */}
        <View style={styles.contentWrap}>
          <View style={[styles.tabsHeaderContainer, { borderBottomColor: settings.darkMode ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)' }]}>
            <View style={styles.tabsHeaderRow}>
              <Pressable
                onPress={() => setSelectedFilter('all')}
                style={[
                  styles.tabItem,
                  selectedFilter === 'all' && styles.tabItemActive,
                ]}>
                <Ionicons
                  name="people"
                  size={16}
                  color={selectedFilter === 'all' ? '#16A34A' : theme.textSecondary}
                />
                <Text
                  style={[
                    styles.tabItemText,
                    { color: selectedFilter === 'all' ? '#16A34A' : theme.textSecondary },
                    selectedFilter === 'all' && styles.tabItemTextActive,
                  ]}>
                  {isUrdu ? `تمام گاہک (${khata.length})` : `Customers (${khata.length})`}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setSelectedFilter('pending')}
                style={[
                  styles.tabItem,
                  selectedFilter === 'pending' && styles.tabItemActive,
                ]}>
                <Ionicons
                  name="alert-circle"
                  size={16}
                  color={selectedFilter === 'pending' ? '#DC2626' : theme.textSecondary}
                />
                <Text
                  style={[
                    styles.tabItemText,
                    { color: selectedFilter === 'pending' ? '#DC2626' : theme.textSecondary },
                    selectedFilter === 'pending' && styles.tabItemTextActive,
                  ]}>
                  {isUrdu ? `ادھار والے (${pendingCount})` : `Due Accounts (${pendingCount})`}
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Subheader: "Customers" section header with "Res All" reset link */}
          <View style={styles.subHeaderBar}>
            <Text style={[styles.subHeaderTitle, { color: theme.text }]}>
              {isUrdu ? 'گاہکوں کی فہرست' : 'Customers'}
            </Text>
            {selectedFilter !== 'all' || searchQuery ? (
              <Pressable onPress={() => { setSelectedFilter('all'); setSearchQuery(''); }}>
                <Text style={styles.resetAllLink}>
                  {isUrdu ? 'تمام دکھائیں' : 'Res All'}
                </Text>
              </Pressable>
            ) : (
              <Text style={[styles.resetAllLink, { color: theme.textSecondary }]}>
                {filteredCustomers.length} {isUrdu ? 'کل' : 'Total'}
              </Text>
            )}
          </View>

          {filteredCustomers.length === 0 ? (
            <EmptyState
              icon="people-outline"
              title={t('noKhataFound')}
              subtitle={
                searchQuery
                  ? isUrdu
                    ? 'مختلف نام یا فون نمبر سے تلاش کریں'
                    : 'Try a different name or phone number.'
                  : isUrdu
                    ? 'ابھی کوئی اُدھار کھاتہ نہیں ہے'
                    : 'No customers match the current filter.'
              }
              actionLabel={
                !searchQuery && selectedFilter === 'all'
                  ? isUrdu
                    ? '+ نیا گاہک درج کریں'
                    : '+ Add customer'
                  : undefined
              }
              onAction={
                !searchQuery && selectedFilter === 'all' ? handleOpenAddCustomer : undefined
              }
            />
          ) : (
            <View style={styles.customersList}>
              {filteredCustomers.map((customer) => (
                <CustomerKhataCard
                  key={customer.id}
                  customer={customer}
                  onPress={(c) => setActionSheetCustomerId(c.id)}
                />
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {/* ── Floating Add Customer Button (Matching Reference Design) ── */}
      <Pressable
        onPress={handleOpenAddCustomer}
        accessibilityRole="button"
        accessibilityLabel={isUrdu ? 'نیا گاہک شامل کریں' : 'Add Customer'}
        style={({ pressed }) => [
          styles.floatingAddCustomerBtn,
          pressed && { transform: [{ scale: 0.95 }] },
        ]}>
        <Ionicons name="add" size={18} color="#FFFFFF" />
        <Text style={styles.floatingAddCustomerText}>
          {isUrdu ? 'نیا گاہک' : 'Add Customer'}
        </Text>
      </Pressable>

      {/* ── Customer Detail & Quick Actions Bottom Sheet ── */}
      <CustomerActionSheet
        visible={actionSheetCustomer !== null}
        customer={actionSheetCustomer}
        onClose={() => setActionSheetCustomerId(null)}
      />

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
  khataMainScroll: {
    flex: 1,
  },
  khataScrollContent: {
    flexGrow: 1,
    paddingBottom: 96,
  },
  topSection: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 8,
    paddingBottom: 6,
    maxWidth: 720,
    marginHorizontal: 'auto',
    width: '100%',
  },
  heroCardShadowWrap: {
    borderRadius: 22,
    ...Shadows.md,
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
  tabsHeaderContainer: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 1,
    marginBottom: 8,
  },
  tabsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  tabItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderBottomWidth: 2.5,
    borderBottomColor: 'transparent',
  },
  tabItemActive: {
    borderBottomColor: '#16A34A',
  },
  tabItemText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  tabItemTextActive: {
    fontWeight: '800',
  },
  subHeaderBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 2,
    marginBottom: 6,
  },
  subHeaderTitle: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  resetAllLink: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#16A34A',
  },
  contentWrap: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: 4,
    maxWidth: 720,
    marginHorizontal: 'auto',
    width: '100%',
  },
  customersScroll: {
    flex: 1,
  },
  customersList: {
    gap: 10,
    paddingBottom: 28,
  },
  floatingAddCustomerBtn: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#16A34A',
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
