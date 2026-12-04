import { ProductDetailsDrawer } from '@/components/ProductDetailsDrawer';
import { ProductImage } from '@/components/ProductImage';
import { ShopStoreLoader } from '@/components/ShopStoreLoader';
import { EmptyState } from '@/components/ui/EmptyState';
import { SearchBar } from '@/components/ui/SearchBar';
import { BorderRadius, Colors, Spacing } from '@/constants/theme';
import { useShop } from '@/context/ShopContext';
import { Product, ProductCategory } from '@/types';
import { productIconFor } from '@/utils/productIcon';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

/**
 * Products — Concept B "Restock Queue" (locked by user 2026-12-04 from the
 * generated design image): a pale-yellow Needs Attention card on top whose
 * low/out items sit in a HORIZONTAL scroll rail, each with a one-tap
 * "+10 Add" restock button; below it, a calm 2-column tile grid exactly in
 * the image's template — photo, bold name, largest-type price, and a quiet
 * stock pill (number + word, never colour alone). No hero, no photo banner:
 * leading POS catalogues (Square/Shopify/Loyverse) never lead with one.
 */
export const ProductsScreen: React.FC = () => {
  const {
    products,
    isProductsLoading,
    isLoaded,
    refreshProducts,
    deleteProduct,
    updateProduct,
    setEditingProduct,
    setIsAddProductOpen,
    settings,
    t,
    language,
    lowStockProducts,
  } = useShop();

  const theme = settings.darkMode ? Colors.dark : Colors.light;
  const isDark = settings.darkMode;
  const softBorder = isDark ? 'rgba(255,255,255,0.09)' : '#E9E5D6';
  const cardBg = isDark ? theme.card : '#FFFFFF';
  const isUrdu = language === 'ur';
  const EMERALD = '#059669';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<ProductCategory | 'LowStock' | 'OutOfStock'>('All');
  const [selectedProductDetails, setSelectedProductDetails] = useState<Product | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [isFilterMenuOpen, setIsFilterMenuOpen] = useState(false);
  const [isFilterMenuMounted, setIsFilterMenuMounted] = useState(false);
  const filterMenuAnim = useRef(new Animated.Value(0)).current;

  const openFilterMenu = () => {
    setIsFilterMenuMounted(true);
    setIsFilterMenuOpen(true);
    Animated.spring(filterMenuAnim, {
      toValue: 1,
      useNativeDriver: true,
      friction: 8,
      tension: 65,
    }).start();
  };

  const closeFilterMenu = () => {
    setIsFilterMenuOpen(false);
    Animated.timing(filterMenuAnim, {
      toValue: 0,
      duration: 140,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setIsFilterMenuMounted(false);
    });
  };

  const toggleFilterMenu = () => {
    if (isFilterMenuOpen) closeFilterMenu();
    else openFilterMenu();
  };

  const handleSelectStockFilter = (key: 'All' | 'LowStock' | 'OutOfStock') => {
    setSelectedFilter(key);
    closeFilterMenu();
  };

  const chevronRotate = filterMenuAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });
  const menuScale = filterMenuAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.92, 1],
  });
  const menuTranslateY = filterMenuAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-8, 0],
  });

  useEffect(() => {
    if (products.length === 0 && !isProductsLoading && isLoaded) {
      refreshProducts();
    }
  }, [products.length, isProductsLoading, isLoaded, refreshProducts]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshProducts();
    } finally {
      setIsRefreshing(false);
    }
  };

  const activeProduct = useMemo(() => {
    if (!selectedProductDetails) return null;
    return products.find((p) => p.id === selectedProductDetails.id) || selectedProductDetails;
  }, [products, selectedProductDetails]);

  const thresholdOf = (p: Product) =>
    p.lowStockThreshold ?? settings.lowStockThreshold ?? 5;

  /** Restock queue: out-of-stock first, then low stock, worst first. */
  const attentionProducts = useMemo(() => {
    const out = products.filter((p) => p.stock <= 0);
    const low = lowStockProducts
      .filter((p) => p.stock > 0)
      .sort((a, b) => a.stock - b.stock);
    return [...out, ...low];
  }, [products, lowStockProducts]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchSearch =
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.nameUrdu && p.nameUrdu.includes(searchQuery)) ||
        (p.barcode && p.barcode.includes(searchQuery));

      if (!matchSearch) return false;
      if (selectedFilter === 'All') return true;
      if (selectedFilter === 'LowStock') {
        return p.stock > 0 && p.stock <= thresholdOf(p);
      }
      if (selectedFilter === 'OutOfStock') {
        return p.stock <= 0;
      }
      return p.category === selectedFilter;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, searchQuery, selectedFilter, settings.lowStockThreshold]);

  const outCount = useMemo(() => products.filter((p) => p.stock <= 0).length, [products]);

  const filterOptions: {
    key: 'All' | 'LowStock' | 'OutOfStock';
    label: string;
    menuLabel: string;
    count: number;
    dotColor: string;
  }[] = [
    {
      key: 'All',
      label: isUrdu ? 'سب' : 'All',
      menuLabel: isUrdu ? 'تمام اشیاء' : 'All Items',
      count: products.length,
      dotColor: EMERALD,
    },
    {
      key: 'LowStock',
      label: isUrdu ? 'کم' : 'Low',
      menuLabel: isUrdu ? 'کم اسٹاک' : 'Low Stock',
      count: lowStockProducts.length,
      dotColor: '#F59E0B',
    },
    {
      key: 'OutOfStock',
      label: isUrdu ? 'ختم' : 'Out',
      menuLabel: isUrdu ? 'ختم اسٹاک' : 'Out of Stock',
      count: outCount,
      dotColor: '#EF4444',
    },
  ];

  const activeFilterMeta =
    filterOptions.find((f) => f.key === selectedFilter) || filterOptions[0];

  const quickRestock = (p: Product) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    } catch {}
    updateProduct(p.id, { stock: (p.stock || 0) + 10 });
  };

  const stockWord = (p: Product): { label: string; bg: string; color: string } => {
    if (p.stock <= 0)
      return {
        label: isUrdu ? 'ختم' : 'Khatam',
        bg: isDark ? 'rgba(239,68,68,0.18)' : '#FEE2E2',
        color: isDark ? '#F87171' : '#DC2626',
      };
    if (p.stock <= thresholdOf(p))
      return {
        label: isUrdu ? `${p.stock} باقی` : `${p.stock} left`,
        bg: isDark ? 'rgba(245,158,11,0.18)' : '#FEF3C7',
        color: isDark ? '#FBBF24' : '#B45309',
      };
    return {
      label: isUrdu ? `${p.stock} موجود` : `${p.stock} in Stock`,
      bg: isDark ? 'rgba(255,255,255,0.07)' : '#F1EFE6',
      color: isDark ? '#A7B5AD' : '#5C6B62',
    };
  };

  const headerFilterDropdown = (
    <View style={styles.filterAnchor}>
      <Pressable
        onPress={toggleFilterMenu}
        accessibilityRole="button"
        accessibilityLabel={isUrdu ? 'اسٹاک فلٹر' : 'Filter items by stock'}
        style={({ pressed }) => [
          styles.filterPill,
          { backgroundColor: cardBg, borderColor: softBorder },
          pressed && { opacity: 0.82 },
        ]}>
        <View style={[styles.chipDot, { backgroundColor: activeFilterMeta.dotColor }]} />
        <Text style={[styles.filterPillText, { color: theme.text }]}>
          {activeFilterMeta.label} ({activeFilterMeta.count})
        </Text>
        <Animated.View style={{ transform: [{ rotate: chevronRotate }] }}>
          <Ionicons name="chevron-down" size={12} color={theme.textMuted} />
        </Animated.View>
      </Pressable>

      {isFilterMenuMounted && (
        <Animated.View
          style={[
            styles.animatedFilterMenu,
            {
              backgroundColor: cardBg,
              borderColor: softBorder,
              opacity: filterMenuAnim,
              transform: [{ translateY: menuTranslateY }, { scale: menuScale }],
              right: isUrdu ? undefined : 0,
              left: isUrdu ? 0 : undefined,
            },
          ]}>
          {filterOptions.map((opt, idx) => {
            const active = selectedFilter === opt.key;
            return (
              <React.Fragment key={opt.key}>
                {idx > 0 && <View style={[styles.menuDivider, { backgroundColor: softBorder }]} />}
                <Pressable
                  onPress={() => handleSelectStockFilter(opt.key)}
                  style={({ pressed }) => [
                    styles.menuItem,
                    active && { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F7F6F2' },
                    pressed && { opacity: 0.8 },
                  ]}>
                  <View style={[styles.chipDot, { backgroundColor: opt.dotColor }]} />
                  <View style={styles.menuItemTextWrap}>
                    <Text style={[styles.menuItemTitle, { color: theme.text }]}>{opt.menuLabel}</Text>
                    <Text style={[styles.menuItemSub, { color: theme.textMuted }]}>
                      {opt.count} {isUrdu ? 'آئٹمز' : opt.count === 1 ? 'item' : 'items'}
                    </Text>
                  </View>
                  {active && <Ionicons name="checkmark" size={15} color={EMERALD} />}
                </Pressable>
              </React.Fragment>
            );
          })}
        </Animated.View>
      )}
    </View>
  );

  const showAttention =
    attentionProducts.length > 0 && selectedFilter === 'All' && !searchQuery;
  const attnBg = isDark ? 'rgba(217,119,6,0.13)' : '#FFF6D9';
  const attnBorder = isDark ? 'rgba(217,119,6,0.35)' : '#F2D57E';

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      {isFilterMenuOpen && (
        <Pressable style={styles.menuBackdrop} onPress={closeFilterMenu} />
      )}

      <ScrollView
        style={styles.productsMainScroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        stickyHeaderIndices={[1]}
        contentContainerStyle={styles.productsScrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            colors={[EMERALD]}
            tintColor={EMERALD}
          />
        }>
        {/* Index 0: Title row + Needs Attention horizontal rail */}
        <View style={styles.headWrap}>
          <View style={styles.titleRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.screenTitle, { color: theme.text }]}>
                {isUrdu ? 'سامان و اسٹاک' : 'Items'}
              </Text>
              <Text style={[styles.screenSub, { color: theme.textMuted }]}>
                {products.length} {isUrdu ? 'اشیاء' : products.length === 1 ? 'item' : 'items'}
              </Text>
            </View>
            {headerFilterDropdown}
          </View>

          {showAttention && (
            <View style={[styles.attnCard, { backgroundColor: attnBg, borderColor: attnBorder }]}>
              <View style={styles.attnHead}>
                <Ionicons name="warning" size={16} color="#D97706" />
                <Text style={[styles.attnTitle, { color: isDark ? '#FCD34D' : '#92400E' }]}>
                  {isUrdu ? 'توجہ درکار' : 'Needs Attention'}
                </Text>
                <Text style={[styles.attnCount, { color: isDark ? '#FCD34D' : '#B45309' }]}>
                  {attentionProducts.length}
                </Text>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.attnRail}
                style={{ direction: isUrdu ? 'rtl' : 'ltr' }}>
                {attentionProducts.map((p) => {
                  const w = stockWord(p);
                  return (
                    <View
                      key={p.id}
                      style={[styles.attnItem, { backgroundColor: cardBg, borderColor: softBorder }]}>
                      <View style={[styles.attnThumb, { backgroundColor: isDark ? '#1E293B' : '#F8F7F1' }]}>
                        <ProductImage
                          uri={p.image || p.imageUri}
                          productId={p.id}
                          style={styles.attnThumbImg}
                          resizeMode="cover"
                          fallbackColor={EMERALD}
                          fallbackSize={20}
                          iconName={productIconFor(p.name, p.category)}
                        />
                      </View>
                      <View style={styles.attnMid}>
                        <Text style={[styles.attnName, { color: theme.text }]} numberOfLines={1}>
                          {isUrdu && p.nameUrdu ? p.nameUrdu : p.name}
                        </Text>
                        <Text style={[styles.attnStock, { color: w.color }]}>{w.label}</Text>
                      </View>
                      <Pressable
                        onPress={() => quickRestock(p)}
                        accessibilityRole="button"
                        accessibilityLabel={isUrdu ? 'دس مزید شامل کریں' : 'Add ten more to stock'}
                        style={({ pressed }) => [
                          styles.restockBtn,
                          pressed && { opacity: 0.85, transform: [{ scale: 0.96 }] },
                        ]}>
                        <Text style={styles.restockBtnText}>
                          {isUrdu ? '+10 شامل' : '+10 Add'}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </ScrollView>
            </View>
          )}
        </View>

        {/* Index 1: Sticky search */}
        <View style={[styles.topActionBar, { backgroundColor: theme.background }]}>
          <SearchBar
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={
              isUrdu ? 'نام یا بارکوڈ تلاش کریں...' : 'Search item name or barcode...'
            }
            height={46}
          />
        </View>

        {/* Index 2: Section label + tile grid (image template) + Add tile */}
        <View style={styles.contentWrap}>
          {isProductsLoading || isRefreshing || (!isLoaded && products.length === 0) ? (
            <ShopStoreLoader viewMode="grid" />
          ) : filteredProducts.length === 0 && searchQuery ? (
            <EmptyState
              icon="cube-outline"
              mascotMood="thinking"
              title={isUrdu ? 'کوئی آئٹم نہیں ملا' : 'No items found'}
              subtitle={isUrdu ? 'مختلف نام سے تلاش کریں۔' : 'Try a different search term.'}
              actionLabel={isUrdu ? 'نیا آئٹم شامل کریں' : t('addProductBtn')}
              onAction={() => {
                setEditingProduct(null);
                setIsAddProductOpen(true);
              }}
            />
          ) : filteredProducts.length === 0 ? (
            <EmptyState
              icon="cube-outline"
              mascotMood="present"
              title={isUrdu ? 'کوئی آئٹم نہیں ملا' : 'No items found'}
              subtitle={
                isUrdu
                  ? 'نیا آئٹم شامل کریں یا فلٹر تبدیل کریں۔'
                  : 'Add a new item or change the stock filter.'
              }
              actionLabel={isUrdu ? 'نیا آئٹم شامل کریں' : t('addProductBtn')}
              onAction={() => {
                setEditingProduct(null);
                setIsAddProductOpen(true);
              }}
            />
          ) : (
            <>
              <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>
                {isUrdu
                  ? `اشیاء • ${filteredProducts.length}`
                  : `Products • ${filteredProducts.length} ${filteredProducts.length === 1 ? 'item' : 'items'}`}
              </Text>
              <View style={styles.productsGrid}>
                {filteredProducts.map((product) => {
                  const w = stockWord(product);
                  const price = product.sellingPrice || product.price;
                  return (
                    <View key={product.id} style={styles.cardContainer}>
                      <Pressable
                        onPress={() => setSelectedProductDetails(product)}
                        style={({ pressed }) => [
                          styles.tile,
                          { backgroundColor: cardBg, borderColor: softBorder },
                          pressed && { opacity: 0.92, transform: [{ scale: 0.98 }] },
                        ]}>
                        <View style={[styles.tileImgWrap, { backgroundColor: isDark ? '#1E293B' : '#F8F7F1' }]}>
                          <ProductImage
                            uri={product.image || product.imageUri}
                            productId={product.id}
                            style={styles.tileImg}
                            resizeMode="cover"
                            fallbackColor={EMERALD}
                            fallbackSize={30}
                            iconName={productIconFor(product.name, product.category)}
                          />
                        </View>
                        <Text style={[styles.tileName, { color: theme.text }]} numberOfLines={1}>
                          {isUrdu && product.nameUrdu ? product.nameUrdu : product.name}
                        </Text>
                        <Text
                          style={[styles.tilePrice, { color: theme.text }]}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.8}>
                          {settings.currencySymbol} {price.toLocaleString()}
                        </Text>
                        <View style={[styles.tilePill, { backgroundColor: w.bg }]}>
                          <Ionicons name="cube-outline" size={11} color={w.color} />
                          <Text style={[styles.tilePillText, { color: w.color }]}>{w.label}</Text>
                        </View>
                      </Pressable>
                    </View>
                  );
                })}

                {/* Add tile — the grid's own last cell, as in the leaders' grids */}
                <View style={styles.cardContainer}>
                  <Pressable
                    onPress={() => {
                      setEditingProduct(null);
                      setIsAddProductOpen(true);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={isUrdu ? 'نیا آئٹم شامل کریں' : 'Add new item'}
                    style={({ pressed }) => [
                      styles.addTile,
                      pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
                    ]}>
                    <View style={styles.addCircle}>
                      <Ionicons name="add" size={26} color="#FFFFFF" />
                    </View>
                    <Text style={styles.addTileText}>
                      {isUrdu ? 'نیا آئٹم' : 'Add Item'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            </>
          )}
        </View>
      </ScrollView>

      <ProductDetailsDrawer
        visible={!!selectedProductDetails}
        product={activeProduct}
        onClose={() => setSelectedProductDetails(null)}
        onEdit={(p) => {
          setSelectedProductDetails(null);
          setEditingProduct(p);
          setIsAddProductOpen(true);
        }}
        onDelete={(p) => {
          setSelectedProductDetails(null);
          deleteProduct(p.id);
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  productsMainScroll: { flex: 1 },
  productsScrollContent: { flexGrow: 1, paddingBottom: Spacing.xl },
  headWrap: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 14,
    maxWidth: 720,
    marginHorizontal: 'auto',
    width: '100%',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  screenTitle: { fontSize: 27, fontWeight: '800', letterSpacing: -0.5 },
  screenSub: { fontSize: 12.5, fontWeight: '600', marginTop: 2 },
  filterAnchor: { position: 'relative', zIndex: 50 },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    height: 36,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterPillText: { fontSize: 12.5, fontWeight: '700' },
  chipDot: { width: 7, height: 7, borderRadius: 3.5 },
  menuBackdrop: { ...StyleSheet.absoluteFillObject, zIndex: 30 },
  animatedFilterMenu: {
    position: 'absolute',
    top: 42,
    minWidth: 185,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 6,
    gap: 2,
    zIndex: 100,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 10,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderCurve: 'continuous',
  },
  menuItemTextWrap: { flex: 1, gap: 1 },
  menuItemTitle: { fontSize: 13, fontWeight: '700' },
  menuItemSub: { fontSize: 11, fontWeight: '500' },
  menuDivider: { height: 1, marginHorizontal: 6, marginVertical: 2 },
  attnCard: {
    marginTop: 14,
    borderRadius: 18,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    paddingTop: 12,
    paddingBottom: 12,
  },
  attnHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  attnTitle: { fontSize: 14.5, fontWeight: '800', flex: 1 },
  attnCount: { fontSize: 13, fontWeight: '800' },
  attnRail: { gap: 9, paddingHorizontal: 12 },
  attnItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: 248,
    borderRadius: 14,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 9,
  },
  attnThumb: {
    width: 46,
    height: 46,
    borderRadius: 11,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  attnThumbImg: { width: '100%', height: '100%' },
  attnMid: { flex: 1, minWidth: 0, gap: 2 },
  attnName: { fontSize: 13.5, fontWeight: '700' },
  attnStock: { fontSize: 11.5, fontWeight: '800' },
  restockBtn: {
    backgroundColor: '#059669',
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  restockBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
  topActionBar: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 12,
    paddingBottom: 10,
    maxWidth: 720,
    marginHorizontal: 'auto',
    width: '100%',
  },
  contentWrap: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: 2,
    maxWidth: 720,
    marginHorizontal: 'auto',
    width: '100%',
  },
  sectionLabel: { fontSize: 13, fontWeight: '700', marginBottom: 10, marginTop: 2 },
  productsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingBottom: 110,
  },
  cardContainer: {
    width: Platform.select({ web: 'calc(50% - 5px)' as any, default: '48.5%' }),
  },
  tile: {
    borderRadius: 18,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 11,
    alignItems: 'center',
  },
  tileImgWrap: {
    width: '100%',
    height: 96,
    borderRadius: 12,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 9,
  },
  tileImg: { width: '100%', height: '100%' },
  tileName: { fontSize: 14.5, fontWeight: '700', textAlign: 'center' },
  tilePrice: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    marginTop: 2,
  },
  tilePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    marginTop: 8,
  },
  tilePillText: { fontSize: 11, fontWeight: '700' },
  addTile: {
    borderRadius: 18,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#059669',
    backgroundColor: 'rgba(5,150,105,0.05)',
    minHeight: 196,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  addCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addTileText: { fontSize: 14, fontWeight: '800', color: '#059669' },
});
