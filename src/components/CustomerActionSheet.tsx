import { Colors, Shadows, Spacing, Typography } from '@/constants/theme';
import { useShop } from '@/context/ShopContext';
import { useKeyboardOffset } from '@/hooks/use-keyboard-offset';
import { CustomerKhata, KhataTransaction } from '@/types';
import { playCashRegisterChime } from '@/utils/soundbox';
import { openWhatsAppWithMessage } from '@/utils/whatsapp';
import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface CustomerActionSheetProps {
  visible: boolean;
  customer: CustomerKhata | null;
  onClose: () => void;
  onRecordPayment?: (customer: CustomerKhata) => void;
  onAddCredit?: (customer: CustomerKhata) => void;
}

const AVATAR_PALETTES = [
  { bg: '#DBEAFE', text: '#1D4ED8' },
  { bg: '#FEF3C7', text: '#B45309' },
  { bg: '#DCFCE7', text: '#15803D' },
  { bg: '#FCE7F3', text: '#BE185D' },
  { bg: '#EDE9FE', text: '#6D28D9' },
  { bg: '#E0F2FE', text: '#0369A1' },
];

function getAvatarPalette(id: string, name: string) {
  let hash = 0;
  const str = (id || '') + (name || '');
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_PALETTES[Math.abs(hash) % AVATAR_PALETTES.length];
}

const QUICK_PAY_INCREMENTS = [500, 1000, 2000, 5000];
const QUICK_UDHAAR_INCREMENTS = [100, 500, 1000, 2000];

type SubSection = 'menu' | 'payment' | 'credit' | 'history';
type HistoryFilter = 'all' | 'payment' | 'credit';

export const CustomerActionSheet: React.FC<CustomerActionSheetProps> = ({
  visible,
  customer,
  onClose,
}) => {
  const {
    settings,
    language,
    addCustomerPayment,
    addCustomerCredit,
    showAlert,
  } = useShop();

  const theme = settings.darkMode ? Colors.dark : Colors.light;
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const keyboardOffset = useKeyboardOffset(visible);
  const isUrdu = language === 'ur';

  // Section navigation state: 'menu' | 'payment' | 'credit' | 'history'
  const [activeSection, setActiveSection] = useState<SubSection>('menu');
  const slideAnim = useRef(new Animated.Value(0)).current;

  // Scroll ref for auto-scrolling when focused on lower inputs
  const formScrollRef = useRef<ScrollView>(null);

  // History filter
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all');

  // Form states for Receive Payment
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState<'cash' | 'online'>('cash');
  const [paymentNote, setPaymentNote] = useState('');
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);

  // Form states for Add Udhaar
  const [creditAmount, setCreditAmount] = useState('');
  const [creditNote, setCreditNote] = useState('');
  const [isSubmittingCredit, setIsSubmittingCredit] = useState(false);

  // ── History Summary Computations (Must be declared before any conditional return) ──
  const totalPaid = useMemo(() => {
    return (customer?.transactions || [])
      .filter((t) => t.type === 'payment' || t.type === 'payment_received')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [customer?.transactions]);

  const totalCredit = useMemo(() => {
    return (customer?.transactions || [])
      .filter((t) => t.type === 'credit' || t.type === 'credit_sale')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [customer?.transactions]);

  const filteredTransactions = useMemo(() => {
    const list = [...(customer?.transactions || [])].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
    if (historyFilter === 'payment') {
      return list.filter((t) => t.type === 'payment' || t.type === 'payment_received');
    }
    if (historyFilter === 'credit') {
      return list.filter((t) => t.type === 'credit' || t.type === 'credit_sale');
    }
    return list;
  }, [customer?.transactions, historyFilter]);

  if (!customer) return null;

  const rawBalance = customer.balance ?? customer.totalDebt ?? 0;
  const hasAdvance = rawBalance < 0;
  const advanceAmount = hasAdvance ? Math.abs(rawBalance) : 0;
  const isSettled = customer.totalDebt <= 0 && !hasAdvance;

  const primaryName = isUrdu && customer.nameUrdu ? customer.nameUrdu : customer.name;
  const secondaryName = isUrdu && customer.nameUrdu ? customer.name : customer.nameUrdu;
  const avatarPalette = getAvatarPalette(customer.id, customer.name);

  const billCount = customer.transactions?.filter(
    (tx) => tx.type === 'credit_sale' || tx.type === 'credit'
  ).length || 0;

  const lastTx = customer.transactions?.length
    ? [...customer.transactions].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      )[0]
    : null;

  const lastTxLabel = () => {
    if (!lastTx) return null;
    const isPayment = lastTx.type === 'payment_received' || lastTx.type === 'payment';
    const d = new Date(lastTx.date);
    const dateStr = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    if (isPayment) {
      return `${settings.currencySymbol}${lastTx.amount.toLocaleString()} · ${dateStr}`;
    }
    if (lastTx.billNumber) return `#${lastTx.billNumber} · ${dateStr}`;
    return dateStr;
  };



  // ── Navigation Slide Helpers ──
  const goToSection = (section: SubSection) => {
    setActiveSection(section);
    if (section === 'payment') {
      setPaymentAmount(customer.totalDebt > 0 ? String(customer.totalDebt) : '');
      setPaymentMode('cash');
      setPaymentNote('');
    } else if (section === 'credit') {
      setCreditAmount('');
      setCreditNote('');
    } else if (section === 'history') {
      setHistoryFilter('all');
    }
    Animated.spring(slideAnim, {
      toValue: 1,
      tension: 65,
      friction: 10,
      useNativeDriver: true,
    }).start();
  };

  const goBackToMenu = () => {
    Keyboard.dismiss();
    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      setActiveSection('menu');
      setPaymentAmount('');
      setPaymentNote('');
      setCreditAmount('');
      setCreditNote('');
    });
  };

  const handleClose = () => {
    Keyboard.dismiss();
    slideAnim.setValue(0);
    setActiveSection('menu');
    setPaymentAmount('');
    setPaymentNote('');
    setCreditAmount('');
    setCreditNote('');
    onClose();
  };

  // ── Action Handlers ──
  const handleConfirmPayment = async () => {
    const num = parseFloat(paymentAmount.trim());
    if (isNaN(num) || num <= 0) {
      showAlert({
        type: 'warning',
        title: isUrdu ? 'رقم درج کریں' : 'Enter Valid Amount',
        message: isUrdu
          ? 'براہ کرم وصول شدہ رقم درست طریقے سے درج کریں۔'
          : 'Please enter a valid payment amount greater than 0.',
      });
      return;
    }

    try {
      setIsSubmittingPayment(true);
      const noteWithMode = paymentMode === 'online'
        ? `[Online/UPI] ${paymentNote.trim()}`
        : paymentNote.trim() || undefined;

      await addCustomerPayment(customer.id, num, noteWithMode);
      playCashRegisterChime();

      showAlert({
        type: 'success',
        title: isUrdu ? 'وصولی محفوظ ہو گئی ✓' : 'Payment Recorded ✓',
        message: isUrdu
          ? `${primaryName} سے ${settings.currencySymbol} ${num.toLocaleString()} کی وصولی کامیابی سے درج ہو گئی۔`
          : `Received ${settings.currencySymbol} ${num.toLocaleString()} from ${primaryName}.`,
      });

      goBackToMenu();
    } catch (err: any) {
      showAlert({
        type: 'error',
        title: isUrdu ? 'خطا' : 'Error',
        message: err?.message || (isUrdu ? 'وصولی درج کرنے میں مسئلہ پیش آیا۔' : 'Failed to record payment.'),
      });
    } finally {
      setIsSubmittingPayment(false);
    }
  };

  const handleConfirmUdhaar = async () => {
    const num = parseFloat(creditAmount.trim());
    if (isNaN(num) || num <= 0) {
      showAlert({
        type: 'warning',
        title: isUrdu ? 'رقم درج کریں' : 'Enter Valid Amount',
        message: isUrdu
          ? 'براہ کرم ادھار کی رقم درست طریقے سے درج کریں۔'
          : 'Please enter a valid credit amount greater than 0.',
      });
      return;
    }

    try {
      setIsSubmittingCredit(true);
      await addCustomerCredit(customer.id, num, creditNote.trim() || undefined);

      showAlert({
        type: 'success',
        title: isUrdu ? 'ادھار درج ہو گیا ✓' : 'Udhaar Added ✓',
        message: isUrdu
          ? `${primaryName} کے کھاتے میں ${settings.currencySymbol} ${num.toLocaleString()} کا ادھار شامل کر دیا گیا۔`
          : `Added ${settings.currencySymbol} ${num.toLocaleString()} credit for ${primaryName}.`,
      });

      goBackToMenu();
    } catch (err: any) {
      showAlert({
        type: 'error',
        title: isUrdu ? 'خطا' : 'Error',
        message: err?.message || (isUrdu ? 'ادھار درج کرنے میں مسئلہ پیش آیا۔' : 'Failed to add credit.'),
      });
    } finally {
      setIsSubmittingCredit(false);
    }
  };

  const handlePhoneCall = () => {
    if (!customer.phone) return;
    Linking.openURL(`tel:${customer.phone}`).catch(() => {});
  };

  const sendWhatsAppReminder = () => {
    const msgLang = settings.whatsappReminderLanguage || language;
    const shopHeader =
      msgLang === 'ur' && settings.shopNameUrdu ? settings.shopNameUrdu : settings.shopName;
    const customerDisplayName =
      msgLang === 'ur' && customer.nameUrdu ? customer.nameUrdu : customer.name;
    const formattedAmount = `${settings.currencySymbol} ${Math.max(0, customer.totalDebt).toLocaleString()}`;

    const recentCreditTxs = (customer.transactions || [])
      .filter((t) => t.type === 'credit' || t.type === 'credit_sale')
      .slice(0, 3);

    let breakdownUr = '';
    let breakdownEn = '';

    if (recentCreditTxs.length > 0) {
      breakdownUr =
        '\n\n*حالیہ ادھار بلز:*\n' +
        recentCreditTxs
          .map((t) => {
            const d = new Date(t.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
            const bill = t.billNumber ? ` (بل #${t.billNumber})` : '';
            return `• ${d}${bill}: ${settings.currencySymbol}${t.amount.toLocaleString()}`;
          })
          .join('\n');

      breakdownEn =
        '\n\n*Recent Credit Purchases:*\n' +
        recentCreditTxs
          .map((t) => {
            const d = new Date(t.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
            const bill = t.billNumber ? ` (Bill #${t.billNumber})` : '';
            return `• ${d}${bill}: ${settings.currencySymbol}${t.amount.toLocaleString()}`;
          })
          .join('\n');
    }

    const customMsg = isUrdu
      ? `محترم ${customerDisplayName}،\n${shopHeader} کی طرف سے آپ کا واجب الادا ادھار بیلنس ${formattedAmount} ہے۔ برائے مہربانی جلد از جلد ادائیگی یقینی بنائیں۔ شکریہ!${breakdownUr}`
      : `Dear ${customerDisplayName},\nYour outstanding balance at ${shopHeader} is ${formattedAmount}. Please settle your due amount at your earliest convenience. Thank you!${breakdownEn}`;

    openWhatsAppWithMessage(customer.phone, customMsg);
  };

  // Sheet height: keeps sheet bounded between top safe area and keyboard without overflow
  const maxAvailableHeight = Math.max(
    280,
    windowHeight - keyboardOffset - Math.max(insets.top, 20)
  );
  const sheetHeight = Math.min(windowHeight * 0.90, 640, maxAvailableHeight);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={activeSection === 'menu' ? handleClose : goBackToMenu}>
      <KeyboardAvoidingView
        style={[styles.modalRoot, { paddingBottom: keyboardOffset }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        enabled={Platform.OS === 'ios'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}>
        {/* Backdrop */}
        <Pressable
          style={styles.backdrop}
          onPress={activeSection === 'menu' ? handleClose : goBackToMenu}
        />

        {/* Bottom Sheet Container */}
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.card,
              borderColor: settings.darkMode ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
              height: sheetHeight,
              paddingBottom: keyboardOffset > 0 ? 12 : Math.max(insets.bottom, 16) + 4,
            },
          ]}>
          {/* Top Drag Handle */}
          <View style={styles.handleWrap}>
            <View
              style={[
                styles.handleBar,
                {
                  backgroundColor: settings.darkMode
                    ? 'rgba(255,255,255,0.2)'
                    : '#CBD5E1',
                },
              ]}
            />
          </View>

          {/* ── Slideable Viewports Container ── */}
          <View style={styles.viewportsWrapper}>
            {/* ════════════════════════════════════════════════════════
                VIEW 1: MAIN ACTION MENU (Layer 0)
            ════════════════════════════════════════════════════════ */}
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                {
                  transform: [
                    {
                      translateX: slideAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, -windowWidth * 0.28],
                      }),
                    },
                  ],
                  opacity: slideAnim.interpolate({
                    inputRange: [0, 0.7, 1],
                    outputRange: [1, 0.2, 0],
                  }),
                },
              ]}
              pointerEvents={activeSection === 'menu' ? 'auto' : 'none'}>
              {/* Customer Header Row */}
              <View style={styles.customerHeaderRow}>
                <View style={[styles.avatar, { backgroundColor: avatarPalette.bg }]}>
                  <Ionicons name="person" size={24} color={avatarPalette.text} />
                  {isSettled ? (
                    <View style={styles.avatarCheckBadge}>
                      <Ionicons name="checkmark" size={10} color="#FFFFFF" />
                    </View>
                  ) : null}
                </View>

                <View style={styles.headerInfo}>
                  <View style={styles.nameRow}>
                    <Text
                      style={[
                        styles.primaryName,
                        {
                          color: theme.text,
                          fontFamily: isUrdu && customer.nameUrdu ? Typography.urduFontFamily : undefined,
                        },
                      ]}
                      numberOfLines={1}>
                      {primaryName}
                    </Text>
                    {secondaryName ? (
                      <Text style={[styles.secondaryName, { color: theme.textSecondary }]} numberOfLines={1}>
                        ({secondaryName})
                      </Text>
                    ) : null}
                  </View>

                  <Text style={[styles.phoneLine, { color: theme.textSecondary }]} numberOfLines={1}>
                    {customer.phone || (billCount > 0 ? `${billCount} ${isUrdu ? 'بلز' : 'bills'}` : (isUrdu ? 'کھاتہ فعال' : 'Active Account'))}
                  </Text>
                </View>

                <Pressable
                  onPress={handleClose}
                  hitSlop={8}
                  style={[
                    styles.closeBtn,
                    { backgroundColor: settings.darkMode ? 'rgba(255,255,255,0.08)' : '#F1F5F9' },
                  ]}>
                  <Ionicons name="close" size={18} color={theme.textSecondary} />
                </Pressable>
              </View>

              <ScrollView
                style={styles.sheetScroll}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.menuScrollContent}>
                {/* Hero Balance Banner */}
                <View
                  style={[
                    styles.heroBalanceCard,
                    {
                      backgroundColor: isSettled || hasAdvance
                        ? settings.darkMode ? 'rgba(16, 185, 129, 0.12)' : '#F0FDF4'
                        : settings.darkMode ? 'rgba(239, 68, 68, 0.12)' : '#FFF1F2',
                      borderColor: isSettled || hasAdvance
                        ? settings.darkMode ? 'rgba(16, 185, 129, 0.28)' : '#DCFCE7'
                        : settings.darkMode ? 'rgba(239, 68, 68, 0.28)' : '#FFE4E6',
                    },
                  ]}>
                  <View style={styles.heroBalanceHeader}>
                    <Ionicons
                      name={isSettled || hasAdvance ? 'checkmark-circle' : 'alert-circle'}
                      size={16}
                      color={isSettled || hasAdvance ? '#16A34A' : '#DC2626'}
                    />
                    <Text
                      style={[
                        styles.heroBalanceLabel,
                        { color: isSettled || hasAdvance ? '#15803D' : '#991B1B' },
                      ]}>
                      {isSettled
                        ? (isUrdu ? 'حساب بالکل صاف ہے' : 'ACCOUNT SETTLED')
                        : hasAdvance
                          ? (isUrdu ? 'پیشگی رقم موجود ہے' : 'ADVANCE BALANCE')
                          : (isUrdu ? 'کل واجب الادا ادھار' : 'TOTAL DUE (UDHAAR)')}
                    </Text>
                  </View>

                  <Text
                    style={[
                      styles.heroBalanceAmount,
                      { color: isSettled || hasAdvance ? '#16A34A' : '#DC2626' },
                    ]}>
                    {hasAdvance ? '+' : isSettled ? '' : '-'}
                    {settings.currencySymbol}
                    {hasAdvance
                      ? advanceAmount.toLocaleString()
                      : isSettled
                        ? '0'
                        : Math.max(0, customer.totalDebt).toLocaleString()}
                  </Text>

                  <Text style={[styles.heroBalanceSub, { color: theme.textSecondary }]}>
                    {lastTxLabel()
                      ? `${isUrdu ? 'آخری لین دین' : 'Last activity'}: ${lastTxLabel()}`
                      : (isUrdu ? 'کھاتہ اپ ٹو ڈیٹ ہے' : 'Account is active and ready')}
                  </Text>
                </View>

                {/* Section Header: Choose Action */}
                <Text style={[styles.sectionHeading, { color: theme.textSecondary }]}>
                  {isUrdu ? 'کیا کرنا چاہتے ہیں؟' : 'CHOOSE ACTION'}
                </Text>

                {/* ── 3 PRIMARY ACTION BLOCKS (Including Dedicated History Section) ── */}
                <View style={styles.primaryActionsWrap}>
                  {/* Green Action Card: Receive Payment / وصولی درج کریں */}
                  <Pressable
                    onPress={() => goToSection('payment')}
                    style={({ pressed }) => [
                      styles.actionBlockCard,
                      {
                        backgroundColor: '#16A34A',
                        borderColor: '#15803D',
                      },
                      Shadows.sm,
                      pressed && { transform: [{ scale: 0.985 }], opacity: 0.92 },
                    ]}>
                    <View style={[styles.actionIconCircle, { backgroundColor: 'rgba(255, 255, 255, 0.2)' }]}>
                      <Ionicons name="cash" size={22} color="#FFFFFF" />
                    </View>
                    <View style={styles.actionTextWrap}>
                      <Text style={[styles.actionTitle, { color: '#FFFFFF' }]}>
                        {isUrdu ? 'وصولی درج کریں (پیسے ملے)' : 'Receive Payment (Got Cash)'}
                      </Text>
                      <Text style={[styles.actionDesc, { color: 'rgba(255, 255, 255, 0.88)' }]}>
                        {isUrdu ? 'گاہک بقایا ادھار جمع کرا رہا ہے' : 'Customer is paying cash to clear dues'}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
                  </Pressable>

                  {/* Red Action Card: Add Udhaar / ادھار درج کریں (No "new"!) */}
                  <Pressable
                    onPress={() => goToSection('credit')}
                    style={({ pressed }) => [
                      styles.actionBlockCard,
                      {
                        backgroundColor: '#DC2626',
                        borderColor: '#B91C1C',
                      },
                      Shadows.sm,
                      pressed && { transform: [{ scale: 0.985 }], opacity: 0.92 },
                    ]}>
                    <View style={[styles.actionIconCircle, { backgroundColor: 'rgba(255, 255, 255, 0.2)' }]}>
                      <Ionicons name="add-circle" size={22} color="#FFFFFF" />
                    </View>
                    <View style={styles.actionTextWrap}>
                      <Text style={[styles.actionTitle, { color: '#FFFFFF' }]}>
                        {isUrdu ? 'ادھار درج کریں' : 'Add Udhaar (Gave Credit)'}
                      </Text>
                      <Text style={[styles.actionDesc, { color: 'rgba(255, 255, 255, 0.88)' }]}>
                        {isUrdu ? 'گاہک کھاتے پر سودا لے جا رہا ہے' : 'Customer is taking items on credit'}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
                  </Pressable>

                  {/* Compact Secondary Action Button: Recent Transactions */}
                  <Pressable
                    onPress={() => goToSection('history')}
                    style={({ pressed }) => [
                      styles.compactHistoryBtn,
                      {
                        backgroundColor: settings.darkMode ? 'rgba(99, 102, 241, 0.1)' : '#F1F5F9',
                        borderColor: settings.darkMode ? 'rgba(99, 102, 241, 0.25)' : '#E2E8F0',
                      },
                      pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] },
                    ]}>
                    <View style={styles.compactHistoryLeft}>
                      <View
                        style={[
                          styles.compactHistoryIconWrap,
                          { backgroundColor: settings.darkMode ? 'rgba(99, 102, 241, 0.2)' : '#E0E7FF' },
                        ]}>
                        <Ionicons name="receipt-outline" size={16} color="#6366F1" />
                      </View>
                      <Text style={[styles.compactHistoryTitle, { color: theme.text }]}>
                        {isUrdu ? 'سابقہ لین دین کی تفصیل' : 'Recent Transactions'}
                      </Text>
                      <View style={styles.compactHistoryBadge}>
                        <Text style={styles.compactHistoryBadgeText}>
                          {customer.transactions?.length || 0}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.compactHistoryRight}>
                      <Text style={[styles.compactHistoryHint, { color: theme.textSecondary }]}>
                        {isUrdu ? 'دیکھیں' : 'View'}
                      </Text>
                      <Ionicons name="chevron-forward" size={15} color={theme.textSecondary} />
                    </View>
                  </Pressable>
                </View>

                {/* Quick Shortcuts Row: WhatsApp & Call */}
                {customer.phone ? (
                  <View style={styles.quickShortcutsRow}>
                    {!isSettled && (
                      <Pressable
                        onPress={sendWhatsAppReminder}
                        style={({ pressed }) => [
                          styles.shortcutBtn,
                          {
                            backgroundColor: settings.darkMode ? '#064E3B' : '#DCFCE7',
                            borderColor: settings.darkMode ? '#059669' : '#86EFAC',
                          },
                          pressed && { opacity: 0.88 },
                        ]}>
                        <Ionicons name="logo-whatsapp" size={18} color={settings.darkMode ? '#34D399' : '#15803D'} />
                        <Text style={[styles.shortcutBtnText, { color: settings.darkMode ? '#34D399' : '#15803D' }]}>
                          {isUrdu ? 'واٹس ایپ یاد دہانی' : 'WhatsApp Reminder'}
                        </Text>
                      </Pressable>
                    )}

                    <Pressable
                      onPress={handlePhoneCall}
                      style={({ pressed }) => [
                        styles.shortcutBtn,
                        {
                          backgroundColor: settings.darkMode ? 'rgba(56, 189, 248, 0.12)' : '#EFF6FF',
                          borderColor: settings.darkMode ? 'rgba(56, 189, 248, 0.3)' : '#BFDBFE',
                          flex: isSettled ? 1 : undefined,
                        },
                        pressed && { opacity: 0.88 },
                      ]}>
                      <Ionicons name="call" size={16} color="#2563EB" />
                      <Text style={[styles.shortcutBtnText, { color: '#2563EB' }]}>
                        {isUrdu ? 'کال کریں' : 'Call Customer'}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </ScrollView>
            </Animated.View>

            {/* ════════════════════════════════════════════════════════
                VIEW 2: IN-SHEET SLIDING SUB-VIEWS (Payment, Udhaar, History)
            ════════════════════════════════════════════════════════ */}
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                {
                  transform: [
                    {
                      translateX: slideAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [windowWidth, 0],
                      }),
                    },
                  ],
                  opacity: slideAnim.interpolate({
                    inputRange: [0, 0.1, 1],
                    outputRange: [0, 0.6, 1],
                  }),
                },
              ]}
              pointerEvents={activeSection !== 'menu' ? 'auto' : 'none'}>
              {/* Sliding Sub-view Navigation Bar */}
              <View style={styles.subviewNavRow}>
                <Pressable
                  onPress={goBackToMenu}
                  hitSlop={8}
                  style={({ pressed }) => [
                    styles.backNavBtn,
                    {
                      backgroundColor: settings.darkMode ? 'rgba(255,255,255,0.08)' : '#F1F5F9',
                    },
                    pressed && { opacity: 0.75 },
                  ]}>
                  <Ionicons name="arrow-back" size={18} color={theme.text} />
                  <Text style={[styles.backNavText, { color: theme.text }]}>
                    {isUrdu ? 'واپسی' : 'Back'}
                  </Text>
                </Pressable>

                <View style={styles.subviewNavCenter}>
                  <Text style={[styles.subviewNavTitle, { color: theme.text }]}>
                    {activeSection === 'payment'
                      ? (isUrdu ? 'وصولی درج کریں' : 'Receive Payment')
                      : activeSection === 'credit'
                        ? (isUrdu ? 'ادھار درج کریں' : 'Add Udhaar')
                        : (isUrdu ? 'سابقہ لین دین کی تفصیل' : 'Previous Transactions')}
                  </Text>
                  <Text style={[styles.subviewNavSubtitle, { color: theme.textSecondary }]} numberOfLines={1}>
                    {primaryName}
                  </Text>
                </View>

                <Pressable
                  onPress={handleClose}
                  hitSlop={8}
                  style={[
                    styles.closeBtn,
                    { backgroundColor: settings.darkMode ? 'rgba(255,255,255,0.08)' : '#F1F5F9' },
                  ]}>
                  <Ionicons name="close" size={18} color={theme.textSecondary} />
                </Pressable>
              </View>

              {/* ────────────────────────────────────────────────────────
                  SUB-VIEW A: PREVIOUS TRANSACTIONS / FULL LEDGER STATEMENT
              ──────────────────────────────────────────────────────── */}
              {activeSection === 'history' ? (
                <View style={styles.historyContainer}>
                  {/* Financial Mini Statement Summary Strip */}
                  <View
                    style={[
                      styles.ledgerSummaryCard,
                      {
                        backgroundColor: settings.darkMode ? 'rgba(255,255,255,0.04)' : '#F8FAFC',
                        borderColor: settings.darkMode ? 'rgba(255,255,255,0.08)' : '#E2E8F0',
                      },
                    ]}>
                    <View style={styles.ledgerSummaryItem}>
                      <Text style={[styles.ledgerSummaryLabel, { color: '#DC2626' }]}>
                        {isUrdu ? 'کل ادھار' : 'Total Udhaar'}
                      </Text>
                      <Text style={[styles.ledgerSummaryValue, { color: '#DC2626' }]}>
                        {settings.currencySymbol}{totalCredit.toLocaleString()}
                      </Text>
                    </View>
                    <View style={styles.ledgerSummaryDivider} />
                    <View style={styles.ledgerSummaryItem}>
                      <Text style={[styles.ledgerSummaryLabel, { color: '#16A34A' }]}>
                        {isUrdu ? 'کل وصولی' : 'Total Received'}
                      </Text>
                      <Text style={[styles.ledgerSummaryValue, { color: '#16A34A' }]}>
                        {settings.currencySymbol}{totalPaid.toLocaleString()}
                      </Text>
                    </View>
                    <View style={styles.ledgerSummaryDivider} />
                    <View style={styles.ledgerSummaryItem}>
                      <Text style={[styles.ledgerSummaryLabel, { color: theme.textSecondary }]}>
                        {isUrdu ? 'بقایا بیلنس' : 'Balance Due'}
                      </Text>
                      <Text
                        style={[
                          styles.ledgerSummaryValue,
                          { color: customer.totalDebt > 0 ? '#DC2626' : '#16A34A' },
                        ]}>
                        {settings.currencySymbol}{Math.max(0, customer.totalDebt).toLocaleString()}
                      </Text>
                    </View>
                  </View>

                  {/* Filter Pills */}
                  <View style={styles.historyFilterRow}>
                    <Pressable
                      onPress={() => setHistoryFilter('all')}
                      style={[
                        styles.historyFilterPill,
                        historyFilter === 'all'
                          ? { backgroundColor: '#6366F1', borderColor: '#6366F1' }
                          : {
                              backgroundColor: settings.darkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC',
                              borderColor: settings.darkMode ? 'rgba(255,255,255,0.1)' : '#E2E8F0',
                            },
                      ]}>
                      <Text
                        style={[
                          styles.historyFilterPillText,
                          { color: historyFilter === 'all' ? '#FFFFFF' : theme.text },
                        ]}>
                        {isUrdu ? `تمام (${customer.transactions?.length || 0})` : `All (${customer.transactions?.length || 0})`}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => setHistoryFilter('payment')}
                      style={[
                        styles.historyFilterPill,
                        historyFilter === 'payment'
                          ? { backgroundColor: '#16A34A', borderColor: '#16A34A' }
                          : {
                              backgroundColor: settings.darkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC',
                              borderColor: settings.darkMode ? 'rgba(255,255,255,0.1)' : '#E2E8F0',
                            },
                      ]}>
                      <Text
                        style={[
                          styles.historyFilterPillText,
                          { color: historyFilter === 'payment' ? '#FFFFFF' : theme.text },
                        ]}>
                        {isUrdu ? 'وصولیاں (Payments)' : 'Payments'}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => setHistoryFilter('credit')}
                      style={[
                        styles.historyFilterPill,
                        historyFilter === 'credit'
                          ? { backgroundColor: '#DC2626', borderColor: '#DC2626' }
                          : {
                              backgroundColor: settings.darkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC',
                              borderColor: settings.darkMode ? 'rgba(255,255,255,0.1)' : '#E2E8F0',
                            },
                      ]}>
                      <Text
                        style={[
                          styles.historyFilterPillText,
                          { color: historyFilter === 'credit' ? '#FFFFFF' : theme.text },
                        ]}>
                        {isUrdu ? 'ادھار (Udhaar)' : 'Udhaar'}
                      </Text>
                    </Pressable>
                  </View>

                  {/* Scrollable Transaction List */}
                  <ScrollView
                    style={styles.historyListScroll}
                    showsVerticalScrollIndicator={true}
                    contentContainerStyle={styles.historyListContent}>
                    {filteredTransactions.length === 0 ? (
                      <View style={styles.historyEmptyBox}>
                        <Ionicons name="receipt-outline" size={36} color={theme.textSecondary} />
                        <Text style={[styles.historyEmptyTitle, { color: theme.text }]}>
                          {isUrdu ? 'کوئی ریکارڈ نہیں ملا' : 'No Transactions Found'}
                        </Text>
                        <Text style={[styles.historyEmptySub, { color: theme.textSecondary }]}>
                          {isUrdu
                            ? 'اس گاہک کا کوئی لین دین درج نہیں ہے۔'
                            : 'No entries recorded for this filter.'}
                        </Text>
                      </View>
                    ) : (
                      filteredTransactions.map((tx) => {
                        const isPayment = tx.type === 'payment_received' || tx.type === 'payment';
                        const d = new Date(tx.date);
                        const dateFormatted = d.toLocaleDateString(undefined, {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        });
                        const timeFormatted = d.toLocaleTimeString(undefined, {
                          hour: '2-digit',
                          minute: '2-digit',
                        });

                        return (
                          <View
                            key={tx.id}
                            style={[
                              styles.txStatementCard,
                              {
                                backgroundColor: isPayment
                                  ? settings.darkMode ? 'rgba(16, 185, 129, 0.08)' : '#F0FDF4'
                                  : settings.darkMode ? 'rgba(239, 68, 68, 0.08)' : '#FFF1F2',
                                borderColor: isPayment
                                  ? settings.darkMode ? 'rgba(16, 185, 129, 0.2)' : '#DCFCE7'
                                  : settings.darkMode ? 'rgba(239, 68, 68, 0.2)' : '#FEE2E2',
                              },
                            ]}>
                            {/* Left Badge */}
                            <View
                              style={[
                                styles.txStatementBadge,
                                { backgroundColor: isPayment ? '#16A34A' : '#DC2626' },
                              ]}>
                              <Ionicons
                                name={isPayment ? 'arrow-down' : 'arrow-up'}
                                size={16}
                                color="#FFFFFF"
                              />
                            </View>

                            {/* Middle Info */}
                            <View style={styles.txStatementCenter}>
                              <View style={styles.txStatementTitleRow}>
                                <Text
                                  style={[
                                    styles.txStatementTitle,
                                    { color: isPayment ? '#15803D' : '#991B1B' },
                                  ]}>
                                  {isPayment
                                    ? (isUrdu ? 'وصولی / ادائیگی' : 'Payment Received')
                                    : (isUrdu ? 'ادھار خریداری' : 'Credit Purchase')}
                                </Text>
                                {tx.billNumber ? (
                                  <View style={styles.txBillBadge}>
                                    <Text style={styles.txBillBadgeText}>#{tx.billNumber}</Text>
                                  </View>
                                ) : null}
                              </View>

                              <Text style={[styles.txStatementDateTime, { color: theme.textSecondary }]}>
                                {dateFormatted} · {timeFormatted}
                              </Text>

                              {tx.note ? (
                                <View style={styles.txNotePill}>
                                  <Ionicons name="pricetag-outline" size={11} color={theme.textSecondary} />
                                  <Text style={[styles.txNoteText, { color: theme.text }]} numberOfLines={2}>
                                    {tx.note}
                                  </Text>
                                </View>
                              ) : null}
                            </View>

                            {/* Right Amount */}
                            <View style={styles.txStatementRight}>
                              <Text
                                style={[
                                  styles.txStatementAmount,
                                  { color: isPayment ? '#16A34A' : '#DC2626' },
                                ]}>
                                {isPayment ? '+' : '-'}
                                {settings.currencySymbol}
                                {tx.amount.toLocaleString()}
                              </Text>
                            </View>
                          </View>
                        );
                      })
                    )}
                  </ScrollView>
                </View>
              ) : null}

              {/* ────────────────────────────────────────────────────────
                  SUB-VIEW B: FORMS WITH KEYBOARD-AVOIDING GENEROUS PADDING
              ──────────────────────────────────────────────────────── */}
              {activeSection === 'payment' || activeSection === 'credit' ? (
                <ScrollView
                  ref={formScrollRef}
                  style={styles.sheetScroll}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={styles.formScrollContent}>
                  {/* Current Outstanding Debt Callout */}
                  <View
                    style={[
                      styles.currentDebtCallout,
                      {
                        backgroundColor: activeSection === 'payment'
                          ? settings.darkMode ? 'rgba(16, 185, 129, 0.1)' : '#F0FDF4'
                          : settings.darkMode ? 'rgba(239, 68, 68, 0.1)' : '#FFF1F2',
                        borderColor: activeSection === 'payment'
                          ? settings.darkMode ? 'rgba(16, 185, 129, 0.25)' : '#BBF7D0'
                          : settings.darkMode ? 'rgba(239, 68, 68, 0.25)' : '#FECDD3',
                      },
                    ]}>
                    <Text
                      style={[
                        styles.currentDebtCalloutLabel,
                        { color: activeSection === 'payment' ? '#15803D' : '#991B1B' },
                      ]}>
                      {isUrdu ? 'موجودہ واجب الادا بقایا ادھار:' : 'Current Outstanding Balance:'}
                    </Text>
                    <Text
                      style={[
                        styles.currentDebtCalloutValue,
                        { color: activeSection === 'payment' ? '#16A34A' : '#DC2626' },
                      ]}>
                      {settings.currencySymbol} {Math.max(0, customer.totalDebt).toLocaleString()}
                    </Text>
                  </View>

                  {/* ── SUB-FORM 1: RECEIVE PAYMENT ── */}
                  {activeSection === 'payment' ? (
                    <View style={styles.formContainer}>
                      {/* 1-Tap Full Settlement Shortcut */}
                      {customer.totalDebt > 0 ? (
                        <Pressable
                          onPress={() => setPaymentAmount(String(customer.totalDebt))}
                          style={({ pressed }) => [
                            styles.fullSettlementBtn,
                            paymentAmount === String(customer.totalDebt) && styles.fullSettlementBtnActive,
                            pressed && { opacity: 0.9 },
                          ]}>
                          <Ionicons name="flash" size={15} color="#16A34A" />
                          <Text style={styles.fullSettlementText}>
                            {isUrdu
                              ? `مکمل بقایا ادا کریں (${settings.currencySymbol} ${customer.totalDebt.toLocaleString()})`
                              : `Full Due Amount (${settings.currencySymbol} ${customer.totalDebt.toLocaleString()})`}
                          </Text>
                        </Pressable>
                      ) : null}

                      {/* Big Amount Input Box */}
                      <Text style={[styles.inputFieldLabel, { color: theme.textSecondary }]}>
                        {isUrdu ? 'وصول شدہ رقم (روپے)' : 'Payment Amount'}
                      </Text>
                      <View
                        style={[
                          styles.bigAmountBox,
                          {
                            backgroundColor: settings.darkMode ? 'rgba(255,255,255,0.06)' : '#F8FAFC',
                            borderColor: '#16A34A',
                          },
                        ]}>
                        <Text style={styles.currencyPrefix}>{settings.currencySymbol}</Text>
                        <TextInput
                          value={paymentAmount}
                          onChangeText={setPaymentAmount}
                          keyboardType="decimal-pad"
                          placeholder="0"
                          placeholderTextColor={theme.textSecondary}
                          autoFocus
                          style={[
                            styles.bigAmountInput,
                            { color: theme.text },
                          ]}
                        />
                        {paymentAmount ? (
                          <Pressable onPress={() => setPaymentAmount('')} hitSlop={8}>
                            <Ionicons name="close-circle" size={20} color={theme.textSecondary} />
                          </Pressable>
                        ) : null}
                      </View>

                      {/* Quick Add Chips */}
                      <View style={styles.chipsRow}>
                        {QUICK_PAY_INCREMENTS.map((inc) => (
                          <Pressable
                            key={inc}
                            onPress={() => {
                              const cur = parseFloat(paymentAmount || '0') || 0;
                              setPaymentAmount(String(cur + inc));
                            }}
                            style={({ pressed }) => [
                              styles.incrementChip,
                              {
                                backgroundColor: settings.darkMode ? 'rgba(255,255,255,0.08)' : '#F1F5F9',
                                borderColor: settings.darkMode ? 'rgba(255,255,255,0.1)' : '#E2E8F0',
                              },
                              pressed && { opacity: 0.8 },
                            ]}>
                            <Text style={[styles.incrementChipText, { color: theme.text }]}>
                              +{inc}
                            </Text>
                          </Pressable>
                        ))}
                        <Pressable
                          onPress={() => setPaymentAmount('')}
                          style={[
                            styles.incrementChip,
                            { backgroundColor: settings.darkMode ? 'rgba(239,68,68,0.12)' : '#FEE2E2' },
                          ]}>
                          <Text style={[styles.incrementChipText, { color: '#DC2626' }]}>
                            {isUrdu ? 'صاف' : 'Clear'}
                          </Text>
                        </Pressable>
                      </View>

                      {/* Payment Mode (Cash vs Online) */}
                      <Text style={[styles.inputFieldLabel, { color: theme.textSecondary, marginTop: 12 }]}>
                        {isUrdu ? 'ادائیگی کا ذریعہ' : 'Payment Method'}
                      </Text>
                      <View style={styles.paymentMethodRow}>
                        <Pressable
                          onPress={() => setPaymentMode('cash')}
                          style={[
                            styles.paymentMethodPill,
                            paymentMode === 'cash'
                              ? { backgroundColor: '#16A34A', borderColor: '#16A34A' }
                              : {
                                  backgroundColor: settings.darkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC',
                                  borderColor: settings.darkMode ? 'rgba(255,255,255,0.1)' : '#E2E8F0',
                                },
                          ]}>
                          <Ionicons
                            name="cash"
                            size={17}
                            color={paymentMode === 'cash' ? '#FFFFFF' : theme.textSecondary}
                          />
                          <Text
                            style={[
                              styles.paymentMethodText,
                              { color: paymentMode === 'cash' ? '#FFFFFF' : theme.text },
                            ]}>
                            {isUrdu ? 'نقد (Cash)' : 'Cash'}
                          </Text>
                        </Pressable>

                        <Pressable
                          onPress={() => setPaymentMode('online')}
                          style={[
                            styles.paymentMethodPill,
                            paymentMode === 'online'
                              ? { backgroundColor: '#2563EB', borderColor: '#2563EB' }
                              : {
                                  backgroundColor: settings.darkMode ? 'rgba(255,255,255,0.05)' : '#F8FAFC',
                                  borderColor: settings.darkMode ? 'rgba(255,255,255,0.1)' : '#E2E8F0',
                                },
                          ]}>
                          <Ionicons
                            name="card-outline"
                            size={17}
                            color={paymentMode === 'online' ? '#FFFFFF' : theme.textSecondary}
                          />
                          <Text
                            style={[
                              styles.paymentMethodText,
                              { color: paymentMode === 'online' ? '#FFFFFF' : theme.text },
                            ]}>
                            {isUrdu ? 'آن لائن / بینک' : 'Online / Bank'}
                          </Text>
                        </Pressable>
                      </View>

                      {/* Note / Remarks with onFocus Auto-Scroll */}
                      <Text style={[styles.inputFieldLabel, { color: theme.textSecondary, marginTop: 12 }]}>
                        {isUrdu ? 'تفصیل یا حوالہ نوٹ (اختیاری)' : 'Note / Reference (Optional)'}
                      </Text>
                      <TextInput
                        value={paymentNote}
                        onChangeText={setPaymentNote}
                        onFocus={() => {
                          setTimeout(() => {
                            formScrollRef.current?.scrollToEnd({ animated: true });
                          }, 150);
                        }}
                        placeholder={isUrdu ? 'مثلاً بھائی نے جمع کرایا، بینک حوالہ وغیرہ' : 'e.g. Paid by brother, reference #'}
                        placeholderTextColor={theme.textSecondary}
                        style={[
                          styles.noteInput,
                          {
                            backgroundColor: settings.darkMode ? 'rgba(255,255,255,0.06)' : '#F8FAFC',
                            borderColor: settings.darkMode ? 'rgba(255,255,255,0.1)' : '#E2E8F0',
                            color: theme.text,
                          },
                        ]}
                      />

                      {/* Big Green Confirm Button */}
                      <Pressable
                        onPress={handleConfirmPayment}
                        disabled={isSubmittingPayment}
                        style={({ pressed }) => [
                          styles.submitActionBtn,
                          { backgroundColor: '#16A34A' },
                          pressed && { opacity: 0.9, transform: [{ scale: 0.985 }] },
                        ]}>
                        {isSubmittingPayment ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <>
                            <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
                            <Text style={styles.submitActionBtnText}>
                              {paymentAmount && parseFloat(paymentAmount) > 0
                                ? isUrdu
                                  ? `وصولی درج کریں · ${settings.currencySymbol} ${parseFloat(paymentAmount).toLocaleString()}`
                                  : `Confirm Payment · ${settings.currencySymbol} ${parseFloat(paymentAmount).toLocaleString()}`
                                : isUrdu
                                  ? 'وصولی محفوظ کریں'
                                  : 'Confirm Payment'}
                            </Text>
                          </>
                        )}
                      </Pressable>
                    </View>
                  ) : null}

                  {/* ── SUB-FORM 2: ADD UDHAAR (NO "NEW"!) ── */}
                  {activeSection === 'credit' ? (
                    <View style={styles.formContainer}>
                      {/* Big Amount Input Box */}
                      <Text style={[styles.inputFieldLabel, { color: theme.textSecondary }]}>
                        {isUrdu ? 'ادھار کی رقم (روپے)' : 'Udhaar Amount'}
                      </Text>
                      <View
                        style={[
                          styles.bigAmountBox,
                          {
                            backgroundColor: settings.darkMode ? 'rgba(255,255,255,0.06)' : '#F8FAFC',
                            borderColor: '#DC2626',
                          },
                        ]}>
                        <Text style={[styles.currencyPrefix, { color: '#DC2626' }]}>
                          {settings.currencySymbol}
                        </Text>
                        <TextInput
                          value={creditAmount}
                          onChangeText={setCreditAmount}
                          keyboardType="decimal-pad"
                          placeholder="0"
                          placeholderTextColor={theme.textSecondary}
                          autoFocus
                          style={[
                            styles.bigAmountInput,
                            { color: theme.text },
                          ]}
                        />
                        {creditAmount ? (
                          <Pressable onPress={() => setCreditAmount('')} hitSlop={8}>
                            <Ionicons name="close-circle" size={20} color={theme.textSecondary} />
                          </Pressable>
                        ) : null}
                      </View>

                      {/* Quick Add Chips */}
                      <View style={styles.chipsRow}>
                        {QUICK_UDHAAR_INCREMENTS.map((inc) => (
                          <Pressable
                            key={inc}
                            onPress={() => {
                              const cur = parseFloat(creditAmount || '0') || 0;
                              setCreditAmount(String(cur + inc));
                            }}
                            style={({ pressed }) => [
                              styles.incrementChip,
                              {
                                backgroundColor: settings.darkMode ? 'rgba(255,255,255,0.08)' : '#F1F5F9',
                                borderColor: settings.darkMode ? 'rgba(255,255,255,0.1)' : '#E2E8F0',
                              },
                              pressed && { opacity: 0.8 },
                            ]}>
                            <Text style={[styles.incrementChipText, { color: theme.text }]}>
                              +{inc}
                            </Text>
                          </Pressable>
                        ))}
                        <Pressable
                          onPress={() => setCreditAmount('')}
                          style={[
                            styles.incrementChip,
                            { backgroundColor: settings.darkMode ? 'rgba(239,68,68,0.12)' : '#FEE2E2' },
                          ]}>
                          <Text style={[styles.incrementChipText, { color: '#DC2626' }]}>
                            {isUrdu ? 'صاف' : 'Clear'}
                          </Text>
                        </Pressable>
                      </View>

                      {/* Item Description / Bill # Note with onFocus Auto-Scroll */}
                      <Text style={[styles.inputFieldLabel, { color: theme.textSecondary, marginTop: 14 }]}>
                        {isUrdu ? 'سودا تفصیل یا بل نمبر (اختیاری)' : 'Purchased Items or Bill # (Optional)'}
                      </Text>
                      <TextInput
                        value={creditNote}
                        onChangeText={setCreditNote}
                        onFocus={() => {
                          setTimeout(() => {
                            formScrollRef.current?.scrollToEnd({ animated: true });
                          }, 150);
                        }}
                        placeholder={isUrdu ? 'مثلاً آٹا 5 کلو، گھی 1 لیٹر، یا بل #123' : 'e.g. Atta 5kg, Cooking Oil 1L, or Bill #45'}
                        placeholderTextColor={theme.textSecondary}
                        style={[
                          styles.noteInput,
                          {
                            backgroundColor: settings.darkMode ? 'rgba(255,255,255,0.06)' : '#F8FAFC',
                            borderColor: settings.darkMode ? 'rgba(255,255,255,0.1)' : '#E2E8F0',
                            color: theme.text,
                          },
                        ]}
                      />

                      {/* Big Red Confirm Button */}
                      <Pressable
                        onPress={handleConfirmUdhaar}
                        disabled={isSubmittingCredit}
                        style={({ pressed }) => [
                          styles.submitActionBtn,
                          { backgroundColor: '#DC2626', marginTop: 18 },
                          pressed && { opacity: 0.9, transform: [{ scale: 0.985 }] },
                        ]}>
                        {isSubmittingCredit ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <>
                            <Ionicons name="add-circle" size={20} color="#FFFFFF" />
                            <Text style={styles.submitActionBtnText}>
                              {creditAmount && parseFloat(creditAmount) > 0
                                ? isUrdu
                                  ? `ادھار درج کریں · ${settings.currencySymbol} ${parseFloat(creditAmount).toLocaleString()}`
                                  : `Add Udhaar · ${settings.currencySymbol} ${parseFloat(creditAmount).toLocaleString()}`
                                : isUrdu
                                  ? 'ادھار محفوظ کریں'
                                  : 'Add Udhaar'}
                            </Text>
                          </>
                        )}
                      </Pressable>
                    </View>
                  ) : null}
                </ScrollView>
              ) : null}
            </Animated.View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    paddingTop: 8,
    paddingHorizontal: 16,
    overflow: 'hidden',
  },
  handleWrap: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  handleBar: {
    width: 44,
    height: 4.5,
    borderRadius: 999,
  },
  viewportsWrapper: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },

  // ── Customer Header ──
  customerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
    paddingBottom: 10,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarCheckBadge: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  headerInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  primaryName: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  secondaryName: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  phoneLine: {
    fontSize: 12,
    fontWeight: '500',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },

  sheetScroll: {
    flex: 1,
  },
  menuScrollContent: {
    paddingBottom: 24,
    gap: 12,
  },
  formScrollContent: {
    paddingBottom: 28,
    gap: 12,
  },

  // ── Hero Balance Card ──
  heroBalanceCard: {
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  heroBalanceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroBalanceLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  heroBalanceAmount: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  heroBalanceSub: {
    fontSize: 11.5,
    fontWeight: '500',
  },

  sectionHeading: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginTop: 4,
  },

  // ── Primary Action Cards ──
  primaryActionsWrap: {
    gap: 10,
  },
  actionBlockCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
    borderRadius: 16,
    borderWidth: 1.5,
    gap: 12,
  },
  actionIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTextWrap: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  compactHistoryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 2,
  },
  compactHistoryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  compactHistoryIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactHistoryTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  compactHistoryBadge: {
    backgroundColor: '#E0E7FF',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
  },
  compactHistoryBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#4338CA',
  },
  compactHistoryRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  compactHistoryHint: {
    fontSize: 12,
    fontWeight: '600',
  },
  actionTitle: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  actionDesc: {
    fontSize: 11.5,
    fontWeight: '500',
  },

  // ── Quick Contact Row ──
  quickShortcutsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 2,
  },
  shortcutBtn: {
    flex: 1,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 10,
  },
  shortcutBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },

  // ════════════════════════════════════════════════════════
  // SUBVIEW NAVIGATION & FORMS
  // ════════════════════════════════════════════════════════
  subviewNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingBottom: 10,
  },
  backNavBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  backNavText: {
    fontSize: 13,
    fontWeight: '700',
  },
  subviewNavCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  subviewNavTitle: {
    fontSize: 15.5,
    fontWeight: '800',
  },
  subviewNavSubtitle: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  currentDebtCallout: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  currentDebtCalloutLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  currentDebtCalloutValue: {
    fontSize: 14,
    fontWeight: '900',
  },
  formContainer: {
    gap: 8,
    paddingTop: 4,
  },
  fullSettlementBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#DCFCE7',
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 12,
  },
  fullSettlementBtnActive: {
    borderColor: '#16A34A',
    backgroundColor: '#BBF7D0',
  },
  fullSettlementText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#15803D',
  },
  inputFieldLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  bigAmountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 2,
    paddingHorizontal: 16,
    height: 58,
    gap: 8,
  },
  currencyPrefix: {
    fontSize: 22,
    fontWeight: '800',
    color: '#16A34A',
  },
  bigAmountInput: {
    flex: 1,
    fontSize: 26,
    fontWeight: '900',
    paddingVertical: 0,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 2,
  },
  incrementChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  incrementChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  paymentMethodRow: {
    flexDirection: 'row',
    gap: 10,
  },
  paymentMethodPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    height: 42,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  paymentMethodText: {
    fontSize: 13,
    fontWeight: '800',
  },
  noteInput: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 13.5,
    fontWeight: '500',
  },
  submitActionBtn: {
    height: 50,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 14,
    ...Shadows.md,
  },
  submitActionBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },

  // ════════════════════════════════════════════════════════
  // DEDICATED HISTORY / LEDGER STATEMENT SECTION
  // ════════════════════════════════════════════════════════
  historyContainer: {
    flex: 1,
    gap: 10,
  },
  ledgerSummaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  ledgerSummaryItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  ledgerSummaryDivider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(148, 163, 184, 0.3)',
  },
  ledgerSummaryLabel: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  ledgerSummaryValue: {
    fontSize: 14,
    fontWeight: '900',
  },
  historyFilterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  historyFilterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  historyFilterPillText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  historyListScroll: {
    flex: 1,
  },
  historyListContent: {
    paddingBottom: 24,
    gap: 8,
  },
  historyEmptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    gap: 8,
  },
  historyEmptyTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  historyEmptySub: {
    fontSize: 12,
    textAlign: 'center',
  },
  txStatementCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
  },
  txStatementBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txStatementCenter: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  txStatementTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  txStatementTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  txBillBadge: {
    backgroundColor: 'rgba(0,0,0,0.06)',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
  },
  txBillBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
  },
  txStatementDateTime: {
    fontSize: 11,
    fontWeight: '500',
  },
  txNotePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  txNoteText: {
    fontSize: 11,
    fontWeight: '500',
  },
  txStatementRight: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  txStatementAmount: {
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: -0.2,
  },
});
