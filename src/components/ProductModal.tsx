import { CameraModal } from '@/components/CameraModal';
import { ProductBarcodeModal } from '@/components/ProductBarcodeModal';
import { ProductImage } from '@/components/ProductImage';
import { UNIT_OPTIONS } from '@/constants/categories';
import { BorderRadius, Colors, Shadows, Spacing } from '@/constants/theme';
import { useShop } from '@/context/ShopContext';
import { googleDriveService } from '@/services/googleDriveService';
import { Product, ProductCategory, ProductUnit } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useRef, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ActivityIndicator,
  Keyboard,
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

interface ProductModalProps {
  visible: boolean;
  onClose: () => void;
  productToEdit?: Product | null;
}

/**
 * Simplified add/edit product sheet.
 * Shopkeeper essentials: photo, name, price, stock, unit, cost price (optional), barcode (optional).
 * Category is set silently for data compatibility — no picker UI.
 */
export const ProductModal: React.FC<ProductModalProps> = ({
  visible,
  onClose,
  productToEdit,
}) => {
  const { addProduct, updateProduct, settings, t, language, showAlert } = useShop();
  const insets = useSafeAreaInsets();
  const theme = settings.darkMode ? Colors.dark : Colors.light;
  const isUrdu = language === 'ur';

  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [stock, setStock] = useState('50');
  const [unit, setUnit] = useState<ProductUnit>('piece');
  const [barcode, setBarcode] = useState('');
  const [image, setImage] = useState('');
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isBarcodeScannerOpen, setIsBarcodeScannerOpen] = useState(false);
  const [isUploadingToDrive, setIsUploadingToDrive] = useState(false);
  const [isPhotoMenuOpen, setIsPhotoMenuOpen] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  // On devices with hardware/software 3-button navigation (Back, Home, Recent Apps),
  // insets.bottom is typically 48dp. If insets.bottom is 0 on older Android ROMs
  // with translucent modal, enforce a minimum safe padding (at least 32dp on Android)
  // so Save and Cancel buttons never hide behind the system navigation bar.
  const safeBottomPadding =
    keyboardHeight > 0
      ? 12
      : Math.max(insets.bottom, Platform.OS === 'android' ? 32 : 16) + 12;

  const priceInputRef = useRef<TextInput>(null);
  const stockInputRef = useRef<TextInput>(null);
  const barcodeInputRef = useRef<TextInput>(null);
  const scrollRef = useRef<ScrollView>(null);

  const softBorder = settings.darkMode ? 'rgba(255,255,255,0.1)' : '#E2E8F0';
  const inputBg = settings.darkMode ? '#1E293B' : '#FFFFFF';

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => setKeyboardHeight(e.endCoordinates.height)
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setKeyboardHeight(0)
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const resetForm = () => {
    setName('');
    setPrice('');
    setCostPrice('');
    setStock('50');
    setUnit('piece');
    setBarcode('');
    setImage('');
    setShowMoreDetails(false);
    setIsSubmitting(false);
    setIsCameraOpen(false);
    setIsPhotoMenuOpen(false);
    setIsUploadingToDrive(false);
  };

  useEffect(() => {
    if (!visible) return;
    if (productToEdit) {
      const isNewFromScan = !productToEdit.name && Boolean(productToEdit.barcode);
      setName(productToEdit.name);
      setPrice(productToEdit.price > 0 ? productToEdit.price.toString() : '');
      setCostPrice(productToEdit.costPrice ? productToEdit.costPrice.toString() : '');
      setStock(isNewFromScan ? '50' : productToEdit.stock.toString());
      setUnit(productToEdit.unit);
      setBarcode(productToEdit.barcode || '');
      setImage(productToEdit.image || productToEdit.imageUri || '');
      setShowMoreDetails(isNewFromScan);
    } else {
      resetForm();
    }
  }, [productToEdit, visible]);

  const parsedPrice = parseFloat(price);
  const hasValidCost =
    Boolean(costPrice) && !isNaN(parseFloat(costPrice)) && parseFloat(costPrice) > 0;
  const parsedCost = hasValidCost ? parseFloat(costPrice) : 0;
  const unitProfit = hasValidCost ? Math.max(0, (parsedPrice || 0) - parsedCost) : 0;
  const activeUnit = UNIT_OPTIONS.find((u) => u.key === unit) || UNIT_OPTIONS[0];

  const toPersistentDataUrl = async (uri: string): Promise<string> => {
    if (!uri || uri.startsWith('data:')) return uri;
    try {
      const res = await fetch(uri);
      const blob = await res.blob();
      return new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve((reader.result as string) || uri);
        reader.onerror = () => resolve(uri);
        reader.readAsDataURL(blob);
      });
    } catch {
      return uri;
    }
  };

  const handleImageSelected = async (rawUri: string) => {
    const persistentUri = await toPersistentDataUrl(rawUri);
    setImage(persistentUri);

    const driveAuth = await googleDriveService.getSavedAuth();
    if (!driveAuth) return;

    setIsUploadingToDrive(true);
    try {
      const driveUrl = await googleDriveService.uploadProductImage(
        rawUri || persistentUri,
        `product_${Date.now()}.jpg`
      );
      setImage(driveUrl);
    } catch (err) {
      console.error('[ProductModal] Drive upload error:', err);
    } finally {
      setIsUploadingToDrive(false);
    }
  };

  const takePhoto = () => setIsCameraOpen(true);

  const pickImage = async () => {
    try {
      if (Platform.OS !== 'web') {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          showAlert({
            type: 'warning',
            title: t('warningAlert'),
            message: 'Gallery permission is required to choose photos.',
          });
          return;
        }
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });
      if (!result.canceled && result.assets?.[0]) {
        await handleImageSelected(result.assets[0].uri);
      }
    } catch (e) {
      console.warn('Image picker error:', e);
    }
  };

  const handleSubmit = async () => {
    if (!name.trim()) {
      showAlert({
        type: 'warning',
        title: t('warningAlert'),
        message: isUrdu ? 'براہ کرم پروڈکٹ کا نام درج کریں' : 'Please enter product name.',
      });
      return;
    }
    if (isNaN(parsedPrice) || parsedPrice < 0) {
      showAlert({
        type: 'warning',
        title: t('warningAlert'),
        message: isUrdu ? 'براہ کرم درست قیمت درج کریں' : 'Please enter a valid price.',
      });
      return;
    }
    const parsedStock = parseInt(stock, 10);
    if (isNaN(parsedStock) || parsedStock < 0) {
      showAlert({
        type: 'warning',
        title: t('warningAlert'),
        message: isUrdu ? 'براہ کرم درست اسٹاک درج کریں' : 'Please enter a valid stock quantity.',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const finalCost =
        costPrice && !isNaN(parseFloat(costPrice)) && parseFloat(costPrice) > 0
          ? parseFloat(costPrice)
          : undefined;

      const payload = {
        name: name.trim(),
        nameUrdu: productToEdit?.nameUrdu,
        price: parsedPrice,
        costPrice: finalCost,
        stock: parsedStock,
        category: productToEdit?.category || 'Others',
        unit,
        barcode: barcode.trim() || undefined,
        image: image.trim() || undefined,
      };

      if (productToEdit) {
        await updateProduct(productToEdit.id, payload);
      } else {
        await addProduct(payload);
      }
      onClose();
      resetForm();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestClose = () => {
    if (isPhotoMenuOpen) {
      setIsPhotoMenuOpen(false);
      return;
    }
    if (isBarcodeScannerOpen) {
      setIsBarcodeScannerOpen(false);
      return;
    }
    if (isCameraOpen) {
      setIsCameraOpen(false);
      return;
    }
    onClose();
  };

  const scrollFieldIntoView = () => {
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 80);
  };

  return (
    <>
      <Modal
        visible={visible}
        animationType="slide"
        transparent
        statusBarTranslucent
        onRequestClose={handleRequestClose}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.kav}
          keyboardVerticalOffset={0}>
          <View
            style={[
              styles.sheetWrap,
              {
                // Android: KAV doesn't shift bottom sheets — pad by keyboard height.
                // iOS: KeyboardAvoidingView handles lift; avoid double offset.
                paddingBottom:
                  Platform.OS === 'android' && keyboardHeight > 0 ? keyboardHeight : 0,
              },
            ]}>
            <Pressable style={styles.backdrop} onPress={handleRequestClose} />
            <View
              style={[
                styles.sheet,
                {
                  backgroundColor: theme.surface,
                  borderColor: softBorder,
                  maxHeight: keyboardHeight > 0 ? '100%' : '88%',
                },
              ]}>
            <View style={styles.handleWrap}>
              <View style={[styles.handle, { backgroundColor: softBorder }]} />
            </View>

            <View style={[styles.header, { borderBottomColor: softBorder }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { color: theme.text }]}>
                  {productToEdit
                    ? isUrdu
                      ? 'پروڈکٹ ترمیم'
                      : 'Edit product'
                    : isUrdu
                      ? 'نیا پروڈکٹ'
                      : 'New product'}
                </Text>
                <Text style={[styles.subtitle, { color: theme.textMuted }]}>
                  {isUrdu ? 'بس نام اور قیمت لکھیں' : 'Just enter name and price'}
                </Text>
              </View>
              <Pressable
                onPress={onClose}
                style={[styles.closeBtn, { backgroundColor: theme.surfaceSubtle }]}
                hitSlop={8}>
                <Ionicons name="close" size={18} color={theme.textMuted} />
              </Pressable>
            </View>

            <ScrollView
              ref={scrollRef}
              style={styles.scroll}
              contentContainerStyle={[
                styles.content,
                { paddingBottom: 16 },
              ]}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="interactive"
              showsVerticalScrollIndicator={false}>
              {/* 1. Core Essential: Compact Image Preview Button + Item Name (baseline-aligned) */}
              <View style={styles.namePhotoRow}>
                <View style={styles.photoPickerAnchor}>
                  <Pressable
                    onPress={() => setIsPhotoMenuOpen(true)}
                    accessibilityRole="button"
                    accessibilityLabel={isUrdu ? 'آئٹم کی تصویر تبدیل کریں' : 'Set item photo'}
                    style={({ pressed }) => [
                      styles.photoPreviewBtn,
                      pressed && { opacity: 0.86, transform: [{ scale: 0.96 }] },
                    ]}>
                    <View
                      style={[
                        styles.photoPreviewInner,
                        {
                          backgroundColor: settings.darkMode
                            ? 'rgba(56, 189, 248, 0.1)'
                            : '#EFF6FF',
                          borderColor: image
                            ? settings.darkMode
                              ? '#38BDF8'
                              : '#0284C7'
                            : settings.darkMode
                              ? 'rgba(56, 189, 248, 0.35)'
                              : 'rgba(2, 132, 199, 0.3)',
                          borderStyle: image ? 'solid' : 'dashed',
                        },
                      ]}>
                      {image ? (
                        <ProductImage uri={image} style={styles.photoImg} resizeMode="cover" />
                      ) : (
                        <Ionicons
                          name="image-outline"
                          size={26}
                          color={settings.darkMode ? '#38BDF8' : '#0284C7'}
                        />
                      )}
                      {isUploadingToDrive ? (
                        <View style={styles.photoUploading}>
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        </View>
                      ) : null}
                    </View>

                    <View
                      style={[
                        styles.photoEditBadge,
                        { borderColor: theme.surface },
                      ]}>
                      <Ionicons name="pencil" size={12} color="#FFFFFF" />
                    </View>
                  </Pressable>
                </View>

                <View style={styles.nameFieldWrap}>
                  <Text style={[styles.label, { color: theme.text }]}>
                    {isUrdu ? 'آئٹم کا نام *' : 'Item Name *'}
                  </Text>
                  <TextInput
                    style={[
                      styles.input,
                      {
                        backgroundColor: inputBg,
                        color: theme.text,
                        borderColor: focusedField === 'name' ? theme.primary : softBorder,
                      },
                    ]}
                    placeholder={isUrdu ? 'مثلاً چینی، گھی، چاول' : 'e.g. Sugar, Oil, Rice'}
                    placeholderTextColor={theme.textMuted}
                    value={name}
                    onChangeText={setName}
                    autoFocus={!productToEdit || !productToEdit.name}
                    onFocus={() => setFocusedField('name')}
                    onBlur={() => setFocusedField(null)}
                    returnKeyType="next"
                    onSubmitEditing={() => priceInputRef.current?.focus()}
                  />
                </View>
              </View>

              {/* 2. Core Essential: Sale Price */}
              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.text }]}>
                  {isUrdu ? 'قیمت *' : 'Sale Price *'}
                </Text>
                <View
                  style={[
                    styles.prefixInput,
                    {
                      backgroundColor: inputBg,
                      borderColor: focusedField === 'price' ? theme.primary : softBorder,
                    },
                  ]}>
                  <Text style={[styles.prefix, { color: theme.primaryDark }]}>
                    {settings.currencySymbol}
                  </Text>
                  <TextInput
                    ref={priceInputRef}
                    style={[styles.prefixField, { color: theme.text }]}
                    placeholder="0"
                    placeholderTextColor={theme.textMuted}
                    keyboardType="numeric"
                    value={price}
                    onChangeText={setPrice}
                    onFocus={() => setFocusedField('price')}
                    onBlur={() => setFocusedField(null)}
                    returnKeyType={showMoreDetails ? 'next' : 'done'}
                    onSubmitEditing={() => {
                      if (showMoreDetails) {
                        stockInputRef.current?.focus();
                      } else {
                        handleSubmit();
                      }
                    }}
                  />
                </View>
              </View>

              {/* Expandable Optional Details Toggle */}
              <Pressable
                onPress={() => setShowMoreDetails((v) => !v)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.moreToggleBtn,
                  {
                    backgroundColor: theme.surfaceSubtle,
                    borderColor: softBorder,
                  },
                  pressed && { opacity: 0.8 },
                ]}>
                <Ionicons
                  name={showMoreDetails ? 'chevron-up' : 'options-outline'}
                  size={16}
                  color={theme.primary}
                />
                <Text style={[styles.moreToggleText, { color: theme.text }]} numberOfLines={1}>
                  {showMoreDetails
                    ? isUrdu
                      ? 'کم تفصیلات دکھائیں'
                      : 'Hide extra details'
                    : isUrdu
                      ? `مزید تفصیلات (اسٹاک: ${stock || '50'}, لاگت، بارکوڈ)`
                      : `More details (Stock: ${stock || '50'}, Cost, Barcode)`}
                </Text>
              </Pressable>

              {showMoreDetails && (
                <View style={styles.moreSection}>
                  {/* Stock + Cost Price */}
                  <View style={styles.twoCol}>
                    <View style={[styles.field, { flex: 1 }]}>
                      <Text style={[styles.label, { color: theme.text }]}>
                        {isUrdu ? 'اسٹاک' : 'Stock'}
                      </Text>
                      <TextInput
                        ref={stockInputRef}
                        style={[
                          styles.input,
                          {
                            backgroundColor: inputBg,
                            color: theme.text,
                            borderColor: focusedField === 'stock' ? theme.primary : softBorder,
                          },
                        ]}
                        placeholder="50"
                        placeholderTextColor={theme.textMuted}
                        keyboardType="numeric"
                        value={stock}
                        onChangeText={setStock}
                        onFocus={() => {
                          setFocusedField('stock');
                          scrollFieldIntoView();
                        }}
                        onBlur={() => setFocusedField(null)}
                        returnKeyType="next"
                        onSubmitEditing={() => barcodeInputRef.current?.focus()}
                      />
                    </View>

                    <View style={[styles.field, { flex: 1 }]}>
                      <Text style={[styles.label, { color: theme.text }]}>
                        {isUrdu ? 'خرید قیمت' : 'Cost price'}
                      </Text>
                      <View
                        style={[
                          styles.prefixInput,
                          {
                            backgroundColor: inputBg,
                            borderColor: focusedField === 'cost' ? theme.primary : softBorder,
                          },
                        ]}>
                        <Text style={[styles.prefix, { color: theme.textMuted }]}>
                          {settings.currencySymbol}
                        </Text>
                        <TextInput
                          style={[styles.prefixField, { color: theme.text }]}
                          placeholder="0"
                          placeholderTextColor={theme.textMuted}
                          keyboardType="numeric"
                          value={costPrice}
                          onChangeText={setCostPrice}
                          onFocus={() => {
                            setFocusedField('cost');
                            scrollFieldIntoView();
                          }}
                          onBlur={() => setFocusedField(null)}
                          returnKeyType="next"
                          onSubmitEditing={() => barcodeInputRef.current?.focus()}
                        />
                      </View>
                    </View>
                  </View>

                  {hasValidCost && parsedPrice > 0 ? (
                    <Text style={[styles.profitHint, { color: theme.success }]}>
                      {isUrdu
                        ? `منافع ${settings.currencySymbol}${unitProfit} / ${activeUnit.shortCode}`
                        : `Profit ${settings.currencySymbol}${unitProfit} / ${activeUnit.shortCode}`}
                    </Text>
                  ) : null}

                  {/* Unit pills */}
                  <View style={styles.field}>
                    <Text style={[styles.label, { color: theme.text }]}>
                      {isUrdu ? 'اکائی' : 'Unit'}
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.unitRow}>
                      {UNIT_OPTIONS.map((opt) => {
                        const active = unit === opt.key;
                        return (
                          <Pressable
                            key={opt.key}
                            onPress={() => setUnit(opt.key)}
                            style={[
                              styles.unitPill,
                              {
                                backgroundColor: active ? theme.primaryLight : theme.surfaceSubtle,
                                borderColor: active ? theme.primary : softBorder,
                              },
                            ]}>
                            <Text
                              style={{
                                color: active ? theme.primaryDark : theme.textSecondary,
                                fontSize: 12,
                                fontWeight: '700',
                              }}>
                              {isUrdu ? opt.labelUrdu : opt.shortCode}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  </View>

                  {/* Barcode (Optional) */}
                  <View style={styles.field}>
                    <Text style={[styles.label, { color: theme.text }]}>
                      {isUrdu ? 'بارکوڈ (اختیاری)' : 'Barcode (Optional)'}
                    </Text>
                    <View style={styles.barcodeRow}>
                      <View
                        style={[
                          styles.barcodeInputWrap,
                          {
                            backgroundColor: inputBg,
                            borderColor: focusedField === 'barcode' ? theme.primary : softBorder,
                          },
                        ]}>
                        <Ionicons
                          name="barcode-outline"
                          size={18}
                          color={barcode ? theme.primary : theme.textMuted}
                          style={styles.barcodeIcon}
                        />
                        <TextInput
                          ref={barcodeInputRef}
                          style={[styles.barcodeInput, { color: theme.text }]}
                          placeholder={isUrdu ? 'بارکوڈ سکین یا درج کریں' : 'Scan or enter barcode'}
                          placeholderTextColor={theme.textMuted}
                          value={barcode}
                          onChangeText={setBarcode}
                          onFocus={() => {
                            setFocusedField('barcode');
                            scrollFieldIntoView();
                          }}
                          onBlur={() => setFocusedField(null)}
                          keyboardType="default"
                          returnKeyType="done"
                          onSubmitEditing={handleSubmit}
                        />
                        {barcode ? (
                          <Pressable
                            onPress={() => setBarcode('')}
                            hitSlop={8}
                            style={styles.barcodeClearBtn}
                            accessibilityLabel="Clear barcode">
                            <Ionicons name="close-circle" size={17} color={theme.textMuted} />
                          </Pressable>
                        ) : null}
                      </View>

                      <Pressable
                        onPress={() => setIsBarcodeScannerOpen(true)}
                        style={({ pressed }) => [
                          styles.scanBtn,
                          { backgroundColor: theme.primary },
                          pressed && { opacity: 0.88 },
                        ]}
                        accessibilityLabel={isUrdu ? 'بارکوڈ سکین کریں' : 'Scan barcode'}>
                        <Ionicons name="scan-outline" size={17} color="#FFFFFF" />
                        <Text style={styles.scanBtnText}>
                          {isUrdu ? 'سکین' : 'Scan'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              )}
            </ScrollView>

            <View
              style={[
                styles.footer,
                {
                  borderTopColor: softBorder,
                  paddingBottom: safeBottomPadding,
                },
              ]}>
              <Pressable
                onPress={onClose}
                style={[styles.cancelBtn, { borderColor: softBorder }]}>
                <Text style={[styles.cancelText, { color: theme.textSecondary }]}>
                  {t('cancel')}
                </Text>
              </Pressable>
              <Pressable
                onPress={handleSubmit}
                disabled={isSubmitting || isUploadingToDrive}
                style={({ pressed }) => [
                  styles.saveBtn,
                  {
                    backgroundColor:
                      isSubmitting || isUploadingToDrive ? theme.border : theme.primary,
                  },
                  pressed && { opacity: 0.92 },
                ]}>
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Ionicons name="checkmark" size={18} color="#FFFFFF" />
                )}
                <Text style={styles.saveText}>
                  {isSubmitting
                    ? isUrdu
                      ? 'محفوظ…'
                      : 'Saving…'
                    : isUrdu
                      ? 'محفوظ کریں'
                      : 'Save'}
                </Text>
              </Pressable>
            </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Mini Photo Menu Modal: Closes on phone Back button or action, NOT on screen press */}
      <Modal
        visible={isPhotoMenuOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setIsPhotoMenuOpen(false)}>
        {/* Full-screen backdrop that absorbs touches WITHOUT closing */}
        <View style={styles.photoMenuBackdrop}>
          <View
            style={[
              styles.photoMenuCard,
              {
                backgroundColor: settings.darkMode ? '#1E293B' : '#FFFFFF',
                borderColor: softBorder,
              },
            ]}>
            {/* Header */}
            <View style={styles.photoMenuHeader}>
              <View
                style={[
                  styles.photoMenuHeaderIconBox,
                  {
                    backgroundColor: settings.darkMode
                      ? 'rgba(56, 189, 248, 0.18)'
                      : '#EFF6FF',
                  },
                ]}>
                <Ionicons
                  name="image"
                  size={20}
                  color={settings.darkMode ? '#38BDF8' : '#0284C7'}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.photoMenuTitle, { color: theme.text }]}>
                  {isUrdu ? 'پروڈکٹ کی تصویر' : 'Product Photo'}
                </Text>
                <Text style={[styles.photoMenuSub, { color: theme.textMuted }]}>
                  {isUrdu ? 'کیمرہ یا گیلری منتخب کریں' : 'Choose Camera or Gallery'}
                </Text>
              </View>
            </View>

            <View style={[styles.photoMenuDivider, { backgroundColor: softBorder }]} />

            {/* 📷 1. Camera Option */}
            <Pressable
              onPress={() => {
                setIsPhotoMenuOpen(false);
                takePhoto();
              }}
              android_ripple={{ color: 'rgba(2, 132, 199, 0.15)' }}
              accessibilityRole="button"
              accessibilityLabel={isUrdu ? 'کیمرہ' : 'Camera'}
              style={({ pressed }) => [
                styles.photoMenuOptionBtn,
                pressed && { opacity: 0.75, transform: [{ scale: 0.98 }] },
              ]}>
              <View
                style={[
                  styles.photoMenuOptionIconBox,
                  {
                    backgroundColor: settings.darkMode
                      ? 'rgba(56, 189, 248, 0.15)'
                      : '#EFF6FF',
                  },
                ]}>
                <Ionicons
                  name="camera"
                  size={22}
                  color={settings.darkMode ? '#38BDF8' : '#0284C7'}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.photoMenuOptionTitle, { color: theme.text }]}>
                  {isUrdu ? 'کیمرہ' : 'Camera'}
                </Text>
                <Text style={[styles.photoMenuOptionDesc, { color: theme.textMuted }]}>
                  {isUrdu ? 'تازہ تصویر بنائیں' : 'Take a new photo'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={17} color={theme.textMuted} />
            </Pressable>

            {/* 🖼️ 2. Gallery Option */}
            <Pressable
              onPress={() => {
                setIsPhotoMenuOpen(false);
                pickImage();
              }}
              android_ripple={{ color: 'rgba(79, 70, 229, 0.15)' }}
              accessibilityRole="button"
              accessibilityLabel={isUrdu ? 'گیلری' : 'Gallery'}
              style={({ pressed }) => [
                styles.photoMenuOptionBtn,
                pressed && { opacity: 0.75, transform: [{ scale: 0.98 }] },
              ]}>
              <View
                style={[
                  styles.photoMenuOptionIconBox,
                  {
                    backgroundColor: settings.darkMode
                      ? 'rgba(165, 180, 252, 0.15)'
                      : '#EEF2FF',
                  },
                ]}>
                <Ionicons
                  name="images"
                  size={22}
                  color={settings.darkMode ? '#A5B4FC' : '#4F46E5'}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.photoMenuOptionTitle, { color: theme.text }]}>
                  {isUrdu ? 'گیلری' : 'Gallery'}
                </Text>
                <Text style={[styles.photoMenuOptionDesc, { color: theme.textMuted }]}>
                  {isUrdu ? 'فون سے منتخب کریں' : 'Choose from phone gallery'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={17} color={theme.textMuted} />
            </Pressable>

            {/* 🗑️ 3. Remove Option (if photo present) */}
            {image ? (
              <Pressable
                onPress={() => {
                  setImage('');
                  setIsPhotoMenuOpen(false);
                }}
                android_ripple={{ color: 'rgba(239, 68, 68, 0.15)' }}
                accessibilityRole="button"
                accessibilityLabel={isUrdu ? 'تصویر ہٹائیں' : 'Remove photo'}
                style={({ pressed }) => [
                  styles.photoMenuOptionBtn,
                  pressed && { opacity: 0.75, transform: [{ scale: 0.98 }] },
                ]}>
                <View
                  style={[
                    styles.photoMenuOptionIconBox,
                    {
                      backgroundColor: settings.darkMode
                        ? 'rgba(239, 68, 68, 0.15)'
                        : '#FEE2E2',
                    },
                  ]}>
                  <Ionicons name="trash-outline" size={22} color={theme.danger} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.photoMenuOptionTitle, { color: theme.danger }]}>
                    {isUrdu ? 'تصویر ہٹائیں' : 'Remove Photo'}
                  </Text>
                  <Text style={[styles.photoMenuOptionDesc, { color: theme.textMuted }]}>
                    {isUrdu ? 'موجودہ تصویر خارج کریں' : 'Clear current picture'}
                  </Text>
                </View>
              </Pressable>
            ) : null}

            {/* Cancel Row */}
            <View style={[styles.photoMenuDivider, { backgroundColor: softBorder }]} />
            <Pressable
              onPress={() => setIsPhotoMenuOpen(false)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={isUrdu ? 'بند کریں' : 'Cancel'}
              style={({ pressed }) => [
                styles.photoMenuCancelBtn,
                { backgroundColor: theme.surfaceSubtle },
                pressed && { opacity: 0.75 },
              ]}>
              <Text style={[styles.photoMenuCancelText, { color: theme.textMuted }]}>
                {isUrdu ? 'منسوخ (بیک)' : 'Cancel (Back)'}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <CameraModal
        visible={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onCapture={(uri) => handleImageSelected(uri)}
        title={name.trim() ? `Photo: ${name.trim()}` : t('takePhoto')}
      />

      <ProductBarcodeModal
        visible={isBarcodeScannerOpen}
        onClose={() => setIsBarcodeScannerOpen(false)}
        onApplyBarcode={(code) => setBarcode(code)}
        currentBarcode={barcode}
        productIdToExclude={productToEdit?.id}
      />
    </>
  );
};

const styles = StyleSheet.create({
  kav: {
    flex: 1,
  },
  sheetWrap: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  sheet: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderCurve: 'continuous',
    borderWidth: Platform.OS === 'web' ? 1 : 0,
    overflow: 'hidden',
    ...Shadows.lg,
  },
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  handleWrap: {
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 2,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 1,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 14,
    gap: 12,
  },
  namePhotoRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
    zIndex: 60,
    elevation: 12,
    overflow: 'visible',
  },
  photoPickerAnchor: {
    position: 'relative',
    zIndex: 60,
    overflow: 'visible',
  },
  photoPreviewBtn: {
    width: 64,
    height: 64,
    position: 'relative',
  },
  photoPreviewInner: {
    width: 64,
    height: 64,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photoEditBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#0284C7',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoImg: {
    width: '100%',
    height: '100%',
  },
  photoUploading: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  /* Mini Photo Menu Modal (Closes on phone Back, NOT on screen press) */
  photoMenuBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  photoMenuCard: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 16,
    elevation: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
  },
  photoMenuHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 8,
  },
  photoMenuHeaderIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoMenuTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  photoMenuSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
  photoMenuDivider: {
    height: 1,
    marginVertical: 6,
  },
  photoMenuOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  photoMenuOptionIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoMenuOptionTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  photoMenuOptionDesc: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  photoMenuCancelBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 40,
    borderRadius: 12,
    marginTop: 4,
  },
  photoMenuCancelText: {
    fontSize: 13,
    fontWeight: '700',
  },
  nameFieldWrap: {
    flex: 1,
    gap: 6,
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  input: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 15,
    fontWeight: '600',
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  prefixInput: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  prefix: {
    paddingHorizontal: 10,
    fontSize: 14,
    fontWeight: '800',
  },
  prefixField: {
    flex: 1,
    height: '100%',
    fontSize: 16,
    fontWeight: '700',
    paddingRight: 10,
  },
  unitRow: {
    gap: 6,
    paddingVertical: 2,
  },
  unitPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  profitHint: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  barcodeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  barcodeInputWrap: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  barcodeIcon: {
    marginLeft: 12,
    marginRight: 6,
  },
  barcodeInput: {
    flex: 1,
    height: '100%',
    fontSize: 15,
    fontWeight: '600',
    paddingRight: 6,
  },
  barcodeClearBtn: {
    paddingHorizontal: 8,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanBtn: {
    height: 46,
    paddingHorizontal: 14,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  scanBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  moreToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 2,
  },
  moreToggleText: {
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  moreSection: {
    gap: 12,
    paddingTop: 4,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: Spacing.lg,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  cancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '700',
  },
  saveBtn: {
    flex: 1.4,
    height: 48,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  saveText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});
