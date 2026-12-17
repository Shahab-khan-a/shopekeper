import { Parchi } from '@/components/Parchi';
import { useShop } from '@/context/ShopContext';
import { trackEvent, trackScreenView } from '@/services/telemetryService';
import { Sale } from '@/types';
import { getPaymentBreakdown } from '@/utils/payment';
import { buildThermalReceiptHTML } from '@/utils/receiptHtml';
import { shareReceiptAsWhatsAppImage } from '@/utils/receiptImageShare';
import {
  buildBohaniShareText,
  openWhatsAppReceipt,
  openWhatsAppWithMessage,
} from '@/utils/whatsapp';
import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

type SaleWithBohani = Sale & { isBohani?: boolean };

interface BillSavedSheetProps {
  sale: SaleWithBohani | null;
  visible: boolean;
  onClose: () => void;
  onUndo: () => void;
}

// How many item rows fit before the list becomes a scroll area. The header,
// totals, stamp and footer never scroll — only the items do. In PRINT all
// items always render (the thermal HTML flows and paginates).
const VISIBLE_ITEM_ROWS = 6;
const ITEM_ROW_H = 38;

const ZIGZAG_POINTS = Array.from({ length: 21 }, (_, i) => `${i * 10},${i % 2 ? 9 : 0}`).join(' ');

export const BillSavedSheet: React.FC<BillSavedSheetProps> = ({ sale, visible, onClose, onUndo }) => {
  const { settings, language, user, t, showAlert } = useShop();
  const sym = settings.currencySymbol;
  const isUrdu = language === 'ur';

  const receiptCaptureRef = useRef<View>(null);
  const unfurl = useRef(new Animated.Value(0)).current;
  const stampAnim = useRef(new Animated.Value(0)).current;
  const [isPrinting, setIsPrinting] = useState(false);
  const [isSharingImage, setIsSharingImage] = useState(false);
  const [undoLeft, setUndoLeft] = useState(0);

  const breakdown = sale ? getPaymentBreakdown(sale) : { cleanPaid: 0, baki: 0, isSplit: false };
  const baki = breakdown.baki;
  const hasUdhaar = !!sale && (sale.paymentMethod === 'udhaar' || baki > 0);

  // Entrance: paper unfurls, then the stamp lands.
  useEffect(() => {
    if (visible && sale) {
      trackScreenView('bill_saved');
      unfurl.setValue(0);
      stampAnim.setValue(0);
      Animated.timing(unfurl, {
        toValue: 1,
        duration: 430,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
      Animated.spring(stampAnim, {
        toValue: 1,
        delay: 260,
        friction: 6,
        tension: 90,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, sale?.id]);

  // Undo window: 10 seconds, udhaar sales only (a wrong-customer safety net).
  useEffect(() => {
    if (!visible || !sale || !hasUdhaar) {
      setUndoLeft(0);
      return;
    }
    setUndoLeft(10);
    const iv = setInterval(() => {
      setUndoLeft((s) => {
        if (s <= 1) {
          clearInterval(iv);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [visible, sale?.id, hasUdhaar]);

  if (!sale) return null;

  const shopName =
    (isUrdu && settings.shopNameUrdu ? settings.shopNameUrdu : settings.shopName) ||
    (user?.displayName ? `${user.displayName}'s Store` : 'My Store');
  const formattedDate = new Date(sale.date).toLocaleString(isUrdu ? 'ur-PK' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const items = sale.items || [];
  const manyItems = items.length > VISIBLE_ITEM_ROWS;
  const change = Math.max(0, Number((sale as any).change || 0));
  const isPaid = !hasUdhaar;
  const stampText = hasUdhaar ? 'UDHAAR' : 'PAID';
  const stampColor = hasUdhaar ? '#B45309' : '#059669';

  const paperStyle = {
    opacity: unfurl,
    transform: [
      { translateY: unfurl.interpolate({ inputRange: [0, 1], outputRange: [-18, 0] }) },
      { scaleY: unfurl.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) },
    ],
  };
  const stampStyle = {
    opacity: stampAnim,
    transform: [
      { rotate: '-11deg' },
      { scale: stampAnim.interpolate({ inputRange: [0, 1], outputRange: [1.8, 1] }) },
    ],
  };

  const handlePrint = async () => {
    if (isPrinting) return;
    setIsPrinting(true);
    try {
      const html = buildThermalReceiptHTML(sale, settings, language, user?.displayName ?? undefined, '80mm');
      await Print.printAsync({ html });
      trackEvent('receipt_shared', { channel: 'print' });
    } catch {
      // Print cancelled or unavailable — the sheet stays open, nothing breaks.
    } finally {
      setIsPrinting(false);
    }
  };

  const handleShareWhatsAppImage = async () => {
    if (isSharingImage) return;
    setIsSharingImage(true);
    trackEvent('receipt_shared', { channel: 'whatsapp' });
    try {
      if (Platform.OS !== 'web') {
        unfurl.setValue(1);
        stampAnim.setValue(1);
        await new Promise<void>((resolve) => setTimeout(resolve, 60));
      }
      await shareReceiptAsWhatsAppImage({
        sale,
        settings,
        language,
        userDisplayName: user?.displayName ?? undefined,
        viewRef: receiptCaptureRef,
        dialogTitle: `${t('rcptSendBillPre')}${sale.billNumber}${t('rcptSendBillPost')}`,
        webShareText: `${t('rcptShareTextPre')}${shopName}`,
        onWebNotice: () => {
          showAlert({
            type: 'info',
            title: t('rcptImageSavedTitle'),
            message: `${t('rcptImageSavedPre')}Bill-${sale.billNumber}.png${t('rcptImageSavedPost')}`,
          });
        },
        onViewMissing: () => openWhatsAppReceipt(sale, settings, language === 'ur' ? 'ur' : 'en'),
        onErrorFallback: () => openWhatsAppReceipt(sale, settings, language === 'ur' ? 'ur' : 'en'),
      });
    } finally {
      setIsSharingImage(false);
    }
  };

  const handleBohaniShare = () => {
    const bohaniText = buildBohaniShareText({
      shopName,
      shopNameUrdu: settings.shopNameUrdu,
      amount: sale.grandTotal,
      currencySymbol: sym,
      isUrdu,
    });
    openWhatsAppWithMessage(undefined, bohaniText);
    trackEvent('receipt_shared', { channel: 'whatsapp_bohani' });
  };

  const renderItem = (it: (typeof items)[number], idx: number) => (
    <View key={idx} style={{ paddingVertical: 5 }}>
      <Text style={{ fontSize: 13.5, fontWeight: '700', color: '#1F2937' }} numberOfLines={1}>
        {it.product.name}
      </Text>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 1 }}>
        <Text style={{ fontSize: 11.5, color: '#6B7280', fontVariant: ['tabular-nums'] }}>
          {it.quantity} {it.product.unit} × {sym}
          {it.unitPrice.toLocaleString()}
        </Text>
        <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#1F2937', fontVariant: ['tabular-nums'] }}>
          {sym}
          {it.total.toLocaleString()}
        </Text>
      </View>
    </View>
  );

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(9,22,16,0.58)' }}>
        <Pressable style={{ position: 'absolute', inset: 0 }} onPress={onClose} />
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', padding: 16, paddingBottom: 20, gap: 12 }}
          showsVerticalScrollIndicator={false}>

        {/* ——— The receipt paper ——— */}
        <Animated.View style={paperStyle}>
          <View style={{ position: 'relative' }}>
            {/* Parchi peeks over the paper — paid bills only, never on udhaar */}
            {isPaid && (
              <View style={{ position: 'absolute', right: 14, top: -34, zIndex: 3 }}>
                <Parchi mood="present" size={56} animated />
              </View>
            )}
            <View
              ref={receiptCaptureRef}
              collapsable={false}
              style={{
                backgroundColor: '#FFFFFF',
                borderTopLeftRadius: 12,
                borderTopRightRadius: 12,
                overflow: 'hidden',
              }}>
              <View
                style={{
                  backgroundColor: '#FFFFFF',
                  paddingHorizontal: 18,
                  paddingTop: sale.isBohani ? 0 : 16,
                  paddingBottom: 12,
                }}>
              {sale.isBohani && (
                <View
                  style={{
                    marginHorizontal: -18,
                    backgroundColor: '#F59E0B',
                    paddingVertical: 7,
                    paddingHorizontal: 18,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    marginBottom: 12,
                  }}>
                  <Ionicons name="sparkles" size={14} color="#064E3B" />
                  <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#064E3B' }}>
                    {'Pehli Bohani Mubarak!'}
                  </Text>
                </View>
              )}

              {/* Shop header */}
              <Text style={{ textAlign: 'center', fontSize: 16.5, fontWeight: '900', color: '#111827' }} numberOfLines={1}>
                {shopName}
              </Text>
              {!!settings.businessType && (
                <Text style={{ textAlign: 'center', fontSize: 11, fontWeight: '600', color: '#4B5563', marginTop: 1 }} numberOfLines={1}>
                  {settings.businessType}
                </Text>
              )}
              {!!settings.address && (
                <Text style={{ textAlign: 'center', fontSize: 11, color: '#6B7280', marginTop: 2 }} numberOfLines={1}>
                  {settings.address}
                </Text>
              )}
              {!!settings.phone && (
                <Text style={{ textAlign: 'center', fontSize: 11, color: '#6B7280' }}>Tel: {settings.phone}</Text>
              )}

              {/* Meta */}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
                <Text style={{ fontSize: 11.5, color: '#6B7280', fontVariant: ['tabular-nums'] }}>
                  Bill #{sale.billNumber} · {items.length} {items.length === 1 ? 'item' : 'items'}
                </Text>
                <Text style={{ fontSize: 11.5, color: '#6B7280' }}>{formattedDate}</Text>
              </View>
              {!!settings.ownerName && (
                <Text style={{ fontSize: 11.5, color: '#6B7280', marginTop: 2 }} numberOfLines={1}>
                  {isUrdu ? 'کیشیئر / مالک: ' : 'By: '}
                  <Text style={{ fontWeight: '700', color: '#374151' }}>{settings.ownerName}</Text>
                </Text>
              )}
              {!!sale.customerName && (
                <Text style={{ fontSize: 11.5, color: '#6B7280', marginTop: 2 }} numberOfLines={1}>
                  Customer: <Text style={{ fontWeight: '700', color: '#374151' }}>{sale.customerName}</Text>
                </Text>
              )}

              <View style={{ borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: '#D8D2BC', marginVertical: 9 }} />

              {/* Items — few: natural list. Many: only this area scrolls (expands while capturing image). */}
              {manyItems && !isSharingImage ? (
                <View>
                  <ScrollView style={{ maxHeight: VISIBLE_ITEM_ROWS * ITEM_ROW_H }} showsVerticalScrollIndicator nestedScrollEnabled>
                    {items.map(renderItem)}
                  </ScrollView>
                  <Text style={{ textAlign: 'center', fontSize: 10.5, color: '#9CA3AF', marginTop: 3 }}>
                    {`↓ ${items.length} items — scroll`}
                  </Text>
                </View>
              ) : (
                <View>{items.map(renderItem)}</View>
              )}

              <View style={{ borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: '#D8D2BC', marginTop: 9 }} />

              {/* Totals + payment. The stamp sits in the empty 34px band
                  above this zone — never over the TOTAL digits, and never
                  over the last item row on short (1–2 item) receipts. */}
              <View style={{ position: 'relative', marginTop: 34 }}>
                {sale.discount > 0 && (
                  <>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2 }}>
                      <Text style={{ fontSize: 12.5, color: '#6B7280' }}>{'Subtotal'}</Text>
                      <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#374151', fontVariant: ['tabular-nums'] }}>
                        {sym}
                        {sale.subtotal.toLocaleString()}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2 }}>
                      <Text style={{ fontSize: 12.5, color: '#6B7280' }}>{'Discount'}</Text>
                      <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#374151', fontVariant: ['tabular-nums'] }}>
                        −{sym}
                        {sale.discount.toLocaleString()}
                      </Text>
                    </View>
                  </>
                )}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingVertical: 3 }}>
                  <Text style={{ fontSize: 13, fontWeight: '800', letterSpacing: 1.6, color: '#6B7280' }}>TOTAL</Text>
                  <Text style={{ fontSize: 24, fontWeight: '900', color: '#111827', fontVariant: ['tabular-nums'] }}>
                    {sym} {sale.grandTotal.toLocaleString()}
                  </Text>
                </View>
                {breakdown.cleanPaid > 0 && (
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2 }}>
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#059669' }}>{'Cash mila'}</Text>
                    <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#059669', fontVariant: ['tabular-nums'] }}>
                      {sym}
                      {(breakdown.cleanPaid + change).toLocaleString()}
                    </Text>
                  </View>
                )}
                {baki > 0 && (
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2 }}>
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#B45309' }}>
                      {'Baki udhaar'}
                      {sale.customerName ? ` · ${sale.customerName}` : ''}
                    </Text>
                    <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#B45309', fontVariant: ['tabular-nums'] }}>
                      {sym}
                      {baki.toLocaleString()}
                    </Text>
                  </View>
                )}
                {change > 0 && (
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2 }}>
                    <Text style={{ fontSize: 12.5, color: '#6B7280' }}>{'Wapasi (change)'}</Text>
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#374151', fontVariant: ['tabular-nums'] }}>
                      {sym}
                      {change.toLocaleString()}
                    </Text>
                  </View>
                )}
                <Animated.View
                  pointerEvents="none"
                  style={[
                    {
                      position: 'absolute',
                      right: 2,
                      top: -32,
                      borderWidth: 3,
                      borderColor: stampColor,
                      borderRadius: 8,
                      paddingHorizontal: 12,
                      paddingVertical: 4,
                      backgroundColor: 'rgba(255,255,255,0.85)',
                    },
                    stampStyle,
                  ]}>
                  <Text style={{ fontSize: 15, fontWeight: '900', letterSpacing: 2, color: stampColor }}>{stampText}</Text>
                </Animated.View>
              </View>

              {/* Footer — completes even a 1-item receipt */}
              <Text style={{ textAlign: 'center', fontSize: 10.5, color: '#9CA3AF', marginTop: 2 }}>
                {settings.footerNote || 'Thank you for shopping with us! Please visit again.'}
              </Text>
              </View>
              {/* Zigzag tear edge */}
              <Svg width="100%" height={9} viewBox="0 0 200 9" preserveAspectRatio="none">
                <Polygon points={ZIGZAG_POINTS} fill="#FFFFFF" />
              </Svg>
            </View>
          </View>
        </Animated.View>

        {/* ——— Actions ——— */}
        {sale.isBohani && (
          <Pressable
            onPress={handleBohaniShare}
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: '#F59E0B', borderRadius: 14, paddingVertical: 14 }}>
            <Ionicons name="sparkles" size={16} color="#064E3B" />
            <Text style={{ fontSize: 14, fontWeight: '800', color: '#064E3B' }}>
              {t('savedShareBohani')}
            </Text>
          </Pressable>
        )}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable
            onPress={handleShareWhatsAppImage}
            disabled={isSharingImage}
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 7,
              backgroundColor: '#25D366',
              borderRadius: 14,
              paddingVertical: 14,
              opacity: isSharingImage ? 0.78 : 1,
            }}>
            {isSharingImage ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="logo-whatsapp" size={17} color="#FFFFFF" />
                <Text style={{ fontSize: 14, fontWeight: '800', color: '#FFFFFF' }}>{t('whatsapp')}</Text>
              </>
            )}
          </Pressable>
          <Pressable
            onPress={handlePrint}
            style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.65)', backgroundColor: 'rgba(255,255,255,0.10)', borderRadius: 14, paddingVertical: 14 }}>
            <Ionicons name="print-outline" size={17} color="#FFFFFF" />
            <Text style={{ fontSize: 14, fontWeight: '800', color: '#FFFFFF' }}>
              {isPrinting ? t('savedPrinting') : t('rcptPrintBtn')}
            </Text>
          </Pressable>
        </View>
        <Pressable
          onPress={onClose}
          style={{ backgroundColor: '#059669', borderRadius: 14, paddingVertical: 14, alignItems: 'center' }}>
          <Text style={{ fontSize: 15.5, fontWeight: '800', color: '#FFFFFF' }}>
            {t('savedNewBill')}
          </Text>
        </Pressable>
        {hasUdhaar && undoLeft > 0 && (
          <View style={{ alignItems: 'center', gap: 5 }}>
            <Pressable
              onPress={onUndo}
              hitSlop={6}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1.5, borderColor: '#D97706', backgroundColor: 'rgba(255,247,224,0.95)', borderRadius: 999, paddingHorizontal: 18, paddingVertical: 11 }}>
              <Ionicons name="arrow-undo-outline" size={14} color="#92400E" />
              <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#92400E' }}>
                {t('savedUndoPre')}{undoLeft}{t('savedUndoSecSuffix')}{t('savedUndoWrong')}
              </Text>
            </Pressable>
            <View style={{ width: 150, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden' }}>
              <View style={{ width: `${undoLeft * 10}%`, height: '100%', backgroundColor: '#D97706' }} />
            </View>
          </View>
        )}
        </ScrollView>
      </View>
    </Modal>
  );
};
