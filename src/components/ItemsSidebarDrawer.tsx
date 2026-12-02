import { ProductImage } from '@/components/ProductImage';
import { SearchBar } from '@/components/ui/SearchBar';
import { STAPLE_ITEMS } from '@/constants/staples';
import { Colors, Spacing } from '@/constants/theme';
import { useShop } from '@/context/ShopContext';
import { SAMPLE_PRODUCTS } from '@/services/demoDataService';
import { CartItem, Product, ProductCategory } from '@/types';
import { formatCompactPrice } from '@/utils/formatters';
import { productIconFor } from '@/utils/productIcon';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const SIDEBAR_STARTER_SEEDED_KEY = '@shopkeeper_sidebar_starter_seeded_v1';

interface ItemsSidebarDrawerProps {
  visible: boolean;
  products: Product[];
  cart: CartItem[];
  billTotal: number;
  onAddProduct: (product: Product) => void;
  onUpdateQuantity: (productId: string, delta: number) => void;
  onOpenScanner: () => void;
  onClose: () => void;
}

export const ItemsSidebarDrawer: React.FC<ItemsSidebarDrawerProps> = ({
  visible,
  products,
  cart,
  billTotal,
  onAddProduct,
  onUpdateQuantity,
  onOpenScanner,
  onClose,
}) => {
  const {
    settings,
    language,
    setIsAddProductOpen,
    isProductsLoading,
    loadStapleProducts,
    removePreloadedProducts,
    clearAllProducts,
  } = useShop();
  const isUrdu = language === 'ur';
  const theme = settings.darkMode ? Colors.dark : Colors.light;
  const softBorder = settings.darkMode
    ? 'rgba(255,255,255,0.1)'
    : 'rgba(148, 163, 184, 0.25)';

  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const drawerWidth = Math.min(Math.round(width * 0.88), 420);

  const [isMounted, setIsMounted] = useState(visible);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory>('All');
  const [isSeedingStarter, setIsSeedingStarter] = useState(false);
  const [isRemovingPreloaded, setIsRemovingPreloaded] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [actionSuccessMessage, setActionSuccessMessage] = useState<string | null>(null);

  const slideX = useRef(new Animated.Value(drawerWidth)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;

  // Detect preloaded / staple sample products
  const preloadedProducts = useMemo(() => {
    return products.filter(
      (p) =>
        p.id.startsWith('prod_staple_') ||
        p.id.startsWith('staple_') ||
        SAMPLE_PRODUCTS.some(
          (sp) => sp.id === p.id || sp.name.toLowerCase() === p.name.toLowerCase()
        ) ||
        STAPLE_ITEMS.some(
          (s) =>
            s.name.toLowerCase() === p.name.toLowerCase() ||
            (s.nameUrdu && p.nameUrdu && s.nameUrdu === p.nameUrdu)
        )
    );
  }, [products]);

  const preloadedCount = preloadedProducts.length;

  const handleLoadSampleItems = async () => {
    if (isSeedingStarter) return;
    setIsSeedingStarter(true);
    try {
      await loadStapleProducts(18);
      setActionSuccessMessage(
        isUrdu ? '18 نمونہ اشیاء شامل کر دی گئیں۔' : 'Loaded 18 sample items.'
      );
      setTimeout(() => setActionSuccessMessage(null), 3000);
    } catch (err) {
      console.error('[ItemsSidebarDrawer] Error loading sample items:', err);
    } finally {
      setIsSeedingStarter(false);
    }
  };

  const executeRemovePreloaded = async () => {
    setIsRemovingPreloaded(true);
    try {
      const removed = await removePreloadedProducts();
      setShowConfirmModal(false);
      setActionSuccessMessage(
        isUrdu
          ? `${removed} نمونہ اشیاء کامیابی سے ہٹا دی گئیں۔`
          : `Removed ${removed} preloaded sample items.`
      );
      setTimeout(() => setActionSuccessMessage(null), 3000);
    } catch (err) {
      console.error('[ItemsSidebarDrawer] Failed to remove preloaded items:', err);
    } finally {
      setIsRemovingPreloaded(false);
    }
  };

  const executeClearAll = async () => {
    setIsRemovingPreloaded(true);
    try {
      const cleared = await clearAllProducts();
      setShowConfirmModal(false);
      setActionSuccessMessage(
        isUrdu
          ? `تمام ${cleared} اشیاء کامیابی سے صاف کر دی گئیں۔`
          : `Cleared all ${cleared} items from catalog.`
      );
      setTimeout(() => setActionSuccessMessage(null), 3000);
    } catch (err) {
      console.error('[ItemsSidebarDrawer] Failed to clear all items:', err);
    } finally {
      setIsRemovingPreloaded(false);
    }
  };

  useEffect(() => {
    if (visible) {
      setIsMounted(true);
      slideX.setValue(drawerWidth);
      backdropOpacity.setValue(0);
      Animated.parallel([
        Animated.timing(backdropOpacity, {
          toValue: 1,
          duration: 210,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(slideX, {
          toValue: 0,
          duration: 250,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    } else if (isMounted) {
      Animated.parallel([
        Animated.timing(backdropOpacity, {
          toValue: 0,
          duration: 180,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(slideX, {
          toValue: drawerWidth,
          duration: 210,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) {
          setIsMounted(false);
        }
      });
    }
  }, [visible, drawerWidth, slideX, backdropOpacity, isMounted]);

  const availableCategories = useMemo<ProductCategory[]>(() => {
    const cats = new Set<ProductCategory>();
    for (const p of products) {
      if (p.category && p.category !== 'All') {
        cats.add(p.category);
      }
    }
    return ['All', ...Array.from(cats)];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.nameUrdu && p.nameUrdu.toLowerCase().includes(q)) ||
        (p.barcode && p.barcode.toLowerCase().includes(q));
      const matchCat =
        selectedCategory === 'All' || p.category === selectedCategory;
      return matchSearch && matchCat;
    });
  }, [products, searchQuery, selectedCategory]);

  const getProductName = (prod: Product) => {
    if (isUrdu && prod.nameUrdu) return prod.nameUrdu;
    return prod.name.replace(/\s*\([\u0600-\u06FF\s/]+\)$/, '').trim();
  };

  const totalUnitsInBill = cart.reduce(
    (sum, item) => sum + (Number.isInteger(item.quantity) ? item.quantity : 1),
    0
  );

  if (!isMounted) return null;

  return (
    <Modal
      visible={isMounted}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <Animated.View
          style={[
            styles.backdrop,
            { opacity: backdropOpacity },
          ]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            accessibilityLabel={isUrdu ? 'بند کریں' : 'Close items sidebar'}
          />
        </Animated.View>

        <Animated.View
          style={[
            styles.drawerPanel,
            {
              width: drawerWidth,
              backgroundColor: theme.background,
              borderLeftColor: softBorder,
              paddingTop:
                insets.top > 0
                  ? insets.top + 6
                  : Platform.OS === 'ios'
                    ? 20
                    : 14,
              paddingBottom: insets.bottom > 0 ? insets.bottom : 12,
              transform: [{ translateX: slideX }],
            },
          ]}>
          {/* Success Toast Notification */}
          {!!actionSuccessMessage && (
            <View style={styles.successToast}>
              <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />
              <Text style={styles.successToastText}>{actionSuccessMessage}</Text>
            </View>
          )}

          {/* 1. Drawer Header */}
          <View style={[styles.headerRow, { borderBottomColor: softBorder }]}>
            <View style={styles.headerTitleCol}>
              <Text style={[styles.headerTitle, { color: theme.text }]}>
                {isUrdu ? 'تمام اشیاء' : 'Items'}
              </Text>
              <Text style={[styles.headerSub, { color: theme.textMuted }]}>
                {products.length}{' '}
                {isUrdu
                  ? 'اشیاء دستیاب'
                  : products.length === 1
                    ? 'item available'
                    : 'items available'}
                {totalUnitsInBill > 0
                  ? ` · ${totalUnitsInBill} ${isUrdu ? 'بل میں' : 'in bill'}`
                  : ''}
              </Text>
            </View>

            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={isUrdu ? 'بند کریں' : 'Close'}
              style={({ pressed }) => [
                styles.closeBtn,
                {
                  backgroundColor: settings.darkMode ? '#1E293B' : '#E2E8F0',
                },
                pressed && { opacity: 0.78, transform: [{ scale: 0.96 }] },
              ]}>
              <Ionicons name="close" size={18} color={theme.text} />
              <Text style={[styles.closeBtnText, { color: theme.text }]}>
                {isUrdu ? 'بند' : 'Close'}
              </Text>
            </Pressable>
          </View>

          {/* 2. Search + Quick Scan Bar + Prominent Add New Item CTA */}
          <View style={styles.searchSection}>
            <View style={styles.searchRow}>
              <View style={styles.searchBarWrap}>
                <SearchBar
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder={
                    isUrdu ? 'نام یا بارکوڈ تلاش کریں...' : 'Search item or barcode...'
                  }
                  height={42}
                />
              </View>
              <Pressable
                onPress={() => {
                  onClose();
                  onOpenScanner();
                }}
                accessibilityRole="button"
                accessibilityLabel={isUrdu ? 'بارکوڈ اسکین' : 'Scan barcode'}
                style={({ pressed }) => [
                  styles.scanBtn,
                  {
                    backgroundColor: settings.darkMode
                      ? 'rgba(56, 189, 248, 0.16)'
                      : '#EFF6FF',
                    borderColor: settings.darkMode
                      ? 'rgba(56, 189, 248, 0.35)'
                      : 'rgba(2, 132, 199, 0.25)',
                  },
                  pressed && { opacity: 0.8 },
                ]}>
                <Ionicons
                  name="barcode-outline"
                  size={20}
                  color={settings.darkMode ? '#38BDF8' : '#0284C7'}
                />
              </Pressable>
            </View>

            {/* Contextual Preloaded Notice Strip with 1-Tap Remove Button */}
            {preloadedCount > 0 && (
              <View
                style={[
                  styles.preloadedNoticeStrip,
                  {
                    backgroundColor: settings.darkMode
                      ? 'rgba(239, 68, 68, 0.08)'
                      : '#FEF2F2',
                    borderColor: settings.darkMode
                      ? 'rgba(239, 68, 68, 0.25)'
                      : '#FECACA',
                  },
                ]}>
                <View style={styles.preloadedNoticeLeft}>
                  <Ionicons name="sparkles" size={13} color="#EF4444" />
                  <Text
                    style={[
                      styles.preloadedNoticeText,
                      { color: settings.darkMode ? '#FCA5A5' : '#B91C1C' },
                    ]}>
                    {isUrdu
                      ? `${preloadedCount} نمونہ اشیاء موجود ہیں`
                      : `${preloadedCount} preloaded starter items active`}
                  </Text>
                </View>

                <Pressable
                  onPress={() => setShowConfirmModal(true)}
                  hitSlop={6}
                  style={({ pressed }) => [
                    styles.preloadedNoticeActionBtn,
                    pressed && { opacity: 0.75 },
                  ]}>
                  <Ionicons name="trash-outline" size={12} color="#EF4444" />
                  <Text style={styles.preloadedNoticeActionText}>
                    {isUrdu ? 'ہٹائیں' : 'Remove'}
                  </Text>
                </Pressable>
              </View>
            )}

            <Pressable
              onPress={() => {
                onClose();
                setIsAddProductOpen(true);
              }}
              accessibilityRole="button"
              accessibilityLabel={isUrdu ? 'نیا آئٹم شامل کریں' : 'Add New Item'}
              style={({ pressed }) => [
                styles.addNewBannerBtn,
                {
                  backgroundColor: settings.darkMode ? '#0369A1' : '#0284C7',
                  borderColor: settings.darkMode
                    ? 'rgba(56, 189, 248, 0.45)'
                    : 'rgba(2, 132, 199, 0.9)',
                },
                pressed && { opacity: 0.9, transform: [{ scale: 0.985 }] },
              ]}>
              <View style={styles.addNewBannerIconBox}>
                <Ionicons name="add-circle" size={21} color="#FFFFFF" />
              </View>
              <View style={styles.addNewBannerTextCol}>
                <Text style={styles.addNewBannerTitle} numberOfLines={1}>
                  {isUrdu ? 'نیا آئٹم شامل کریں' : 'Add New Item'}
                </Text>
                <Text style={styles.addNewBannerSub} numberOfLines={1}>
                  {isUrdu
                    ? 'نام، قیمت اور تصویر فوری درج کریں'
                    : 'Create product with name, price & photo'}
                </Text>
              </View>
              <View style={styles.addNewBannerArrow}>
                <Ionicons name="arrow-forward" size={14} color="#0284C7" />
              </View>
            </Pressable>

            {availableCategories.length > 2 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.catRow}>
                {availableCategories.map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => setSelectedCategory(cat)}
                      style={({ pressed }) => [
                        styles.catPill,
                        {
                          backgroundColor: active
                            ? theme.primary
                            : settings.darkMode
                              ? '#162235'
                              : '#FFFFFF',
                          borderColor: active ? theme.primary : softBorder,
                        },
                        pressed && { opacity: 0.82 },
                      ]}>
                      <Text
                        style={[
                          styles.catPillText,
                          {
                            color: active ? '#FFFFFF' : theme.textSecondary,
                          },
                        ]}>
                        {cat === 'All' && isUrdu ? 'سب' : cat}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </View>

          {/* 3. Scrollable Product Cards */}
          {isSeedingStarter ? (
            <View style={styles.emptyBox}>
              <ActivityIndicator size="large" color={theme.primary} />
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                {isUrdu ? 'نمونہ اشیاء لوڈ ہو رہی ہیں...' : 'Loading Sample Items...'}
              </Text>
            </View>
          ) : isProductsLoading && products.length === 0 ? (
            <View style={styles.emptyBox}>
              <ActivityIndicator size="large" color={theme.primary} />
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                {isUrdu ? 'اشیاء لوڈ ہو رہی ہیں...' : 'Loading Items...'}
              </Text>
            </View>
          ) : products.length === 0 ? (
            <View style={styles.emptyBox}>
              <View
                style={[
                  styles.emptyIconCircle,
                  {
                    backgroundColor: settings.darkMode
                      ? 'rgba(16, 185, 129, 0.14)'
                      : '#ECFDF5',
                  },
                ]}>
                <Ionicons name="cube-outline" size={34} color={theme.primary} />
              </View>
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                {isUrdu ? 'کوئی آئٹم شامل نہیں' : 'No Items Added Yet'}
              </Text>
              <Text style={[styles.emptySub, { color: theme.textMuted }]}>
                {isUrdu
                  ? 'اپنی اشیاء شامل کریں یا نمونہ اشیاء لوڈ کریں۔'
                  : 'Add your own shop products or load sample items to get started.'}
              </Text>
              <Pressable
                onPress={() => {
                  onClose();
                  setIsAddProductOpen(true);
                }}
                style={({ pressed }) => [
                  styles.addFirstBtn,
                  { backgroundColor: theme.primary },
                  pressed && { opacity: 0.88 },
                ]}>
                <Ionicons name="add-circle-outline" size={18} color="#FFFFFF" />
                <Text style={styles.addFirstBtnText}>
                  {isUrdu ? 'نیا آئٹم شامل کریں' : 'Add Product'}
                </Text>
              </Pressable>
              <Pressable
                onPress={handleLoadSampleItems}
                style={({ pressed }) => [
                  styles.resetBtn,
                  { borderColor: softBorder, backgroundColor: theme.card },
                  pressed && { opacity: 0.8 },
                ]}>
                <Text style={[styles.resetBtnText, { color: theme.text }]}>
                  {isUrdu ? 'نمونہ اشیاء لوڈ کریں' : 'Load Sample Items'}
                </Text>
              </Pressable>
            </View>
          ) : (
            <FlatList
              key="sidebar-grid-3"
              data={filteredProducts}
              keyExtractor={(item) => item.id}
              numColumns={3}
              columnWrapperStyle={styles.gridRow}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.listContent}
              ListEmptyComponent={
                <View style={styles.emptyBox}>
                  <Ionicons name="search-outline" size={32} color={theme.textMuted} />
                  <Text style={[styles.emptyTitle, { color: theme.text }]}>
                    {isUrdu ? 'کوئی آئٹم نہیں ملا' : 'No Matching Items'}
                  </Text>
                  <Pressable
                    onPress={() => {
                      setSearchQuery('');
                      setSelectedCategory('All');
                    }}
                    style={[
                      styles.resetBtn,
                      { borderColor: softBorder, backgroundColor: theme.card },
                    ]}>
                    <Text style={[styles.resetBtnText, { color: theme.text }]}>
                      {isUrdu ? 'سب دکھائیں' : 'Show All Items'}
                    </Text>
                  </Pressable>
                </View>
              }
              renderItem={({ item: prod }) => {
                const inCart = cart.find((c) => c.product.id === prod.id);
                const qty = inCart ? inCart.quantity : 0;
                const isOut = prod.stock <= 0;
                return (
                  <View
                    style={[
                      styles.gridCard,
                      {
                        backgroundColor:
                          qty > 0
                            ? settings.darkMode
                              ? '#0D2620'
                              : '#F0FDF4'
                            : theme.card,
                        borderColor:
                          qty > 0
                            ? theme.primary
                            : softBorder,
                      },
                    ]}>
                    {/* Top Media Row */}
                    <Pressable
                      onPress={() => onAddProduct(prod)}
                      style={styles.gridThumbBox}>
                      <ProductImage
                        uri={prod.image || prod.imageUri}
                        productId={prod.id}
                        iconName={productIconFor(prod.name, prod.category)}
                        style={styles.gridThumb}
                      />

                      {/* In-cart count badge */}
                      {qty > 0 && (
                        <View
                          style={[
                            styles.gridCartBadge,
                            { backgroundColor: theme.primary },
                          ]}>
                          <Text style={styles.gridCartBadgeText}>
                            x{qty}
                          </Text>
                        </View>
                      )}

                      {/* Out of stock tag */}
                      {isOut && (
                        <View style={styles.gridOutBadge}>
                          <Text style={styles.gridOutBadgeText}>
                            {isUrdu ? 'ختم' : '0'}
                          </Text>
                        </View>
                      )}
                    </Pressable>

                    {/* Middle Info */}
                    <Pressable
                      onPress={() => onAddProduct(prod)}
                      style={styles.gridInfoCol}>
                      <Text
                        style={[styles.gridItemName, { color: theme.text }]}
                        numberOfLines={2}>
                        {getProductName(prod)}
                      </Text>
                      <Text
                        style={[styles.gridItemPrice, { color: theme.primary }]}
                        numberOfLines={1}>
                        {settings.currencySymbol}
                        {formatCompactPrice(prod.price)}
                      </Text>
                    </Pressable>

                    {/* Bottom Action: Either tap to add or compact stepper */}
                    {qty > 0 ? (
                      <View style={styles.gridStepper}>
                        <Pressable
                          onPress={() => onUpdateQuantity(prod.id, -1)}
                          hitSlop={6}
                          accessibilityRole="button"
                          accessibilityLabel={`Decrease ${prod.name}`}
                          style={({ pressed }) => [
                            styles.gridStepBtn,
                            {
                              backgroundColor:
                                qty <= 1
                                  ? settings.darkMode
                                    ? 'rgba(239, 68, 68, 0.2)'
                                    : '#FEE2E2'
                                  : settings.darkMode
                                    ? '#1E293B'
                                    : '#E2E8F0',
                            },
                            pressed && { opacity: 0.75 },
                          ]}>
                          <Ionicons
                            name={qty <= 1 ? 'trash-outline' : 'remove'}
                            size={13}
                            color={qty <= 1 ? theme.danger : theme.text}
                          />
                        </Pressable>

                        <Text
                          style={[styles.gridStepQty, { color: theme.text }]}
                          numberOfLines={1}>
                          {qty}
                        </Text>

                        <Pressable
                          onPress={() => onAddProduct(prod)}
                          hitSlop={6}
                          accessibilityRole="button"
                          accessibilityLabel={`Increase ${prod.name}`}
                          style={({ pressed }) => [
                            styles.gridStepBtn,
                            { backgroundColor: theme.primary },
                            pressed && { opacity: 0.75 },
                          ]}>
                          <Ionicons name="add" size={14} color="#FFFFFF" />
                        </Pressable>
                      </View>
                    ) : (
                      <Pressable
                        onPress={() => onAddProduct(prod)}
                        accessibilityRole="button"
                        accessibilityLabel={`Add ${prod.name}`}
                        style={({ pressed }) => [
                          styles.gridAddBtn,
                          {
                            backgroundColor: settings.darkMode
                              ? 'rgba(16, 185, 129, 0.16)'
                              : '#ECFDF5',
                            borderColor: settings.darkMode
                              ? 'rgba(52, 211, 153, 0.35)'
                              : 'rgba(5, 150, 105, 0.25)',
                          },
                          pressed && { opacity: 0.8 },
                        ]}>
                        <Ionicons name="add" size={14} color={theme.primary} />
                        <Text style={[styles.gridAddText, { color: theme.primary }]}>
                          {isUrdu ? 'شامل' : 'Add'}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                );
              }}
            />
          )}

          {/* 4. Sticky Footer Summary & Done */}
          <View
            style={[
              styles.footerBar,
              { backgroundColor: theme.card, borderTopColor: softBorder },
            ]}>
            <View style={styles.footerSummary}>
              <Text style={[styles.footerLabel, { color: theme.textMuted }]}>
                {totalUnitsInBill > 0
                  ? `${totalUnitsInBill} ${isUrdu ? 'اشیاء بل میں' : totalUnitsInBill === 1 ? 'item in bill' : 'items in bill'}`
                  : isUrdu
                    ? 'کوئی آئٹم منتخب نہیں'
                    : 'Tap items to add'}
              </Text>
              <Text style={[styles.footerTotal, { color: theme.text }]}>
                {settings.currencySymbol} {billTotal.toLocaleString()}
              </Text>
            </View>

            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={isUrdu ? 'مکمل اور بند کریں' : 'Done and close'}
              style={({ pressed }) => [
                styles.doneBtn,
                { backgroundColor: theme.primary },
                pressed && { opacity: 0.88, transform: [{ scale: 0.98 }] },
              ]}>
              <Ionicons name="checkmark" size={18} color="#FFFFFF" />
              <Text style={styles.doneBtnText}>
                {isUrdu ? 'بند کریں' : 'Done'}
              </Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>

      {/* Confirmation Modal to Remove Preloaded or All Items */}
      <Modal
        visible={showConfirmModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!isRemovingPreloaded) setShowConfirmModal(false);
        }}>
        <View style={styles.confirmModalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => {
              if (!isRemovingPreloaded) setShowConfirmModal(false);
            }}
          />
          <View
            style={[
              styles.confirmModalBox,
              {
                backgroundColor: theme.card,
                borderColor: softBorder,
              },
            ]}>
            <View style={styles.confirmIconCircle}>
              <Ionicons name="trash" size={26} color="#EF4444" />
            </View>

            <Text style={[styles.confirmTitle, { color: theme.text }]}>
              {isUrdu ? 'نمونہ اشیاء ہٹائیں؟' : 'Remove Preloaded Items?'}
            </Text>

            <Text style={[styles.confirmDesc, { color: theme.textMuted }]}>
              {isUrdu
                ? `کیا آپ واقعی تمام ${preloadedCount} نمونہ اشیاء کو سائیڈبار سے ہٹانا چاہتے ہیں؟ آپ کی اپنی شامل کردہ ذاتی اشیاء محفوظ رہیں گی۔`
                : `Remove all ${preloadedCount} preloaded starter items from your sidebar? Your own custom added products will remain untouched.`}
            </Text>

            <View style={styles.confirmActionsCol}>
              {/* Primary: Remove Preloaded Only */}
              <Pressable
                onPress={executeRemovePreloaded}
                disabled={isRemovingPreloaded}
                style={({ pressed }) => [
                  styles.confirmDangerBtn,
                  pressed && { opacity: 0.85 },
                ]}>
                {isRemovingPreloaded ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="trash-outline" size={16} color="#FFFFFF" />
                    <Text style={styles.confirmDangerBtnText}>
                      {isUrdu
                        ? `صرف نمونہ اشیاء ہٹائیں (${preloadedCount})`
                        : `Remove Preloaded Items (${preloadedCount})`}
                    </Text>
                  </>
                )}
              </Pressable>

              {/* Secondary: Clear All Products if custom items exist */}
              {products.length > preloadedCount && (
                <Pressable
                  onPress={executeClearAll}
                  disabled={isRemovingPreloaded}
                  style={({ pressed }) => [
                    styles.confirmSecondaryDangerBtn,
                    pressed && { opacity: 0.8 },
                  ]}>
                  <Text style={styles.confirmSecondaryDangerText}>
                    {isUrdu
                      ? `تمام اشیاء صاف کریں (${products.length})`
                      : `Clear All Products (${products.length})`}
                  </Text>
                </Pressable>
              )}

              {/* Cancel Button */}
              <Pressable
                onPress={() => setShowConfirmModal(false)}
                disabled={isRemovingPreloaded}
                style={({ pressed }) => [
                  styles.confirmCancelBtn,
                  { backgroundColor: settings.darkMode ? '#1E293B' : '#F1F5F9' },
                  pressed && { opacity: 0.8 },
                ]}>
                <Text style={[styles.confirmCancelText, { color: theme.text }]}>
                  {isUrdu ? 'منسوخ' : 'Cancel'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(2, 6, 23, 0.48)',
  },
  drawerPanel: {
    height: '100%',
    borderTopLeftRadius: 24,
    borderBottomLeftRadius: 24,
    borderLeftWidth: 1,
    elevation: 24,
    shadowColor: '#000',
    shadowOffset: { width: -6, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 18,
    overflow: 'hidden',
    position: 'relative',
  },
  successToast: {
    position: 'absolute',
    top: 10,
    left: 14,
    right: 14,
    backgroundColor: '#059669',
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    zIndex: 99,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
  successToastText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  headerTitleCol: {
    flex: 1,
    gap: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  headerSub: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  closeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  closeBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  searchSection: {
    paddingHorizontal: Spacing.md,
    paddingTop: 10,
    paddingBottom: 4,
    gap: 8,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchBarWrap: {
    flex: 1,
  },
  scanBtn: {
    width: 42,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  preloadedNoticeStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  preloadedNoticeLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  preloadedNoticeText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  preloadedNoticeActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
  },
  preloadedNoticeActionText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#EF4444',
  },
  addNewBannerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    gap: 9,
    elevation: 3,
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  addNewBannerIconBox: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addNewBannerTextCol: {
    flex: 1,
    gap: 1,
  },
  addNewBannerTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  addNewBannerSub: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 10,
    fontWeight: '600',
  },
  addNewBannerArrow: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  catPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
    borderWidth: 1,
  },
  catPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: Spacing.md,
    paddingTop: 8,
    paddingBottom: 20,
    gap: 8,
  },
  gridRow: {
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 8,
  },
  gridCard: {
    flex: 1,
    maxWidth: '32%',
    borderRadius: 12,
    borderWidth: 1,
    padding: 6,
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 148,
    position: 'relative',
  },
  gridThumbBox: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
    position: 'relative',
  },
  gridThumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
  },
  gridThumbPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridCartBadge: {
    position: 'absolute',
    top: -2,
    right: 2,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 6,
    elevation: 2,
  },
  gridCartBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },
  gridOutBadge: {
    position: 'absolute',
    bottom: -2,
    left: 2,
    backgroundColor: 'rgba(239, 68, 68, 0.88)',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
  },
  gridOutBadgeText: {
    color: '#FFFFFF',
    fontSize: 8.5,
    fontWeight: '800',
  },
  gridInfoCol: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 2,
    minHeight: 38,
  },
  gridItemName: {
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 14,
    marginBottom: 2,
  },
  gridItemPrice: {
    fontSize: 11.5,
    fontWeight: '900',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  gridAddBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  gridAddText: {
    fontSize: 11,
    fontWeight: '800',
  },
  gridStepper: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  gridStepBtn: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridStepQty: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  emptyBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 40,
    gap: 10,
  },
  emptyIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  addFirstBtn: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
  },
  addFirstBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  resetBtn: {
    marginTop: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  resetBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  footerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingTop: 10,
    paddingBottom: 8,
    borderTopWidth: 1,
    gap: 12,
  },
  footerSummary: {
    flex: 1,
    gap: 1,
  },
  footerLabel: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  footerTotal: {
    fontSize: 18,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  doneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 14,
  },
  doneBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  confirmModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    zIndex: 100,
  },
  confirmModalBox: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 20,
    borderWidth: 1,
    padding: 22,
    alignItems: 'center',
    elevation: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
  },
  confirmIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  confirmTitle: {
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 8,
  },
  confirmDesc: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: 20,
  },
  confirmActionsCol: {
    width: '100%',
    gap: 10,
  },
  confirmDangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#EF4444',
    paddingVertical: 12,
    borderRadius: 12,
  },
  confirmDangerBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  confirmSecondaryDangerBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  confirmSecondaryDangerText: {
    color: '#EF4444',
    fontSize: 12,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  confirmCancelBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 12,
  },
  confirmCancelText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
});
