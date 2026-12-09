import { ProductActionSheet } from '@/components/ProductActionSheet';
import { CoachMark } from '@/components/CoachMark';
import { ProductImage } from '@/components/ProductImage';
import { StockAdjustSheet } from '@/components/StockAdjustSheet';
import { ShopStoreLoader } from '@/components/ShopStoreLoader';
import { EmptyState } from '@/components/ui/EmptyState';
import { SearchBar } from '@/components/ui/SearchBar';
import { BorderRadius, Colors, Spacing } from '@/constants/theme';
import { useShop } from '@/context/ShopContext';
import { Product, ProductCategory } from '@/types';
import { productIconFor } from '@/utils/productIcon';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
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
 * low/out items sit in a HORIZONTAL scroll rail, each with an "Add Stock"
 * button; below it, a calm 2-column tile grid exactly in the image's
 * template — photo, bold name, largest-type price, and a quiet stock pill
 * (number + word, never colour alone). No hero, no photo banner: leading
 * POS catalogues (Square/Shopify/Loyverse) never lead with one.
 * Tapping a tile opens the Two Doors sheet (Add Stock / Edit Product /
 * Archive); Add Stock — from the tile sheet or the rail — opens the stock
 * adjust sheet (stepper + live preview + reason chips + explicit Done).
 * Nothing changes stock silently.
 */
export const ProductsScreen: React.FC = () => {
  const {
    products,
    isProductsLoading,
    isLoaded,
    refreshProducts,
    deleteProduct,
    setEditingProduct,
    setIsAddProductOpen,
    settings,
    t,
    language,
    lowStockProducts,
    productsViewMode,
    setProductsViewMode,
    teaching,
    markHintSeen,
  } = useShop();
  const viewMode = productsViewMode;

  const theme = settings.darkMode ? Colors.dark : Colors.light;
  const isDark = settings.darkMode;
  const softBorder = isDark ? 'rgba(255,255,255,0.09)' : '#E9E5D6';
  const cardBg = isDark ? theme.card : '#FFFFFF';
  const isUrdu = language === 'ur';
  const EMERALD = '#059669';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<ProductCategory | 'LowStock' | 'OutOfStock'>('All');
  const [actionProduct, setActionProduct] = useState<Product | null>(null);
  const [stockProduct, setStockProduct] = useState<Product | null>(null);
  const firstAttnRef = useRef<View>(null);

  // One-time Products hint completes when the keeper actually opens the
  // stock sheet from a low item — the tap IS the lesson.
  useEffect(() => {
    if (!teaching.hints.products && stockProduct) markHintSeen('products');
  }, [stockProduct, teaching.hints.products, markHintSeen]);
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
      label: t('prodsFilterAll'),
      menuLabel: t('prodsFilterAllItems'),
      count: products.length,
      dotColor: EMERALD,
    },
    {
      key: 'LowStock',
      label: t('prodsFilterLow'),
      menuLabel: t('prodsFilterLowStock'),
      count: lowStockProducts.length,
      dotColor: '#F59E0B',
    },
    {
      key: 'OutOfStock',
      label: t('prodsFilterOut'),
      menuLabel: t('prodsFilterOutOfStock'),
      count: outCount,
      dotColor: '#EF4444',
    },
  ];

  const activeFilterMeta =
    filterOptions.find((f) => f.key === selectedFilter) || filterOptions[0];

  const handleArchive = (p: Product) => {
    Alert.alert(
      t('prodsArchiveTitle'),
      t('prodsArchiveMsg'),
      [
        { text: t('prodsCancel'), style: 'cancel' },
        {
          text: t('prodsArchiveConfirm'),
          style: 'destructive',
          onPress: () => {
            setActionProduct(null);
            deleteProduct(p.id);
          },
        },
      ],
    );
  };

  const stockWord = (p: Product): { label: string; bg: string; color: string } => {
    if (p.stock <= 0)
      return {
        label: t('prodsStockOut'),
        bg: isDark ? 'rgba(239,68,68,0.18)' : '#FEE2E2',
        color: isDark ? '#F87171' : '#DC2626',
      };
    if (p.stock <= thresholdOf(p))
      return {
        label: `${p.stock}${t('prodsStockLeftSuffix')}`,
        bg: isDark ? 'rgba(245,158,11,0.18)' : '#FEF3C7',
        color: isDark ? '#FBBF24' : '#B45309',
      };
    return {
      label: `${p.stock}${t('prodsStockInSuffix')}`,
      bg: isDark ? 'rgba(255,255,255,0.07)' : '#F1EFE6',
      color: isDark ? '#A7B5AD' : '#5C6B62',
    };
  };

  const headerFilterDropdown = (
    <View style={styles.filterAnchor}>
      <Pressable
        onPress={toggleFilterMenu}
        accessibilityRole="button"
        accessibilityLabel={t('prodsFilterA11y')}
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
                      {opt.count} {opt.count === 1 ? t('prodsItemOne') : t('prodsItemMany')}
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
                {t('prodsTitle')}
              </Text>
              <Text style={[styles.screenSub, { color: theme.textSecondary }]}>
                {products.length} {products.length === 1 ? t('saleItemOne') : t('saleItemsMany')}
              </Text>
            </View>
            {headerFilterDropdown}
          </View>

          {showAttention && (
            <View style={[styles.attnCard, { backgroundColor: attnBg, borderColor: attnBorder }]}>
              <View style={styles.attnHead}>
                <Ionicons name="warning" size={16} color="#D97706" />
                <Text style={[styles.attnTitle, { color: isDark ? '#FCD34D' : '#92400E' }]}>
                  {t('prodsNeedsAttention')}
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
                {attentionProducts.map((p, idx) => {
                  const w = stockWord(p);
                  return (
                    <View
                      key={p.id}
                      ref={idx === 0 ? firstAttnRef : undefined}
                      style={[styles.attnItem, { backgroundColor: cardBg, borderColor: softBorder }]}>
                      <View style={styles.attnTopRow}>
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
                          <Text style={[styles.attnName, { color: theme.text }]} numberOfLines={2}>
                            {isUrdu && p.nameUrdu ? p.nameUrdu : p.name}
                          </Text>
                          <Text style={[styles.attnStock, { color: w.color }]}>{w.label}</Text>
                        </View>
                      </View>
                      <Pressable
                        onPress={() => setStockProduct(p)}
                        accessibilityRole="button"
                        accessibilityLabel={t('prodsAddStockA11y')}
                        style={({ pressed }) => [
                          styles.restockBtn,
                          pressed && { opacity: 0.85, transform: [{ scale: 0.96 }] },
                        ]}>
                        <Text style={styles.restockBtnText}>
                          {t('prodsAddStock')}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </ScrollView>
            </View>
          )}
        </View>

        {/* Index 1: Sticky search + view toggle */}
        <View style={[styles.topActionBar, { backgroundColor: theme.background }]}>
          <View style={styles.searchRow}>
            <View style={{ flex: 1 }}>
              <SearchBar
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={t('prodsSearchPlaceholder')}
                height={46}
              />
            </View>
            <View style={[styles.viewToggle, { backgroundColor: cardBg, borderColor: softBorder }]}>
              <Pressable
                onPress={() => setProductsViewMode('grid')}
                accessibilityRole="button"
                accessibilityLabel={t('prodsGridViewA11y')}
                style={[
                  styles.viewToggleBtn,
                  viewMode === 'grid' && { backgroundColor: isDark ? 'rgba(5,150,105,0.25)' : '#E7F6EF' },
                ]}>
                <Ionicons
                  name="grid"
                  size={16}
                  color={viewMode === 'grid' ? EMERALD : theme.textMuted}
                />
              </Pressable>
              <Pressable
                onPress={() => setProductsViewMode('list')}
                accessibilityRole="button"
                accessibilityLabel={t('prodsListViewA11y')}
                style={[
                  styles.viewToggleBtn,
                  viewMode === 'list' && { backgroundColor: isDark ? 'rgba(5,150,105,0.25)' : '#E7F6EF' },
                ]}>
                <Ionicons
                  name="list"
                  size={17}
                  color={viewMode === 'list' ? EMERALD : theme.textMuted}
                />
              </Pressable>
            </View>
          </View>
        </View>

        {/* Index 2: Section label + tile grid (image template) + Add tile */}
        <View style={styles.contentWrap}>
          {isProductsLoading || isRefreshing || (!isLoaded && products.length === 0) ? (
            <ShopStoreLoader viewMode={viewMode} />
          ) : filteredProducts.length === 0 && searchQuery ? (
            <EmptyState
              icon="cube-outline"
              mascotMood="thinking"
              title={t('prodsNoItemsFound')}
              subtitle={t('prodsSearchEmptySub')}
              actionLabel={t('prodsAddItemBtn')}
              onAction={() => {
                setEditingProduct(null);
                setIsAddProductOpen(true);
              }}
            />
          ) : filteredProducts.length === 0 ? (
            <EmptyState
              icon="cube-outline"
              mascotMood="present"
              title={t('prodsNoItemsFound')}
              subtitle={t('prodsFilterEmptySub')}
              actionLabel={t('prodsAddItemBtn')}
              onAction={() => {
                setEditingProduct(null);
                setIsAddProductOpen(true);
              }}
            />
          ) : (
            <>
              <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>
                {`${t('prodsSectionPre')}${filteredProducts.length}${filteredProducts.length === 1 ? t('prodsSectionItemOne') : t('prodsSectionItemMany')}`}
              </Text>
              {viewMode === 'list' ? (
                <View style={styles.productsList}>
                  {filteredProducts.map((product) => {
                    const w = stockWord(product);
                    const price = product.sellingPrice || product.price;
                    return (
                      <Pressable
                        key={product.id}
                        onPress={() => setActionProduct(product)}
                        style={({ pressed }) => [
                          styles.listRow,
                          { backgroundColor: cardBg, borderColor: softBorder },
                          pressed && { opacity: 0.92, transform: [{ scale: 0.99 }] },
                        ]}>
                        <View
                          style={[
                            styles.listThumbWrap,
                            { backgroundColor: isDark ? '#1E293B' : '#F8F7F1' },
                          ]}>
                          <ProductImage
                            uri={product.image || product.imageUri}
                            productId={product.id}
                            style={styles.listThumb}
                            resizeMode="cover"
                            fallbackColor={EMERALD}
                            fallbackSize={22}
                            iconName={productIconFor(product.name, product.category)}
                          />
                        </View>
                        <View style={styles.listMid}>
                          <Text style={[styles.listName, { color: theme.text }]} numberOfLines={1}>
                            {isUrdu && product.nameUrdu ? product.nameUrdu : product.name}
                          </Text>
                          <Text style={[styles.listSub, { color: theme.textMuted }]} numberOfLines={1}>
                            {product.barcode
                              ? `#${product.barcode}`
                              : `${product.category} · ${product.unit}`}
                          </Text>
                          <View style={[styles.tilePill, styles.listPill, { backgroundColor: w.bg }]}>
                            <Ionicons name="cube-outline" size={11} color={w.color} />
                            <Text style={[styles.listPillText, { color: w.color }]}>{w.label}</Text>
                          </View>
                        </View>
                        <Text style={[styles.listPrice, { color: theme.text }]}>
                          {settings.currencySymbol} {price.toLocaleString()}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
              <View style={styles.productsGrid}>
                {filteredProducts.map((product) => {
                  const w = stockWord(product);
                  const price = product.sellingPrice || product.price;
                  return (
                    <View key={product.id} style={styles.cardContainer}>
                      <Pressable
                        onPress={() => setActionProduct(product)}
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
                        <Text style={[styles.tileName, { color: theme.text }]} numberOfLines={3}>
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
                          <Ionicons name="cube-outline" size={9} color={w.color} />
                          <Text style={[styles.tilePillText, { color: w.color }]}>{w.label}</Text>
                        </View>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
              )}
            </>
          )}
        </View>
      </ScrollView>

      {/* Add Product — always reachable while products are listed; hidden on the
          empty states, which carry their own Add button (never two add paths) */}
      {filteredProducts.length > 0 && (
      <Pressable
        onPress={() => {
          setEditingProduct(null);
          setIsAddProductOpen(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={t('prodsAddNewA11y')}
        style={({ pressed }) => [
          styles.fab,
          { bottom: 104, [isUrdu ? 'left' : 'right']: 18 } as any,
          pressed && { opacity: 0.88, transform: [{ scale: 0.94 }] },
        ]}>
        <Ionicons name="add" size={30} color="#FFFFFF" />
      </Pressable>
      )}

      <ProductActionSheet
        product={actionProduct}
        onClose={() => setActionProduct(null)}
        onAddStock={(p) => {
          setActionProduct(null);
          setStockProduct(p);
        }}
        onEdit={(p) => {
          setActionProduct(null);
          setEditingProduct(p);
          setIsAddProductOpen(true);
        }}
        onArchive={handleArchive}
      />

      <StockAdjustSheet product={stockProduct} onClose={() => setStockProduct(null)} />

      {/* One-time Products hint: what the low-stock rail is for. Only
          exists when a low item exists; completes when the keeper taps
          Add Stock on it (see the effect above). */}
      {!teaching.hints.products && showAttention && attentionProducts.length > 0 && !stockProduct && !actionProduct && (
        <CoachMark
          targetRef={firstAttnRef}
          stepTag={t('teachHintProductsTag')}
          title={t('teachHintProductsT')}
          body={t('teachHintProductsB')}
          kind="action"
          tapLine={t('teachTapGlowing')}
          nextLabel={t('teachNext')}
          skipLabel={t('teachSkip')}
          onSkip={() => markHintSeen('products')}
        />
      )}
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
    flexDirection: 'column',
    alignItems: 'stretch',
    // Two-row card (verification fix): the Add Stock button used to sit
    // beside the name and left it only ~116px, so names still truncated to
    // "Dettol / Antisepti…" at 300px wide. Name row now gets the full card
    // width (~226px for text); the button is full-width below it.
    width: 300,
    borderRadius: 14,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 9,
  },
  attnTopRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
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
  attnName: { fontSize: 14, fontWeight: '700' },
  attnStock: { fontSize: 12, fontWeight: '800' },
  restockBtn: {
    backgroundColor: '#059669',
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginTop: 9,
    alignItems: 'center',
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
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  viewToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 46,
    borderRadius: 13,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 4,
    gap: 2,
  },
  viewToggleBtn: {
    width: 36,
    height: 36,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  productsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: 110,
  },
  cardContainer: {
    width: Platform.select({ web: 'calc(25% - 6px)' as any, default: '23.6%' }),
  },
  tile: {
    borderRadius: 15,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 7,
    alignItems: 'center',
  },
  tileImgWrap: {
    width: '100%',
    height: 58,
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  tileImg: { width: '100%', height: '100%' },
  // 2 lines + stretch (Products cycle): single-line 11.5px names had
  // nowhere to grow at 1.3x font; tiles are content-height so they grow.
  tileName: { fontSize: 12.5, fontWeight: '700', textAlign: 'center', alignSelf: 'stretch' },
  tilePrice: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: -0.2,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    marginTop: 1,
  },
  tilePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
    marginTop: 5,
  },
  tilePillText: { fontSize: 11, fontWeight: '700' },
  productsList: { gap: 8, paddingBottom: 110 },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 10,
    minHeight: 74,
  },
  listThumbWrap: {
    width: 54,
    height: 54,
    borderRadius: 12,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  listThumb: { width: '100%', height: '100%' },
  listMid: { flex: 1, minWidth: 0, gap: 2, alignItems: 'flex-start' },
  listName: { fontSize: 15, fontWeight: '700' },
  listSub: { fontSize: 12.5, fontWeight: '500' },
  listPill: { marginTop: 4, paddingHorizontal: 8, paddingVertical: 3.5 },
  listPillText: { fontSize: 12, fontWeight: '700' },
  listPrice: {
    fontSize: 15.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.2,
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
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 8,
    zIndex: 40,
  },
});
