import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { CartItem, CustomerKhata, Product } from '@/types';
import {
  NB,
  fmtMoney,
  formatQty,
  isLoose,
  unitShort,
  type NbPalette,
} from './palette';

/**
 * Shared bottom-sheet shell: scrim fade .28s, sheet rise .34s
 * cubic-bezier(.32,.72,.24,1) (mockup drawer), radius 28 top.
 * Closing animates out before unmounting.
 */
export const NbBottomSheet: React.FC<{
  visible: boolean;
  onClose: () => void;
  backgroundColor: string;
  dashedTopBorder?: boolean;
  maxHeightRatio?: number;
  children: React.ReactNode;
}> = ({ visible, onClose, backgroundColor, dashedTopBorder, maxHeightRatio = 0.92, children }) => {
  const [mounted, setMounted] = useState(visible);
  const anim = useRef(new Animated.Value(0)).current;
  const screenH = Dimensions.get('window').height;

  useEffect(() => {
    if (visible) {
      setMounted(true);
      Animated.timing(anim, {
        toValue: 1,
        duration: 340,
        easing: Easing.bezier(0.32, 0.72, 0.24, 1),
        useNativeDriver: true,
      }).start();
    } else if (mounted) {
      Animated.timing(anim, {
        toValue: 0,
        duration: 260,
        easing: Easing.bezier(0.32, 0.72, 0.24, 1),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  if (!mounted) return null;

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Animated.View style={[styles.scrim, { opacity: anim }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        </Animated.View>
        <Animated.View
          style={[
            styles.sheet,
            {
              backgroundColor,
              maxHeight: screenH * maxHeightRatio,
              transform: [
                {
                  translateY: anim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [screenH * 0.6, 0],
                  }),
                },
              ],
            },
            dashedTopBorder && styles.sheetDashedTop,
          ]}>
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

/* ============================ Bill sheet (paper) ============================ */

const BARCODE_PATTERN = [2, 3, 1, 4, 3, 2]; // black, gap, black, gap… (mockup gradient period 15)

const BarcodeStripes: React.FC = () => {
  const bars: React.ReactNode[] = [];
  let x = 0;
  let i = 0;
  while (x < 260) {
    const w = BARCODE_PATTERN[i % BARCODE_PATTERN.length];
    if (i % 2 === 0) {
      bars.push(
        <View key={i} style={{ width: w, height: 36, backgroundColor: NB.paperInk }} />
      );
    } else {
      bars.push(<View key={i} style={{ width: w, height: 36 }} />);
    }
    x += w;
    i++;
  }
  return <View style={styles.barcode}>{bars}</View>;
};

export interface BillSheetProps {
  visible: boolean;
  onClose: () => void;
  cart: CartItem[];
  subtotal: number;
  discountAmount: number;
  grandTotal: number;
  totalItemsCount: number;
  currencySymbol: string;
  shopName: string;
  shopSub: string;
  customerName: string | null;
  isUdhaar: boolean;
  discount: string;
  discountType: 'fixed' | 'percent';
  onDiscountChip: (value: number) => void;
  onDiscountCustom: (text: string) => void;
  onRemoveLine: (productId: string) => void;
  onCharge: () => void;
  getProductName: (p: { name: string; nameUrdu?: string }) => string;
  t: (key: any) => string;
}

export const BillSheet: React.FC<BillSheetProps> = (props) => {
  const {
    visible,
    onClose,
    cart,
    subtotal,
    discountAmount,
    grandTotal,
    totalItemsCount,
    currencySymbol,
    shopName,
    shopSub,
    customerName,
    isUdhaar,
    discount,
    discountType,
    onDiscountChip,
    onDiscountCustom,
    onRemoveLine,
    onCharge,
    getProductName,
    t,
  } = props;
  const now = new Date();
  const dateStr = now.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  const parsedDiscount = parseFloat(discount) || 0;
  const customDiscountValue =
    discountType === 'fixed' &&
    parsedDiscount > 0 &&
    ![10, 20, 50, 100].includes(parsedDiscount)
      ? discount
      : '';

  return (
    <NbBottomSheet
      visible={visible}
      onClose={onClose}
      backgroundColor={NB.paper}
      dashedTopBorder
      maxHeightRatio={0.88}>
      <View style={styles.handle} />
      <Pressable
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t('close')}
        style={styles.drawerClose}>
        <Text style={styles.drawerCloseText}>✕</Text>
      </Pressable>
      <View style={styles.paperHead}>
        <Text style={styles.paperShop}>{shopName}</Text>
        {shopSub ? <Text style={styles.paperShopSub}>{shopSub}</Text> : null}
      </View>
      {/* No pre-sale bill number exists in the app — date/time only, nothing fabricated. */}
      <View style={styles.paperMeta}>
        <Text style={styles.paperMetaText}>{dateStr}</Text>
        <Text style={styles.paperMetaText}>{timeStr}</Text>
      </View>
      {customerName ? (
        <Text style={styles.paperCustomer}>
          {t('saleCustomerFallback')}: {customerName} · {t('saleUdhaarWord')}
        </Text>
      ) : null}
      <View style={styles.paperRule} />
      <View style={styles.paperCols}>
        <Text style={[styles.paperColHead, styles.colItem]}>{t('nbColItem')}</Text>
        <Text style={[styles.paperColHead, styles.colQty]}>{t('nbColQty')}</Text>
        <Text style={[styles.paperColHead, styles.colRate]}>{t('nbColRate')}</Text>
        <Text style={[styles.paperColHead, styles.colAmt]}>{t('nbColAmount')}</Text>
        <View style={styles.colRemove} />
      </View>
      <View style={styles.paperRule} />
      <ScrollView style={styles.paperLines} keyboardShouldPersistTaps="handled">
        {cart.length === 0 ? (
          <Text style={styles.paperEmpty}>{t('nbBillEmptyPaper')}</Text>
        ) : (
          cart.map((item) => (
            <View key={item.product.id} style={styles.paperRow}>
              <Text style={[styles.paperRowName, styles.colItem]} numberOfLines={2}>
                {getProductName(item.product)}
              </Text>
              <Text style={[styles.paperRowQty, styles.colQty]}>
                {formatQty(item.product, item.quantity)}
              </Text>
              <Text style={[styles.paperRowRate, styles.colRate]}>
                {Math.round(item.unitPrice).toLocaleString('en-PK')}
              </Text>
              <Text style={[styles.paperRowAmt, styles.colAmt]}>
                {Math.round(item.total).toLocaleString('en-PK')}
              </Text>
              <Pressable
                onPress={() => onRemoveLine(item.product.id)}
                accessibilityRole="button"
                accessibilityLabel={`${t('saleA11yRemoveFromBill')} ${item.product.name}`}
                hitSlop={6}
                style={styles.colRemove}>
                <Text style={styles.paperRemoveText}>✕</Text>
              </Pressable>
            </View>
          ))
        )}
      </ScrollView>
      <View style={styles.paperFoot}>
        <View style={[styles.paperRule, { marginHorizontal: 0 }]} />
        <View style={styles.discountBox}>
          <Text style={styles.discountLabel}>{t('nbDiscountBargain')}</Text>
          <View style={styles.discountRow}>
            {[10, 20, 50, 100].map((v) => {
              const capped = Math.min(v, Math.floor(subtotal));
              const active =
                discountType === 'fixed' && parsedDiscount > 0 && parsedDiscount === capped;
              return (
                <Pressable
                  key={v}
                  onPress={() => onDiscountChip(v)}
                  accessibilityRole="button"
                  style={[
                    styles.discountChip,
                    active && styles.discountChipActive,
                  ]}>
                  <Text
                    style={[
                      styles.discountChipText,
                      active && styles.discountChipTextActive,
                    ]}>
                    {currencySymbol} {v}
                  </Text>
                </Pressable>
              );
            })}
            <TextInput
              style={styles.discountInput}
              value={customDiscountValue}
              onChangeText={onDiscountCustom}
              keyboardType="numeric"
              placeholder={t('nbCustomDiscountPh')}
              placeholderTextColor="#94A3B8"
            />
          </View>
        </View>
        {discountAmount > 0 && (
          <>
            <View style={styles.subRow}>
              <Text style={styles.subRowText}>{t('subtotal')}</Text>
              <Text style={styles.subRowText}>{fmtMoney(currencySymbol, subtotal)}</Text>
            </View>
            <View style={styles.subRow}>
              <Text style={[styles.subRowText, styles.subRowDisc]}>{t('discount')}</Text>
              <Text style={[styles.subRowText, styles.subRowDisc]}>
                −{fmtMoney(currencySymbol, discountAmount)}
              </Text>
            </View>
          </>
        )}
        <View style={styles.grandRow}>
          <Text style={styles.grandLabel}>{t('saleTotalCaps')}</Text>
          <Text style={styles.grandTotal}>{fmtMoney(currencySymbol, grandTotal)}</Text>
        </View>
        <Text style={styles.itemsLine}>
          {totalItemsCount} {totalItemsCount === 1 ? t('saleItemOne') : t('saleItemsMany')} ·{' '}
          {isUdhaar && customerName
            ? `${t('saleUdhaarWord')} (${customerName})`
            : t('cash')}
        </Text>
        <Text style={styles.thanks}>{t('nbThanks')}</Text>
        <BarcodeStripes />
        <Pressable
          onPress={onCharge}
          disabled={cart.length === 0}
          accessibilityRole="button"
          accessibilityLabel={t('saleCharge')}
          style={[styles.drawerCharge, cart.length === 0 && styles.chargeDisabled]}>
          <Text
            style={[
              styles.drawerChargeText,
              cart.length === 0 && styles.chargeDisabledText,
            ]}>
            {cart.length === 0
              ? t('saleCharge')
              : `${t('saleCharge')} · ${fmtMoney(currencySymbol, grandTotal)}`}
          </Text>
        </Pressable>
      </View>
    </NbBottomSheet>
  );
};

/* ============================ Quantity sheet ============================ */

export interface QtySheetProps {
  product: Product | null;
  currentQty: number;
  palette: NbPalette;
  currencySymbol: string;
  language: string;
  displayName: string;
  onClose: () => void;
  /** Return false to keep the sheet open (e.g. stock guard rejected). */
  onDone: (product: Product, qty: number) => boolean;
  onRemove: (product: Product) => void;
  t: (key: any) => string;
}

export const QtySheet: React.FC<QtySheetProps> = ({
  product,
  currentQty,
  palette: pal,
  currencySymbol,
  language,
  displayName,
  onClose,
  onDone,
  onRemove,
  t,
}) => {
  const [qtyValue, setQtyValue] = useState(0);
  const [exactText, setExactText] = useState('');
  const [amountText, setAmountText] = useState('');
  const lastProductIdRef = useRef<string | null>(null);
  // Keep the last product rendered while the sheet animates out.
  const [shownProduct, setShownProduct] = useState<Product | null>(null);

  useEffect(() => {
    if (product) {
      setShownProduct(product);
      if (lastProductIdRef.current !== product.id) {
        lastProductIdRef.current = product.id;
        setQtyValue(currentQty);
        setExactText(
          isLoose(product) ? String(Math.round(currentQty * 1000)) : String(currentQty)
        );
        setAmountText('');
      }
    } else {
      lastProductIdRef.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product]);

  if (!shownProduct) {
    return (
      <NbBottomSheet visible={false} onClose={onClose} backgroundColor={pal.sheetBg}>
        <View />
      </NbBottomSheet>
    );
  }
  const sheetProduct = shownProduct;

  const loose = isLoose(sheetProduct);
  const presets: Array<[number, string]> = loose
    ? [
        [0.25, '250g'],
        [0.5, '500g'],
        [1, '1kg'],
        [2, '2kg'],
        [5, '5kg'],
      ]
    : [
        [1, '1'],
        [2, '2'],
        [3, '3'],
        [5, '5'],
        [10, '10'],
      ];

  const pickPreset = (v: number) => {
    setQtyValue(v);
    setExactText(loose ? String(Math.round(v * 1000)) : String(v));
    setAmountText('');
  };

  const onExactChange = (text: string) => {
    setExactText(text);
    const v = parseFloat(text);
    setQtyValue(isNaN(v) || v < 0 ? 0 : loose ? v / 1000 : Math.round(v));
    setAmountText('');
  };

  const onAmountChange = (text: string) => {
    setAmountText(text);
    const v = parseFloat(text);
    const q =
      isNaN(v) || v < 0 || sheetProduct.price <= 0
        ? 0
        : Math.round((v / sheetProduct.price) * 1000) / 1000;
    setQtyValue(q);
    setExactText(String(Math.round(q * 1000)));
  };

  return (
    <NbBottomSheet visible={!!product} onClose={onClose} backgroundColor={pal.sheetBg}>
      <View style={styles.sheetBody}>
        <Text style={[styles.sheetTitle, { color: pal.sheetTitle }]}>
          {displayName ||
            (language === 'ur' && sheetProduct.nameUrdu
              ? sheetProduct.nameUrdu
              : sheetProduct.name)}
        </Text>
        <Text style={[styles.sheetSub, { color: pal.sheetSub }]}>
          {fmtMoney(currencySymbol, sheetProduct.price)}/{unitShort(sheetProduct.unit, language)}
          {loose ? ` · ${t('nbLooseByWeight')}` : ''}
        </Text>
        <View style={styles.presetRow}>
          {presets.map(([v, label]) => {
            const active = v === qtyValue;
            return (
              <Pressable
                key={label}
                onPress={() => pickPreset(v)}
                accessibilityRole="button"
                style={[
                  styles.presetChip,
                  {
                    backgroundColor: active ? NB.emerald : pal.presetBg,
                    borderColor: active ? NB.emerald : pal.presetBorder,
                  },
                ]}>
                <Text
                  style={[
                    styles.presetText,
                    { color: active ? '#FFFFFF' : pal.presetText },
                  ]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.fieldWrap}>
          <Text style={[styles.fieldLabel, { color: pal.sheetLabel }]}>
            {loose ? t('nbExactWeightGrams') : t('nbExactQtyPieces')}
          </Text>
          <TextInput
            style={[
              styles.fieldInput,
              { backgroundColor: pal.fieldBg, borderColor: pal.fieldBorder, color: pal.fieldText },
            ]}
            value={exactText}
            onChangeText={onExactChange}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor="#94A3B8"
          />
        </View>
        {loose && (
          <View style={styles.fieldWrap}>
            <Text style={[styles.fieldLabel, { color: pal.sheetLabel }]}>
              {t('nbOrByAmount').replace('{cur}', currencySymbol)}
            </Text>
            <TextInput
              style={[
                styles.fieldInput,
                { backgroundColor: pal.fieldBg, borderColor: pal.fieldBorder, color: pal.fieldText },
              ]}
              value={amountText}
              onChangeText={onAmountChange}
              keyboardType="decimal-pad"
              placeholder="e.g. 50"
              placeholderTextColor="#94A3B8"
            />
          </View>
        )}
        <Text style={styles.qtyResult}>
          {qtyValue > 0
            ? `${formatQty(sheetProduct, qtyValue)} = ${fmtMoney(currencySymbol, qtyValue * sheetProduct.price)}`
            : t('nbNotInBill')}
        </Text>
        <Pressable
          onPress={() => {
            if (onDone(sheetProduct, qtyValue)) onClose();
          }}
          accessibilityRole="button"
          style={styles.primaryBtn}>
          <Text style={styles.primaryBtnText}>{t('saleDone')}</Text>
        </Pressable>
        <Pressable
          onPress={() => {
            onRemove(sheetProduct);
            onClose();
          }}
          accessibilityRole="button"
          style={styles.removeBtn}>
          <Text style={styles.removeBtnText}>{t('nbRemoveFromBill')}</Text>
        </Pressable>
      </View>
    </NbBottomSheet>
  );
};

/* ============================ Custom amount sheet ============================ */

export const CustomSheet: React.FC<{
  visible: boolean;
  palette: NbPalette;
  currencySymbol: string;
  onClose: () => void;
  onAdd: (amount: number, name: string) => void;
  t: (key: any) => string;
}> = ({ visible, palette: pal, currencySymbol, onClose, onAdd, t }) => {
  const [amountText, setAmountText] = useState('');
  const [nameText, setNameText] = useState('');
  const wasVisibleRef = useRef(false);

  useEffect(() => {
    if (visible && !wasVisibleRef.current) {
      setAmountText('');
      setNameText('');
    }
    wasVisibleRef.current = visible;
  }, [visible]);

  const amount = parseFloat(amountText);
  const valid = !isNaN(amount) && amount > 0;

  return (
    <NbBottomSheet visible={visible} onClose={onClose} backgroundColor={pal.sheetBg}>
      <View style={styles.sheetBody}>
        <Text style={[styles.sheetTitle, { color: pal.sheetTitle }]}>
          {t('nbCustomAmountTitle')}
        </Text>
        <Text style={[styles.sheetSub, { color: pal.sheetSub }]}>{t('nbCustomAmountSub')}</Text>
        <View style={styles.fieldWrap}>
          <Text style={[styles.fieldLabel, { color: pal.sheetLabel }]}>
            {t('nbAmountLabel').replace('{cur}', currencySymbol)}
          </Text>
          <TextInput
            style={[
              styles.fieldInput,
              { backgroundColor: pal.fieldBg, borderColor: pal.fieldBorder, color: pal.fieldText },
            ]}
            value={amountText}
            onChangeText={setAmountText}
            keyboardType="decimal-pad"
            placeholder="e.g. 150"
            placeholderTextColor="#94A3B8"
            autoFocus
          />
        </View>
        <View style={styles.fieldWrap}>
          <Text style={[styles.fieldLabel, { color: pal.sheetLabel }]}>
            {t('nbItemNameOptional')}
          </Text>
          <TextInput
            style={[
              styles.fieldInput,
              { backgroundColor: pal.fieldBg, borderColor: pal.fieldBorder, color: pal.fieldText },
            ]}
            value={nameText}
            onChangeText={setNameText}
            placeholder={t('nbCustomItemPh')}
            placeholderTextColor="#94A3B8"
          />
        </View>
        <Pressable
          onPress={() => {
            if (!valid) return;
            onAdd(Math.round(amount), nameText.trim());
            onClose();
          }}
          disabled={!valid}
          accessibilityRole="button"
          style={[styles.primaryBtn, !valid && styles.chargeDisabled]}>
          <Text style={[styles.primaryBtnText, !valid && styles.chargeDisabledText]}>
            {t('nbAddToBillBtn')}
          </Text>
        </Pressable>
      </View>
    </NbBottomSheet>
  );
};

/* ============================ Customer picker sheet ============================ */

export interface CustomerPickerProps {
  visible: boolean;
  palette: NbPalette;
  currencySymbol: string;
  selected: CustomerKhata | null;
  customerName: string;
  customerPhone: string;
  isAddingNew: boolean;
  searchQuery: string;
  matching: CustomerKhata[];
  recent: CustomerKhata[];
  onClose: () => void;
  onSearchChange: (q: string) => void;
  onSelect: (c: CustomerKhata) => void;
  onClear: () => void;
  onStartNew: (initialName: string) => void;
  onNameChange: (name: string) => void;
  onPhoneChange: (phone: string) => void;
  t: (key: any) => string;
}

export const CustomerPickerSheet: React.FC<CustomerPickerProps> = (props) => {
  const {
    visible,
    palette: pal,
    currencySymbol,
    selected,
    customerName,
    customerPhone,
    isAddingNew,
    searchQuery,
    matching,
    recent,
    onClose,
    onSearchChange,
    onSelect,
    onClear,
    onStartNew,
    onNameChange,
    onPhoneChange,
    t,
  } = props;
  const searching = searchQuery.trim().length > 0;
  const list = searching ? matching : recent;

  const renderCustomer = (cust: CustomerKhata) => (
    <Pressable
      key={cust.id}
      onPress={() => {
        onSelect(cust);
        onClose();
      }}
      accessibilityRole="button"
      style={[styles.customerRow, { borderBottomColor: pal.rowBorder }]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[styles.customerName, { color: pal.sheetTitle }]} numberOfLines={1}>
          {cust.name}
        </Text>
        <Text style={[styles.customerPhone, { color: pal.rowSub }]}>
          {cust.phone || t('saleNoPhone')}
        </Text>
      </View>
      {cust.totalDebt > 0 && (
        <Text style={styles.customerDebt}>
          {t('saleBakiWord')} {currencySymbol} {cust.totalDebt.toLocaleString('en-PK')}
        </Text>
      )}
      {selected?.id === cust.id && (
        <Ionicons name="checkmark-circle" size={20} color={NB.emerald} />
      )}
    </Pressable>
  );

  return (
    <NbBottomSheet visible={visible} onClose={onClose} backgroundColor={pal.sheetBg}>
      <View style={styles.sheetBody}>
        <Text style={[styles.sheetTitle, { color: pal.sheetTitle }]}>
          {t('nbCustomerPickerTitle')}
        </Text>
        {(selected || customerName.trim().length > 0) && !isAddingNew && (
          <Pressable
            onPress={() => {
              onClear();
              onClose();
            }}
            accessibilityRole="button"
            style={styles.clearCustomerRow}>
            <Ionicons name="person-outline" size={16} color={NB.removeText} />
            <Text style={styles.clearCustomerText}>{t('nbClearCustomer')}</Text>
          </Pressable>
        )}
        {isAddingNew ? (
          <>
            <View style={styles.fieldWrap}>
              <Text style={[styles.fieldLabel, { color: pal.sheetLabel }]}>
                {t('saleNameRequiredPh')}
              </Text>
              <TextInput
                style={[
                  styles.fieldInput,
                  { backgroundColor: pal.fieldBg, borderColor: pal.fieldBorder, color: pal.fieldText },
                ]}
                value={customerName}
                onChangeText={onNameChange}
                placeholder={t('saleNameRequiredPh')}
                placeholderTextColor="#94A3B8"
                autoFocus
              />
            </View>
            <View style={styles.fieldWrap}>
              <Text style={[styles.fieldLabel, { color: pal.sheetLabel }]}>
                {t('salePhoneWhatsAppPh')}
              </Text>
              <TextInput
                style={[
                  styles.fieldInput,
                  { backgroundColor: pal.fieldBg, borderColor: pal.fieldBorder, color: pal.fieldText },
                ]}
                value={customerPhone}
                onChangeText={onPhoneChange}
                placeholder={t('salePhoneWhatsAppPh')}
                placeholderTextColor="#94A3B8"
                keyboardType="phone-pad"
              />
            </View>
            <Pressable
              onPress={onClose}
              disabled={customerName.trim().length === 0}
              accessibilityRole="button"
              style={[
                styles.primaryBtn,
                customerName.trim().length === 0 && styles.chargeDisabled,
              ]}>
              <Text
                style={[
                  styles.primaryBtnText,
                  customerName.trim().length === 0 && styles.chargeDisabledText,
                ]}>
                {t('saleDone')}
              </Text>
            </Pressable>
          </>
        ) : (
          <>
            <View
              style={[
                styles.pickerSearch,
                { backgroundColor: pal.fieldBg, borderColor: pal.fieldBorder },
              ]}>
              <Ionicons name="search-outline" size={16} color={pal.rowSub} />
              <TextInput
                style={[styles.pickerSearchInput, { color: pal.fieldText }]}
                value={searchQuery}
                onChangeText={onSearchChange}
                placeholder={t('saleSearchNamePhonePh')}
                placeholderTextColor="#94A3B8"
              />
              {searching && (
                <Pressable onPress={() => onSearchChange('')} hitSlop={6}>
                  <Ionicons name="close-circle" size={16} color={pal.rowSub} />
                </Pressable>
              )}
            </View>
            {!searching && recent.length > 0 && (
              <Text style={[styles.recentLabel, { color: pal.sheetLabel }]}>
                {t('nbRecentCustomers')}
              </Text>
            )}
            <ScrollView style={styles.customerList} keyboardShouldPersistTaps="handled">
              {list.map(renderCustomer)}
              <Pressable
                onPress={() => onStartNew(searching ? searchQuery.trim() : '')}
                accessibilityRole="button"
                style={styles.addCustomerRow}>
                <Ionicons name="person-add" size={16} color={NB.emerald} />
                <Text style={styles.addCustomerText}>
                  {searching
                    ? `${t('saleAddCustomerPre')} "${searchQuery.trim()}"`
                    : t('nbAddNewCustomer')}
                </Text>
              </Pressable>
            </ScrollView>
          </>
        )}
      </View>
    </NbBottomSheet>
  );
};

const COURIER = Platform.select({
  ios: 'Courier New',
  android: 'monospace',
  default: 'Courier New',
});

const styles = StyleSheet.create({
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15,23,42,0.5)',
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    shadowColor: '#0F172A',
    shadowOpacity: 0.35,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: -18 },
    elevation: 16,
  },
  sheetDashedTop: {
    borderTopWidth: 2,
    borderTopColor: NB.paperBorder,
    borderStyle: 'dashed',
  },
  sheetBody: { paddingTop: 22, paddingHorizontal: 24, paddingBottom: 34 },
  sheetTitle: { fontSize: 21, fontWeight: '800', lineHeight: 26 },
  sheetSub: { fontSize: 14, marginTop: 3, lineHeight: 19 },
  // ---- bill paper ----
  handle: {
    width: 52,
    height: 5,
    borderRadius: 999,
    backgroundColor: NB.paperBorder,
    alignSelf: 'center',
    marginTop: 12,
    marginBottom: 2,
  },
  drawerClose: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  drawerCloseText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  paperHead: { paddingTop: 26, paddingHorizontal: 22, alignItems: 'center' },
  paperShop: {
    fontFamily: COURIER,
    fontSize: 17,
    fontWeight: 'bold',
    letterSpacing: 0.4,
    color: NB.paperInk,
    lineHeight: 24,
    textAlign: 'center',
  },
  paperShopSub: {
    fontFamily: COURIER,
    fontSize: 11.5,
    color: NB.paperMuted,
    marginTop: 4,
    lineHeight: 17,
    textAlign: 'center',
  },
  paperMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 14,
    paddingHorizontal: 22,
  },
  paperMetaText: { fontFamily: COURIER, fontSize: 12, color: NB.paperBody },
  paperCustomer: {
    fontFamily: COURIER,
    fontSize: 13,
    fontWeight: 'bold',
    color: '#92400E',
    paddingTop: 8,
    paddingHorizontal: 22,
  },
  paperRule: {
    borderTopWidth: 2,
    borderTopColor: NB.paperRule,
    borderStyle: 'dashed',
    marginVertical: 12,
    marginHorizontal: 22,
  },
  paperCols: { flexDirection: 'row', paddingHorizontal: 22, alignItems: 'center' },
  paperColHead: {
    fontFamily: COURIER,
    fontSize: 11.5,
    fontWeight: 'bold',
    letterSpacing: 1,
    color: NB.paperInk,
  },
  colItem: { flex: 1, minWidth: 0 },
  colQty: { width: 52, textAlign: 'center' },
  colRate: { width: 56, textAlign: 'right' },
  colAmt: { width: 66, textAlign: 'right' },
  colRemove: { width: 24, alignItems: 'center', justifyContent: 'center' },
  paperLines: { paddingHorizontal: 22, flexShrink: 1 },
  paperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: NB.paperRowDivider,
    borderStyle: 'dotted',
  },
  paperRowName: { fontFamily: COURIER, fontSize: 14, fontWeight: 'bold', color: NB.paperInk },
  paperRowQty: { fontFamily: COURIER, fontSize: 14, color: NB.paperBody },
  paperRowRate: { fontFamily: COURIER, fontSize: 14, color: NB.paperBody },
  paperRowAmt: { fontFamily: COURIER, fontSize: 14, fontWeight: 'bold', color: NB.paperInk },
  paperRemoveText: { fontSize: 13, fontWeight: '700', color: NB.removeText },
  paperEmpty: {
    fontFamily: COURIER,
    fontSize: 14,
    color: NB.paperEmpty,
    textAlign: 'center',
    paddingVertical: 34,
    paddingHorizontal: 6,
    lineHeight: 25,
  },
  paperFoot: { paddingHorizontal: 22, paddingBottom: 20 },
  discountBox: { marginTop: 4, marginBottom: 12 },
  discountLabel: { fontSize: 13, fontWeight: '700', color: '#475569', marginBottom: 8 },
  discountRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  discountChip: {
    borderWidth: 1.5,
    borderColor: '#D8CDB2',
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingVertical: 9,
    paddingHorizontal: 14,
  },
  discountChipActive: { backgroundColor: NB.emerald, borderColor: NB.emerald },
  discountChipText: { fontSize: 14, fontWeight: '700', color: '#1E293B' },
  discountChipTextActive: { color: '#FFFFFF' },
  discountInput: {
    flexGrow: 1,
    flexBasis: 110,
    minWidth: 110,
    height: 42,
    borderWidth: 1.5,
    borderColor: '#D8CDB2',
    borderRadius: 999,
    paddingHorizontal: 16,
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
  },
  subRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  subRowText: { fontFamily: COURIER, fontSize: 14, color: NB.paperBody },
  subRowDisc: { color: NB.removeText, fontWeight: 'bold' },
  grandRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: 4,
  },
  grandLabel: {
    fontFamily: COURIER,
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 1,
    color: NB.paperInk,
  },
  grandTotal: { fontFamily: COURIER, fontSize: 27, fontWeight: 'bold', color: NB.emeraldDeep },
  itemsLine: { fontFamily: COURIER, fontSize: 12, color: NB.paperMuted, marginTop: 2 },
  thanks: {
    fontFamily: COURIER,
    fontSize: 13,
    color: NB.paperBody,
    textAlign: 'center',
    marginTop: 10,
  },
  barcode: {
    height: 36,
    width: '72%',
    alignSelf: 'center',
    flexDirection: 'row',
    overflow: 'hidden',
    marginTop: 12,
    marginBottom: 4,
  },
  drawerCharge: {
    height: 58,
    borderRadius: 16,
    backgroundColor: NB.emerald,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
    shadowColor: '#0F172A',
    shadowOpacity: 0.2,
    shadowRadius: 11,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  drawerChargeText: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  chargeDisabled: { backgroundColor: NB.chargeDisabledBg, shadowOpacity: 0, elevation: 0 },
  chargeDisabledText: { color: NB.chargeDisabledText },
  // ---- qty / custom / customer sheets ----
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18, marginBottom: 4 },
  presetChip: {
    borderWidth: 1.5,
    borderRadius: 999,
    paddingVertical: 11,
    paddingHorizontal: 18,
  },
  presetText: { fontSize: 15, fontWeight: '700' },
  fieldWrap: { marginTop: 16 },
  fieldLabel: { fontSize: 13, fontWeight: '700', marginBottom: 6 },
  fieldInput: {
    height: 54,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 16,
    fontSize: 18,
    fontWeight: '700',
  },
  qtyResult: {
    marginTop: 14,
    fontSize: 16,
    fontWeight: '800',
    color: NB.emeraldDeep,
    minHeight: 22,
  },
  primaryBtn: {
    marginTop: 20,
    height: 58,
    borderRadius: 18,
    backgroundColor: NB.emerald,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  removeBtn: {
    marginTop: 12,
    height: 50,
    borderRadius: 14,
    backgroundColor: NB.removeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeBtnText: { fontSize: 16, fontWeight: '800', color: NB.removeText },
  pickerSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 14,
    marginTop: 16,
    height: 50,
  },
  pickerSearchInput: { flex: 1, fontSize: 16, fontWeight: '600' },
  recentLabel: { fontSize: 13, fontWeight: '700', marginTop: 16, marginBottom: 4 },
  customerList: { maxHeight: 320 },
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  customerName: { fontSize: 16, fontWeight: '700' },
  customerPhone: { fontSize: 13, marginTop: 2 },
  customerDebt: { fontSize: 13, fontWeight: '700', color: NB.removeText },
  addCustomerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
  },
  addCustomerText: { fontSize: 15, fontWeight: '700', color: NB.emerald },
  clearCustomerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
    paddingVertical: 6,
  },
  clearCustomerText: { fontSize: 15, fontWeight: '700', color: NB.removeText },
});
