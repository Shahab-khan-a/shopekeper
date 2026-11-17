import { CounterSpotlightTour } from '@/components/CounterSpotlightTour';
import { ProductImage } from '@/components/ProductImage';
import { SearchBar } from '@/components/ui/SearchBar';
import { Colors, Spacing } from '@/constants/theme';
import { useShop } from '@/context/ShopContext';
import { CartItem, Product } from '@/types';
import { formatCompactPrice } from '@/utils/formatters';
import { productIconFor } from '@/utils/productIcon';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Image as ExpoImage } from 'expo-image';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  FlatList,
  GestureResponderEvent,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  Vibration,
  View
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface QuickBillPadProps {
  cart: CartItem[];
  cartTotal: number;
  products?: Product[];
  entry: string;
  onChangeEntry: (next: string) => void;
  onAddAmount: (amount: number, label?: { en: string; ur: string }) => void;
  onAddProduct?: (product: Product) => void;
  onUpdateQuantity?: (productId: string, delta: number) => void;
  onRemoveCartItem: (productId: string) => void;
  onInstantCash: (pendingAmount: number, label?: { en: string; ur: string }) => void;
  onStartUdhaar: (pendingAmount: number, label?: { en: string; ur: string }) => void;
  onOpenScanner: () => void;
  onOpenFullCatalog?: () => void;
  onOpenCart?: () => void;
  onClearAll: () => void;
  isProcessing?: boolean;
}

/**
 * Clean Minimalist Retail Selling Counter (Visual-First UX)
 * 
 * 1. FIRST CARD (CURRENT BILL):
 *    - Solid clean light surface (NO background image decoration).
 *    - Large 34px grand total, items count badge, standalone [ 🗑️ Clear ] button.
 * 2. ACTION BAR (SELLING ONLY):
 *    - Full-width search input with 44x44px Barcode Scanner. Zero administrative clutter.
 * 3. 4-ITEM SHELF (ZERO PRELOAD CARD CLUTTER):
 *    - Shows exactly the first 4 staple items on the shelf.
 *    - Right next to the 4th item sits the [ ➕ New Item ] grid card.
 * 4. EMPTY BILL MODAL:
 *    - Custom in-app modal with grocery cart artwork when user presses Cash/Udhaar without selecting items.
 * 5. SIDE SLIDE-OUT MINI RECEIPT BILL (REVERSIBLE BLUE ARROW TAB):
 *    - Opens smoothly from the right side.
 *    - Attached blue edge tab flips from [ ← ] to [ → ] when open; pressing closes the bill.
 *    - Pure mini thermal paper slip (NO edit buttons/steppers).
 * 6. WORLD-CLASS CHECKOUT DOCK (BOTTOM):
 *    - Safe-area aware (Math.max(insets.bottom, 12) + 6).
 *    - Left: 📖 UDHAAR (Executive Royal Indigo #4338CA).
 *    - Right: 💵 CASH PAY (Lush Retail Emerald #059669) with large amount display.
 */
interface FlyingItemParticle {
  id: string;
  prod: Product;
  startX: number;
  startY: number;
  anim: Animated.Value;
}

export const QuickBillPad: React.FC<QuickBillPadProps> = ({
  cart,
  cartTotal,
  products = [],
  entry,
  onChangeEntry,
  onAddAmount,
  onAddProduct,
  onUpdateQuantity,
  onRemoveCartItem,
  onInstantCash,
  onStartUdhaar,
  onOpenScanner,
  onClearAll,
  isProcessing = false,
}) => {
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const bottomBarPadding = Math.max(insets.bottom, 12) + 6;
  const {
    settings,
    language,
    loadStapleProducts,
    pruneToFirstFourProducts,
    setIsAddProductOpen,
    showCounterTour,
    dismissCounterTour,
  } = useShop();
  const theme = settings.darkMode ? Colors.dark : Colors.light;
  const isUrdu = language === 'ur';

  const softBorder = settings.darkMode
    ? 'rgba(255,255,255,0.08)'
    : 'rgba(148, 163, 184, 0.22)';

  // Container coordinate mapping for flight animations & spotlight tour
  const containerRef = useRef<View>(null);
  const containerScreenYRef = useRef(110);
  const topCardRef = useRef<View>(null);
  const firstProductRef = useRef<View>(null);
  const dockRef = useRef<View>(null);
  const udhaarBtnRef = useRef<View>(null);

  const [topCardLayout, setTopCardLayout] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);

  const [itemLayout, setItemLayout] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);

  const [dockLayout, setDockLayout] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);

  const [udhaarLayout, setUdhaarLayout] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);

  const gridColWidth = Math.floor((windowWidth - 24 - 16) / 3);

  const defaultTopCardLayout = useMemo(
    () => ({
      x: 8,
      y: 4,
      width: windowWidth - 16,
      height: 114,
    }),
    [windowWidth]
  );

  const defaultItemLayout = useMemo(() => {
    const x = isUrdu ? windowWidth - 12 - gridColWidth : 12;
    return { x, y: 182, width: gridColWidth, height: 95 };
  }, [gridColWidth, isUrdu, windowWidth]);

  const defaultSidebarTabLayout = useMemo(
    () => ({
      x: windowWidth - 38,
      y: 26,
      width: 38,
      height: 52,
    }),
    [windowWidth]
  );

  const defaultDockLayout = useMemo(
    () => ({
      x: 12,
      y: Math.max(300, windowHeight - bottomBarPadding - 60),
      width: windowWidth - 24,
      height: 60,
    }),
    [bottomBarPadding, windowHeight, windowWidth]
  );

  const defaultUdhaarLayout = useMemo(() => {
    const dockW = windowWidth - 24;
    // Accurate ratio matching QuickBillPad actionDock layout (Cash flex 1.25, Udhaar flex 1)
    const btnW = Math.round((dockW - 10) * 0.444);
    return {
      x: 12,
      y: Math.max(300, windowHeight - bottomBarPadding - 60),
      width: btnW,
      height: 60,
    };
  }, [bottomBarPadding, windowHeight, windowWidth]);

  const activeTopCardLayout = topCardLayout || defaultTopCardLayout;
  const activeItemLayout = itemLayout || defaultItemLayout;
  const activeSidebarTabLayout = defaultSidebarTabLayout;
  const activeDockLayout = dockLayout || defaultDockLayout;
  const activeUdhaarLayout = udhaarLayout || defaultUdhaarLayout;

  const handleContainerLayout = () => {
    containerRef.current?.measureInWindow?.((_x, y) => {
      if (y > 0) {
        containerScreenYRef.current = y;
      }
    });
  };

  const measureTopCard = () => {
    if (topCardRef.current && containerRef.current) {
      topCardRef.current.measureLayout(
        containerRef.current,
        (x, y, width, height) => {
          if (width > 0 && height > 0) {
            setTopCardLayout({ x, y, width, height });
          }
        },
        () => { }
      );
    }
  };

  const measureFirstProduct = () => {
    if (firstProductRef.current && containerRef.current) {
      firstProductRef.current.measureLayout(
        containerRef.current,
        (x, y, width, height) => {
          if (width > 0 && height > 0) {
            setItemLayout({ x, y, width, height });
          }
        },
        () => { }
      );
    }
  };

  const measureDock = () => {
    if (dockRef.current && containerRef.current) {
      dockRef.current.measureLayout(
        containerRef.current,
        (x, y, width, height) => {
          if (width > 0 && height > 0) {
            setDockLayout({ x: x + 12, y: y + 10, width: width - 24, height: 60 });
          }
        },
        () => { }
      );
    }
  };

  const measureUdhaarBtn = () => {
    if (udhaarBtnRef.current && containerRef.current) {
      udhaarBtnRef.current.measureLayout(
        containerRef.current,
        (x, y, width, height) => {
          if (width > 0 && height > 0) {
            setUdhaarLayout({ x, y, width, height: Math.max(height, 60) });
          }
        },
        () => { }
      );
    }
  };

  // Flying item particles state & top card bump animation
  const [flyingItems, setFlyingItems] = useState<FlyingItemParticle[]>([]);
  const heroCardBumpAnim = useRef(new Animated.Value(1)).current;

  // Tactile bounce on top Current Bill card upon item arrival
  const triggerHeroCardBump = () => {
    try {
      if (Platform.OS === 'android') {
        Vibration.vibrate(22);
      }
    } catch (_) { }

    heroCardBumpAnim.setValue(1.04);
    Animated.spring(heroCardBumpAnim, {
      toValue: 1,
      friction: 5,
      tension: 140,
      useNativeDriver: true,
    }).start();
  };

  // Launch fluid flight animation from tapped item location to top card
  const launchFlyAnimation = (prod: Product, startX: number, startY: number) => {
    const flyId = 'fly-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
    const anim = new Animated.Value(0);

    const particle: FlyingItemParticle = {
      id: flyId,
      prod,
      startX,
      startY,
      anim,
    };

    setFlyingItems((prev) => [...prev, particle]);

    // High-craft 380ms ease-out flight curve
    Animated.timing(anim, {
      toValue: 1,
      duration: 380,
      easing: Easing.bezier(0.23, 1, 0.32, 1),
      useNativeDriver: true,
    }).start(() => {
      // Remove particle from overlay
      setFlyingItems((prev) => prev.filter((p) => p.id !== flyId));
      // Settle into top card with satisfying physical bounce
      triggerHeroCardBump();
    });
  };

  // Search state
  const [catalogSearch, setCatalogSearch] = useState('');

  // Side Drawer & Empty Notice state
  const DRAWER_WIDTH = Math.min(Math.round(windowWidth * 0.80), 320);
  const TAB_WIDTH = 38;
  const TOTAL_DRAWER_WRAP_WIDTH = DRAWER_WIDTH + TAB_WIDTH;

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const slideProgress = useRef(new Animated.Value(0)).current;
  const [isEmptyBillModalOpen, setIsEmptyBillModalOpen] = useState(false);

  const openDrawer = () => {
    setIsDrawerOpen(true);
    Animated.spring(slideProgress, {
      toValue: 1,
      useNativeDriver: true,
      tension: 65,
      friction: 11,
    }).start();
  };

  const closeDrawer = () => {
    setIsDrawerOpen(false);
    Animated.timing(slideProgress, {
      toValue: 0,
      duration: 220,
      useNativeDriver: true,
    }).start();
  };

  const toggleDrawer = () => {
    if (isDrawerOpen) {
      closeDrawer();
    } else {
      openDrawer();
    }
  };

  const translateX = slideProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [DRAWER_WIDTH, 0],
  });

  const backdropOpacity = slideProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 0.45],
  });

  const hasItemsInBill = cart.length > 0;
  const totalUnits = cart.reduce(
    (sum, item) => sum + (Number.isInteger(item.quantity) ? item.quantity : 1),
    0
  );

  // Auto-seed first 4 staple items on initial launch if empty, or prune to 4 if surplus exists
  useEffect(() => {
    if (products.length === 0) {
      loadStapleProducts(4);
    } else if (products.length > 4) {
      pruneToFirstFourProducts();
    }
  }, [products.length, loadStapleProducts, pruneToFirstFourProducts]);

  // Synchronize dynamic measurements whenever tour is active or cart updates
  useEffect(() => {
    if (showCounterTour) {
      const timer = setTimeout(() => {
        measureDock();
        measureUdhaarBtn();
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [showCounterTour, totalUnits]);

  // Filtered products list (Search only, strictly keeping first four items)
  const filteredProducts = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    const baseList = products.slice(0, 4);
    if (!q) return baseList;
    return products
      .filter((p) => {
        return (
          p.name.toLowerCase().includes(q) ||
          (p.nameUrdu && p.nameUrdu.toLowerCase().includes(q)) ||
          (p.barcode && p.barcode.toLowerCase().includes(q))
        );
      })
      .slice(0, 4);
  }, [products, catalogSearch]);

  // Grid items: First 4 Products + Always append "Add New Item" card right next to the last item
  const shelfGridItems = useMemo(() => {
    const list: Array<
      | { type: 'product'; product: Product }
      | { type: 'add_button' }
    > = filteredProducts.map((p) => ({
      type: 'product',
      product: p,
    }));
    list.push({ type: 'add_button' });
    return list;
  }, [filteredProducts]);

  const firstProductForTour = useMemo(() => {
    const found = shelfGridItems.find((it) => it.type === 'product');
    return found?.type === 'product' ? found.product : products[0] || null;
  }, [shelfGridItems, products]);

  // Tap product in grid -> 1-tap add to bill with flying copy animation
  const handleTapProduct = (prod: Product, e?: GestureResponderEvent) => {
    // If touch event is provided, compute origin coordinates within QuickBillPad container
    if (e && e.nativeEvent) {
      const pageX = e.nativeEvent.pageX ?? windowWidth / 2;
      const pageY = e.nativeEvent.pageY ?? 320;
      // Start centered on tapped point (token is 52x52, offset by 26)
      const startX = Math.max(12, Math.min(windowWidth - 64, pageX - 26));
      const startY = Math.max(70, pageY - containerScreenYRef.current - 26);
      launchFlyAnimation(prod, startX, startY);
    } else {
      launchFlyAnimation(prod, windowWidth / 2 - 26, 280);
    }

    if (onAddProduct) {
      onAddProduct(prod);
    } else {
      onAddAmount(prod.price, {
        en: prod.name,
        ur: prod.nameUrdu || prod.name,
      });
    }
  };

  // 1-tap decrement or remove product from bill with subtle haptic feedback
  const handleDecrementProduct = (prodId: string, currentQty: number) => {
    try {
      if (Platform.OS === 'android') {
        Vibration.vibrate(28);
      }
    } catch (_) { }

    if (currentQty <= 1) {
      if (onRemoveCartItem) {
        onRemoveCartItem(prodId);
      } else if (onUpdateQuantity) {
        onUpdateQuantity(prodId, -1);
      }
    } else {
      if (onUpdateQuantity) {
        onUpdateQuantity(prodId, -1);
      }
    }
  };

  // Bottom dock checkout triggers
  const handleCheckoutUdhaarPress = () => {
    if (isProcessing) return;
    if (cartTotal <= 0) {
      setIsEmptyBillModalOpen(true);
      return;
    }
    onStartUdhaar(0);
  };

  const handleCheckoutCashPress = () => {
    if (isProcessing) return;
    if (cartTotal <= 0) {
      setIsEmptyBillModalOpen(true);
      return;
    }
    onInstantCash(0);
  };

  const getItemDisplayName = (item: CartItem) => {
    if (isUrdu && item.product.nameUrdu) return item.product.nameUrdu;
    return item.product.name.replace(/\s*\([\u0600-\u06FF\s/]+\)$/, '').trim();
  };

  // Safe bottom padding ensuring buttons sit well above system navigation gestures
  const listBottomPadding = 86 + bottomBarPadding;

  return (
    <View
      ref={containerRef}
      onLayout={handleContainerLayout}
      style={[styles.container, { backgroundColor: theme.background }]}>
      {/* ================= 1. FIRST CARD: CURRENT BILL (WITH VIBRANT BACKGROUND ARTWORK) ================= */}
      <View style={styles.heroCardContainer}>
        <Animated.View
          ref={topCardRef}
          onLayout={measureTopCard}
          style={[
            styles.heroBillCard,
            {
              borderColor: settings.darkMode
                ? 'rgba(52, 211, 153, 0.28)'
                : 'rgba(5, 150, 105, 0.35)',
              transform: [{ scale: heroCardBumpAnim }],
            },
          ]}>
          {/* Background Artwork Image - 100% full-bleed covering entire card */}
          <ExpoImage
            source={require('../../assets/images/current-bill-bg.jpg')}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={150}
          />

          {/* Deep Emerald Glaze for High Contrast & Ultra-Clear Typography */}
          <View
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: settings.darkMode
                  ? 'rgba(2, 20, 24, 0.52)'
                  : 'rgba(2, 44, 34, 0.38)',
              },
            ]}
          />

          {/* Inner Content with padding & clearance for right edge drawer tab */}
          <View style={styles.heroCardInnerContent}>
            {/* Top Status & Clear Row */}
            <View style={styles.heroHeaderSubRow}>
              <View style={styles.heroStatusIndicator}>
                <View
                  style={[
                    styles.heroStatusDot,
                    { backgroundColor: hasItemsInBill ? '#34D399' : '#94A3B8' },
                  ]}
                />
                <Text style={styles.heroStatusLabel}>
                  {isUrdu ? 'موجودہ بل' : 'CURRENT BILL'}
                </Text>
                {hasItemsInBill && (
                  <View style={styles.heroItemMiniBadge}>
                    <Text style={styles.heroItemMiniBadgeText}>
                      {totalUnits} {isUrdu ? 'اشیاء' : totalUnits === 1 ? 'item' : 'items'}
                    </Text>
                  </View>
                )}
              </View>

              {/* Standalone Clear Button (Crisp Frosted Glass, High-Legibility) */}
              <Pressable
                onPress={onClearAll}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                pressRetentionOffset={{ top: 15, bottom: 15, left: 15, right: 15 }}
                android_ripple={{ color: 'rgba(255, 255, 255, 0.25)', borderless: false }}
                accessibilityRole="button"
                accessibilityLabel={isUrdu ? 'بل صاف کریں' : 'Clear bill'}
                style={({ pressed }) => [
                  styles.clearBtn,
                  hasItemsInBill ? styles.clearBtnActive : styles.clearBtnIdle,
                  pressed && { opacity: 0.75, transform: [{ scale: 0.96 }] },
                ]}>
                <Ionicons
                  name="trash-outline"
                  size={14.5}
                  color={hasItemsInBill ? '#FECACA' : '#FFFFFF'}
                />
                <Text
                  style={[
                    styles.clearBtnText,
                    { color: hasItemsInBill ? '#FFFFFF' : 'rgba(255, 255, 255, 0.9)' },
                  ]}>
                  {isUrdu ? 'صاف کریں' : 'Clear'}
                </Text>
              </Pressable>
            </View>

            {/* Main Display Row: Amount Touch Area */}
            <View style={styles.heroMainRow}>
              <Pressable
                onPress={openDrawer}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                style={({ pressed }) => [
                  styles.heroAmountCol,
                  pressed && { opacity: 0.8 },
                ]}>
                <View style={styles.heroPriceRow}>
                  <Text style={styles.heroCurrencySymbol}>
                    {settings.currencySymbol}
                  </Text>
                  <Text style={styles.heroTotalAmount}>
                    {cartTotal.toLocaleString()}
                  </Text>
                </View>
                <Text style={styles.heroItemsCountSub}>
                  {hasItemsInBill
                    ? isUrdu
                      ? `${totalUnits} اشیاء بل میں شامل ہیں · رسید دیکھیں ➔`
                      : `${totalUnits} ${totalUnits === 1 ? 'item' : 'items'} in bill · View receipt ➔`
                    : isUrdu
                      ? 'اشیاء پر ٹیپ کر کے بل بنائیں'
                      : 'Tap products below to bill'}
                </Text>
              </Pressable>
            </View>
          </View>
        </Animated.View>
      </View>

      {/* ================= 2. SELLING TOOLBAR (SEARCH & SCANNER ONLY) ================= */}
      <View style={styles.toolbarSection}>
        <View style={styles.searchRow}>
          <View style={styles.searchFlex}>
            <SearchBar
              value={catalogSearch}
              onChangeText={setCatalogSearch}
              placeholder={
                isUrdu ? 'آئٹم یا بارکوڈ تلاش کریں...' : 'Search items or scan barcode...'
              }
              height={44}
            />
          </View>

          {/* 📷 Barcode Scanner Button */}
          <Pressable
            onPress={onOpenScanner}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            pressRetentionOffset={{ top: 15, bottom: 15, left: 15, right: 15 }}
            android_ripple={{ color: 'rgba(2, 132, 199, 0.25)', borderless: false }}
            accessibilityRole="button"
            accessibilityLabel={isUrdu ? 'بارکوڈ اسکین کریں' : 'Scan barcode'}
            style={({ pressed }) => [
              styles.scanSquareBtn,
              {
                backgroundColor: settings.darkMode
                  ? 'rgba(56, 189, 248, 0.15)'
                  : '#EFF6FF',
                borderColor: settings.darkMode
                  ? 'rgba(56, 189, 248, 0.4)'
                  : 'rgba(2, 132, 199, 0.3)',
              },
              pressed && { opacity: 0.75, transform: [{ scale: 0.96 }] },
            ]}>
            <Ionicons
              name="barcode-outline"
              size={23}
              color={settings.darkMode ? '#38BDF8' : '#0284C7'}
            />
          </Pressable>
        </View>
      </View>

      {/* ================= 3. PRODUCTS SHELF (3-COLUMN SELLING GRID: 4 ITEMS + NEW ITEM) ================= */}
      <FlatList
        key="clean-store-grid"
        data={shelfGridItems}
        keyExtractor={(item) =>
          item.type === 'product' ? item.product.id : '__shelf_add_new_item__'
        }
        numColumns={3}
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={[
          styles.gridContent,
          { paddingBottom: listBottomPadding },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.noSearchBox}>
            <Ionicons name="search-outline" size={32} color={theme.textMuted} />
            <Text style={[styles.noSearchText, { color: theme.textMuted }]}>
              {isUrdu ? 'کوئی آئٹم نہیں ملا' : 'No matching items'}
            </Text>
          </View>
        }
        renderItem={({ item, index }) => {
          if (item.type === 'add_button') {
            return (
              <Pressable
                onPress={() => setIsAddProductOpen(true)}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                android_ripple={{
                  color: 'rgba(2, 132, 199, 0.2)',
                  borderless: false,
                }}
                accessibilityRole="button"
                accessibilityLabel={isUrdu ? 'نیا آئٹم شامل کریں' : 'Add new item'}
                style={({ pressed }) => [
                  styles.addProductGridCard,
                  {
                    backgroundColor: settings.darkMode
                      ? 'rgba(2, 132, 199, 0.12)'
                      : '#F0F9FF',
                    borderColor: settings.darkMode
                      ? 'rgba(56, 189, 248, 0.45)'
                      : 'rgba(2, 132, 199, 0.35)',
                  },
                  pressed && { opacity: 0.8, transform: [{ scale: 0.96 }] },
                ]}>
                <View
                  style={[
                    styles.addProductGridIconBox,
                    {
                      backgroundColor: settings.darkMode
                        ? 'rgba(56, 189, 248, 0.2)'
                        : '#E0F2FE',
                    },
                  ]}>
                  <Ionicons
                    name="add"
                    size={26}
                    color={settings.darkMode ? '#38BDF8' : '#0284C7'}
                  />
                </View>
                <Text
                  style={[
                    styles.addProductGridTitle,
                    { color: settings.darkMode ? '#38BDF8' : '#0284C7' },
                  ]}
                  numberOfLines={1}>
                  {isUrdu ? 'نیا آئٹم' : 'New Item'}
                </Text>
                <Text
                  style={[styles.addProductGridSub, { color: theme.textMuted }]}
                  numberOfLines={1}>
                  {isUrdu ? 'شامل کریں' : '+ Add Item'}
                </Text>
              </Pressable>
            );
          }

          const prod = item.product;
          const inCart = cart.find((c) => c.product.id === prod.id);
          const qty = inCart ? inCart.quantity : 0;
          const isFirstItem = index === 0;

          return (
            <Pressable
              ref={isFirstItem ? firstProductRef : undefined}
              onLayout={isFirstItem ? measureFirstProduct : undefined}
              onPress={(e) => handleTapProduct(prod, e)}
              hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
              android_ripple={{
                color: 'rgba(5, 150, 105, 0.18)',
                borderless: false,
              }}
              style={({ pressed }) => [
                styles.productCard,
                {
                  backgroundColor:
                    qty > 0
                      ? settings.darkMode
                        ? '#064E3B'
                        : '#ECFDF5'
                      : theme.card,
                  borderColor: qty > 0 ? '#059669' : softBorder,
                },
                pressed && { opacity: 0.85, transform: [{ scale: 0.96 }] },
              ]}>
              {/* Top-Right: Quantity Badge if in cart */}
              {qty > 0 && (
                <View style={styles.cardQtyBadge}>
                  <Text style={styles.cardQtyBadgeText}>x{qty}</Text>
                </View>
              )}

              {/* Top-Left: Red Minus / Trash Action Badge (Instant 1-Tap Decrease/Delete) */}
              {qty > 0 && (
                <Pressable
                  onPress={(e) => {
                    e.stopPropagation();
                    handleDecrementProduct(prod.id, qty);
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  pressRetentionOffset={{ top: 12, bottom: 12, left: 12, right: 12 }}
                  android_ripple={{
                    color: 'rgba(255, 255, 255, 0.35)',
                    borderless: true,
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={
                    qty === 1
                      ? isUrdu
                        ? 'بل سے ہٹائیں'
                        : 'Remove from bill'
                      : isUrdu
                        ? 'ایک کم کریں'
                        : 'Decrease quantity'
                  }
                  style={({ pressed }) => [
                    styles.cardMinusBadge,
                    pressed && { opacity: 0.8, transform: [{ scale: 0.9 }] },
                  ]}>
                  <Ionicons
                    name={qty === 1 ? 'trash' : 'remove'}
                    size={qty === 1 ? 12 : 14}
                    color="#FFFFFF"
                  />
                </Pressable>
              )}

              {/* Product Thumbnail Box */}
              <View
                style={[
                  styles.cardThumbBox,
                  {
                    backgroundColor: settings.darkMode
                      ? '#1E293B'
                      : '#F1F5F9',
                  },
                ]}>
                {isFirstItem && !prod.image ? (
                  <ExpoImage
                    source={require('../../assets/images/item-quick-milk.png')}
                    style={styles.cardThumbImage}
                    contentFit="contain"
                  />
                ) : (
                  <ProductImage
                    uri={prod.image}
                    iconName={productIconFor(prod.name, prod.category)}
                    style={styles.cardThumbImage}
                  />
                )}
              </View>

              {/* Product Name */}
              <Text
                style={[
                  styles.cardProductName,
                  {
                    color:
                      qty > 0 && !settings.darkMode
                        ? '#065F46'
                        : theme.text,
                  },
                ]}
                numberOfLines={2}>
                {isUrdu && prod.nameUrdu
                  ? prod.nameUrdu
                  : prod.name.replace(/\s*\([\u0600-\u06FF\s/]+\)$/, '').trim()}
              </Text>

              {/* Product Price */}
              <Text style={[styles.cardProductPrice, { color: theme.primary }]}>
                {settings.currencySymbol}
                {formatCompactPrice(prod.price)}
              </Text>
            </Pressable>
          );
        }}
      />

      {/* ================= 4. CHECKOUT DOCK (BOTTOM) ================= */}
      <View
        ref={dockRef}
        onLayout={measureDock}
        style={[
          styles.actionDock,
          {
            backgroundColor: theme.card,
            borderTopColor: softBorder,
            paddingBottom: bottomBarPadding,
          },
        ]}>
        {/* 📖 1. UDHAAR BUTTON (LEFT) - EXECUTIVE ROYAL INDIGO */}
        <Pressable
          ref={udhaarBtnRef}
          onLayout={measureUdhaarBtn}
          onPress={handleCheckoutUdhaarPress}
          hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
          pressRetentionOffset={{ top: 20, bottom: 20, left: 20, right: 20 }}
          android_ripple={{ color: 'rgba(255, 255, 255, 0.25)', borderless: false }}
          accessibilityRole="button"
          accessibilityLabel={isUrdu ? 'ادھار کھاتہ' : 'Udhaar credit checkout'}
          style={({ pressed }) => [
            styles.paymentCard,
            styles.paymentUdhaarCard,
            pressed && { opacity: 0.9, transform: [{ scale: 0.97 }] },
          ]}>
          {/* Subtle background art */}
          <ExpoImage
            source={require('../../assets/images/khata-card-bg.jpg')}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
          <View
            style={[
              styles.paymentBtnGlaze,
              { backgroundColor: 'rgba(67, 56, 202, 0.68)' },
            ]}
          />
          {/* Crisp High-Contrast Icon Badge */}
          <View style={styles.paymentIconBadge}>
            <MaterialCommunityIcons
              name="book-open-page-variant"
              size={21}
              color="#4338CA"
            />
          </View>
          <View style={styles.paymentTextCol}>
            <Text style={styles.paymentUdhaarTopLabel}>
              {isUrdu ? 'ادھار کھاتہ' : 'UDHAAR'}
            </Text>
            <Text style={styles.paymentUdhaarSubLabel} numberOfLines={1}>
              {isUrdu ? 'کھاتہ درج کریں' : 'Credit Khata'}
            </Text>
          </View>
        </Pressable>

        {/* 💵 2. CASH BUTTON (RIGHT) - RICH RETAIL EMERALD */}
        <Pressable
          onPress={handleCheckoutCashPress}
          hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
          pressRetentionOffset={{ top: 20, bottom: 20, left: 20, right: 20 }}
          android_ripple={{ color: 'rgba(255, 255, 255, 0.25)', borderless: false }}
          accessibilityRole="button"
          accessibilityLabel={isUrdu ? 'نقد وصول' : 'Cash checkout'}
          style={({ pressed }) => [
            styles.paymentCard,
            styles.paymentCashCard,
            hasItemsInBill && styles.paymentCashCardDominant,
            pressed && { opacity: 0.9, transform: [{ scale: 0.97 }] },
          ]}>
          {/* Subtle background art */}
          <ExpoImage
            source={require('../../assets/images/new-bill-card-bg.jpg')}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
          <View
            style={[
              styles.paymentBtnGlaze,
              { backgroundColor: 'rgba(5, 150, 105, 0.65)' },
            ]}
          />
          {/* Crisp High-Contrast Icon Badge */}
          <View style={styles.paymentIconBadge}>
            <MaterialCommunityIcons
              name="cash-multiple"
              size={23}
              color="#059669"
            />
          </View>
          <View style={styles.paymentTextCol}>
            <Text style={styles.paymentCashTopLabel}>
              {isUrdu ? 'نقد وصول' : 'CASH PAY'}
            </Text>
            <Text style={styles.paymentCashAmountLabel} numberOfLines={1}>
              {settings.currencySymbol} {cartTotal.toLocaleString()}
            </Text>
          </View>
          {hasItemsInBill && (
            <Ionicons
              name="arrow-forward"
              size={18}
              color="#A7F3D0"
              style={{ marginLeft: 2, zIndex: 2 }}
            />
          )}
        </Pressable>
      </View>

      {/* ================= 5. EMPTY BILL NOTICE MODAL (APP MODAL WITH NICE IMAGE) ================= */}
      <Modal
        visible={isEmptyBillModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsEmptyBillModalOpen(false)}>
        <Pressable
          style={styles.emptyNoticeBackdrop}
          onPress={() => setIsEmptyBillModalOpen(false)}>
          <Pressable
            style={[
              styles.emptyNoticeCard,
              {
                backgroundColor: theme.card,
                borderColor: softBorder,
              },
            ]}
            onPress={(e) => e.stopPropagation()}>
            {/* Close Cross */}
            <Pressable
              onPress={() => setIsEmptyBillModalOpen(false)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.emptyNoticeCloseBtn}>
              <Ionicons name="close" size={20} color={theme.textMuted} />
            </Pressable>

            {/* Nice Illustrated Image */}
            <View
              style={[
                styles.emptyNoticeImageBox,
                {
                  backgroundColor: settings.darkMode
                    ? 'rgba(16, 185, 129, 0.16)'
                    : '#ECFDF5',
                },
              ]}>
              <Image
                source={require('../../assets/images/items-bump-art.png')}
                style={styles.emptyNoticeArtImage}
                resizeMode="contain"
              />
            </View>

            {/* Clear Title */}
            <Text style={[styles.emptyNoticeTitle, { color: theme.text }]}>
              {isUrdu ? 'بل میں کوئی چیز شامل نہیں' : 'No Items in Bill'}
            </Text>

            {/* Small Descriptive Text */}
            <Text style={[styles.emptyNoticeSub, { color: theme.textMuted }]}>
              {isUrdu
                ? 'ادائیگی یا کھاتہ کے لیے پہلے نیچے دی گئی اشیاء پر ٹیپ کر کے بل میں شامل کریں۔'
                : 'Please tap items on the shelf below to add them to your bill before checking out.'}
            </Text>

            {/* Action Button: Got It / Select Items */}
            <Pressable
              onPress={() => setIsEmptyBillModalOpen(false)}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              android_ripple={{ color: 'rgba(255, 255, 255, 0.25)', borderless: false }}
              style={({ pressed }) => [
                styles.emptyNoticeActionBtn,
                pressed && { opacity: 0.88, transform: [{ scale: 0.98 }] },
              ]}>
              <Ionicons name="cart-outline" size={19} color="#FFFFFF" />
              <Text style={styles.emptyNoticeActionBtnText}>
                {isUrdu ? 'اشیاء منتخب کریں' : 'Select Items Now'}
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* ================= 6. SIDE SLIDE-OUT MINI RECEIPT DRAWER ================= */}
      {/* Dim Backdrop (Tapping closes the drawer) */}
      <Animated.View
        pointerEvents={isDrawerOpen ? 'auto' : 'none'}
        style={[
          styles.drawerBackdrop,
          { opacity: backdropOpacity },
        ]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={closeDrawer}
          accessibilityRole="button"
          accessibilityLabel={isUrdu ? 'بل بند کریں' : 'Close bill'}
        />
      </Animated.View>

      {/* Animated Side Drawer with Attached Reversible Edge Tab */}
      <Animated.View
        pointerEvents="box-none"
        style={[
          styles.sideDrawerWrap,
          {
            width: TOTAL_DRAWER_WRAP_WIDTH,
            transform: [{ translateX }],
            zIndex: showCounterTour && isDrawerOpen ? 10005 : 95,
            elevation: showCounterTour && isDrawerOpen ? 10005 : 12,
          },
        ]}>
        {/* Right/Left Reversible Blue Edge Tab */}
        <Pressable
          onPress={toggleDrawer}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          pressRetentionOffset={{ top: 15, bottom: 15, left: 15, right: 15 }}
          android_ripple={{ color: 'rgba(255, 255, 255, 0.35)', borderless: false }}
          accessibilityRole="button"
          accessibilityLabel={
            isDrawerOpen
              ? isUrdu
                ? 'بل بند کریں'
                : 'Close bill'
              : isUrdu
                ? 'بل کی رسید دیکھیں'
                : 'View bill receipt'
          }
          style={({ pressed }) => [
            styles.edgeViewBillTab,
            pressed && { opacity: 0.85, transform: [{ scale: 0.96 }] },
          ]}>
          <Ionicons
            name={isDrawerOpen ? 'arrow-forward' : 'arrow-back'}
            size={23}
            color="#FFFFFF"
          />
          {hasItemsInBill && !isDrawerOpen && (
            <View style={styles.edgeTabBadge}>
              <Text style={styles.edgeTabBadgeText}>{totalUnits}</Text>
            </View>
          )}
        </Pressable>

        {/* Mini Receipt Paper Card (No Edit Buttons!) */}
        <View
          style={[
            styles.miniReceiptCard,
            {
              backgroundColor: settings.darkMode ? '#0F172A' : '#FFFFFF',
              borderColor: softBorder,
              paddingTop: Math.max(insets.top, 10) + 8,
              paddingBottom: Math.max(insets.bottom, 12) + 12,
            },
          ]}>
          {/* Store Name & Meta Header */}
          <View style={styles.miniReceiptHeader}>
            <Text style={[styles.miniReceiptStoreName, { color: theme.text }]} numberOfLines={1}>
              {isUrdu && settings.shopNameUrdu
                ? settings.shopNameUrdu
                : settings.shopName || (isUrdu ? 'میری دکان' : 'DigiShop Store')}
            </Text>
            {!!settings.address && (
              <Text style={[styles.miniReceiptStoreSub, { color: theme.textMuted }]} numberOfLines={1}>
                {settings.address}
              </Text>
            )}
            <View style={styles.miniReceiptMetaRow}>
              <Text style={[styles.miniReceiptMetaDate, { color: theme.textMuted }]}>
                {new Date().toLocaleDateString('en-GB', {
                  day: '2-digit',
                  month: 'short',
                })} · {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Text>
              <View
                style={[
                  styles.miniReceiptBadge,
                  {
                    backgroundColor: settings.darkMode
                      ? 'rgba(2, 132, 199, 0.2)'
                      : '#E0F2FE',
                  },
                ]}>
                <Text style={styles.miniReceiptBadgeText}>
                  {isUrdu ? 'سیلز رسید' : 'RECEIPT'}
                </Text>
              </View>
            </View>
          </View>

          {/* Dashed Separator */}
          <View style={styles.miniReceiptDashedLine} />

          {/* Table Header: ITEM | QTY | TOTAL */}
          <View style={styles.miniReceiptTableHeader}>
            <Text style={[styles.miniReceiptTableCol, { flex: 2, textAlign: isUrdu ? 'right' : 'left' }]}>
              {isUrdu ? 'آئٹم' : 'ITEM'}
            </Text>
            <Text style={[styles.miniReceiptTableCol, { flex: 1, textAlign: 'center' }]}>
              {isUrdu ? 'تعداد' : 'QTY'}
            </Text>
            <Text style={[styles.miniReceiptTableCol, { flex: 1.3, textAlign: isUrdu ? 'left' : 'right' }]}>
              {isUrdu ? 'رقم' : 'TOTAL'}
            </Text>
          </View>

          {/* Scrollable Line Items (Pure Receipt Style, Zero Edit Buttons) */}
          <ScrollView
            style={styles.miniReceiptScroll}
            contentContainerStyle={styles.miniReceiptScrollContent}
            showsVerticalScrollIndicator={false}>
            {!hasItemsInBill ? (
              <View style={styles.miniReceiptEmptyState}>
                <Ionicons
                  name="receipt-outline"
                  size={36}
                  color="#94A3B8"
                  style={{ marginBottom: 6 }}
                />
                <Text style={[styles.miniReceiptEmptyText, { color: theme.text }]}>
                  {isUrdu ? 'بل میں کوئی چیز شامل نہیں' : 'Bill is empty'}
                </Text>
                <Text style={[styles.miniReceiptEmptySub, { color: theme.textMuted }]}>
                  {isUrdu ? 'کاؤنٹر سے اشیاء منتخب کریں' : 'Tap products on shelf to bill'}
                </Text>
              </View>
            ) : (
              cart.map((item, idx) => (
                <View
                  key={item.product.id}
                  style={[
                    styles.miniReceiptItemRow,
                    idx < cart.length - 1 && styles.miniReceiptItemRowBorder,
                  ]}>
                  {/* Name & Unit Price */}
                  <View style={{ flex: 2, paddingRight: 4 }}>
                    <Text style={[styles.miniReceiptItemName, { color: theme.text }]} numberOfLines={2}>
                      {getItemDisplayName(item)}
                    </Text>
                    <Text style={styles.miniReceiptItemUnit}>
                      @{settings.currencySymbol}{item.unitPrice}
                    </Text>
                  </View>

                  {/* Quantity (Plain Text xN, Zero Edit Buttons) */}
                  <View style={{ flex: 1, alignItems: 'center' }}>
                    <Text style={[styles.miniReceiptItemQty, { color: theme.text }]}>
                      x{item.quantity}
                    </Text>
                  </View>

                  {/* Line Total */}
                  <View style={{ flex: 1.3, alignItems: isUrdu ? 'flex-start' : 'flex-end' }}>
                    <Text style={[styles.miniReceiptItemTotal, { color: theme.text }]}>
                      {settings.currencySymbol}{item.total.toLocaleString()}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </ScrollView>

          {/* Dashed Separator */}
          <View style={styles.miniReceiptDashedLine} />

          {/* Totals Summary */}
          <View style={styles.miniReceiptSummary}>
            <View style={styles.miniReceiptSummaryRow}>
              <Text style={[styles.miniReceiptSummaryLabel, { color: theme.textMuted }]}>
                {isUrdu ? 'کل اشیاء:' : 'Total Items:'}
              </Text>
              <Text style={[styles.miniReceiptSummaryVal, { color: theme.text }]}>
                {totalUnits} {isUrdu ? 'اشیاء' : 'items'}
              </Text>
            </View>

            <View style={styles.miniReceiptSummaryRow}>
              <Text style={[styles.miniReceiptGrandTotalLabel, { color: theme.text }]}>
                {isUrdu ? 'کل رقم:' : 'GRAND TOTAL:'}
              </Text>
              <Text style={[styles.miniReceiptGrandTotalVal, { color: theme.primary }]}>
                {settings.currencySymbol}{cartTotal.toLocaleString()}
              </Text>
            </View>
          </View>

          {/* Dashed Separator */}
          <View style={styles.miniReceiptDashedLine} />

          {/* Mini Receipt Footer */}
          <View style={styles.miniReceiptFooter}>
            <Text style={styles.miniReceiptFooterText}>
              {isUrdu ? 'خریداری کا شکریہ!' : 'Thank you for your visit!'}
            </Text>
            <Ionicons name="barcode-outline" size={26} color="#94A3B8" />
          </View>
        </View>
      </Animated.View>

      {/* ================= 9. FLYING ITEM ANIMATION OVERLAY ================= */}
      {flyingItems.length > 0 && (
        <View pointerEvents="none" style={styles.flightOverlay}>
          {flyingItems.map((item) => {
            // Target coordinates: center of the top Current Bill card
            const targetX = Math.round(windowWidth / 2 - 26);
            const targetY = 52;

            const translateX = item.anim.interpolate({
              inputRange: [0, 1],
              outputRange: [item.startX, targetX],
            });
            const translateY = item.anim.interpolate({
              inputRange: [0, 1],
              outputRange: [item.startY, targetY],
            });
            const scale = item.anim.interpolate({
              inputRange: [0, 0.22, 1],
              outputRange: [0.95, 1.18, 0.32],
            });
            const opacity = item.anim.interpolate({
              inputRange: [0, 0.85, 1],
              outputRange: [1, 0.95, 0],
            });

            return (
              <Animated.View
                key={item.id}
                style={[
                  styles.flyingItemToken,
                  {
                    transform: [{ translateX }, { translateY }, { scale }],
                    opacity,
                  },
                ]}>
                {item.prod.imageUri ? (
                  <ExpoImage
                    source={{ uri: item.prod.imageUri }}
                    style={styles.flyingItemImage}
                    contentFit="cover"
                  />
                ) : (
                  <View style={styles.flyingItemPlaceholder}>
                    <Text style={styles.flyingItemInitial}>
                      {(item.prod.name || 'P').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                )}
                {/* Plus One Badge */}
                <View style={styles.flyingPlusBadge}>
                  <Text style={styles.flyingPlusBadgeText}>+1</Text>
                </View>
              </Animated.View>
            );
          })}
        </View>
      )}

      {/* ================= 10. COUNTER GUIDED SPOTLIGHT TOUR ================= */}
      {showCounterTour && (
        <CounterSpotlightTour
          itemLayout={activeItemLayout}
          topCardLayout={activeTopCardLayout}
          sidebarTabLayout={activeSidebarTabLayout}
          dockLayout={activeDockLayout}
          udhaarLayout={activeUdhaarLayout}
          firstProduct={firstProductForTour}
          cartTotal={cartTotal}
          totalItemsCount={totalUnits}
          currencySymbol={settings.currencySymbol}
          isUrdu={isUrdu}
          darkMode={settings.darkMode}
          onTapItem={(product) => {
            handleTapProduct(product);
          }}
          onOpenDrawer={openDrawer}
          onCloseDrawer={closeDrawer}
          isDrawerOpen={isDrawerOpen}
          drawerWidth={DRAWER_WIDTH}
          onDismiss={dismissCounterTour}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 4,
  },

  /* 1. FIRST CARD: CURRENT BILL (CLEAN SOLID LIGHT, NO DECORATIVE BG IMAGE) */
  heroCardContainer: {
    position: 'relative',
    width: '100%',
    justifyContent: 'center',
  },
  heroBillCard: {
    marginHorizontal: Spacing.sm,
    borderRadius: 18,
    borderWidth: 1.2,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#064E3B', // Rich emerald fallback while image loads
    padding: 0, // Zero padding on outer card so background image covers 100% of width and height!
    elevation: 4,
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
  },
  heroCardInnerContent: {
    paddingLeft: 18,
    paddingRight: 50, // Clearance for right-anchored edge tab
    paddingTop: 14,
    paddingBottom: 15,
  },
  heroCardBgImage: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  heroCardGlaze: {
    ...StyleSheet.absoluteFillObject,
  },
  heroHeaderSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    zIndex: 6,
  },
  heroStatusIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  heroStatusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  heroStatusLabel: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.8,
    color: '#ECFDF5',
  },
  heroItemMiniBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    marginLeft: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  heroItemMiniBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#A7F3D0',
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    flexShrink: 0,
    zIndex: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.22,
    shadowRadius: 3,
    elevation: 2,
  },
  clearBtnActive: {
    backgroundColor: 'rgba(239, 68, 68, 0.28)', // Soft crimson glass when items are in bill
    borderWidth: 1.2,
    borderColor: 'rgba(252, 165, 165, 0.65)', // Bright coral border for crisp definition
  },
  clearBtnIdle: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)', // Clean frosted crystal
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  clearBtnText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  heroMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 2,
  },
  heroAmountCol: {
    flex: 1,
  },
  heroPriceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
  },
  heroCurrencySymbol: {
    fontSize: 18,
    fontWeight: '800',
    color: '#6EE7B7',
  },
  heroTotalAmount: {
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: -0.6,
    color: '#FFFFFF',
  },
  heroItemsCountSub: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
    color: '#A7F3D0',
  },

  /* Blue Edge Tab with Reversible Arrow (media_1794734896890_47b8a1f7.png) */
  edgeViewBillTab: {
    width: 38,
    height: 52,
    marginTop: 26,
    backgroundColor: '#0265FF',
    borderTopLeftRadius: 10,
    borderBottomLeftRadius: 10,
    borderTopRightRadius: 0,
    borderBottomRightRadius: 0,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: '#0265FF',
    shadowOffset: { width: -3, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 5,
    zIndex: 100,
  },
  edgeTabBadge: {
    position: 'absolute',
    top: -5,
    left: -5,
    backgroundColor: '#EF4444',
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    elevation: 3,
  },
  edgeTabBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
  },

  /* 2. SELLING TOOLBAR (SEARCH + SCANNER ONLY) */
  toolbarSection: {
    marginHorizontal: Spacing.sm,
    marginTop: 8,
    marginBottom: 6,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchFlex: {
    flex: 1,
  },
  scanSquareBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* 3. PRODUCTS SHELF (GRID) */
  gridContent: {
    paddingHorizontal: Spacing.sm,
    paddingTop: 2,
  },
  gridRow: {
    justifyContent: 'flex-start',
    gap: 8,
    marginBottom: 8,
  },
  productCard: {
    flex: 1 / 3,
    maxWidth: '32%',
    borderRadius: 12,
    borderWidth: 1,
    padding: 8,
    alignItems: 'center',
    minHeight: 126,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  addProductGridCard: {
    flex: 1 / 3,
    maxWidth: '32%',
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 126,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
  },
  addProductGridIconBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  addProductGridTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 2,
  },
  addProductGridSub: {
    fontSize: 10.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  cardQtyBadge: {
    position: 'absolute',
    top: 5,
    right: 5,
    backgroundColor: '#059669',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    zIndex: 2,
  },
  cardQtyBadgeText: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  cardMinusBadge: {
    position: 'absolute',
    top: 5,
    left: 5,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
    elevation: 4,
    shadowColor: '#DC2626',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.35,
    shadowRadius: 3,
    borderWidth: 1.2,
    borderColor: '#FFFFFF',
  },
  cardThumbBox: {
    width: 56,
    height: 56,
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  cardThumbImage: {
    width: 56,
    height: 56,
  },
  cardProductName: {
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    minHeight: 28,
    lineHeight: 14,
  },
  cardProductPrice: {
    fontSize: 12,
    fontWeight: '900',
    marginTop: 4,
  },

  noSearchBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 8,
  },
  noSearchText: {
    fontSize: 14,
    fontWeight: '600',
  },

  /* 4. CHECKOUT DOCK */
  actionDock: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    elevation: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.14,
    shadowRadius: 6,
  },
  paymentCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    height: 60,
    borderRadius: 16,
    borderWidth: 1.5,
    overflow: 'hidden',
    position: 'relative',
    paddingHorizontal: 10,
    elevation: 5,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  paymentBtnGlaze: {
    ...StyleSheet.absoluteFillObject,
  },
  paymentIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    zIndex: 2,
  },
  paymentUdhaarCard: {
    backgroundColor: '#4338CA', // Executive Royal Indigo
    borderColor: 'rgba(165, 180, 252, 0.45)',
    shadowColor: '#4338CA',
  },
  paymentCashCard: {
    backgroundColor: '#059669', // Lush Retail Emerald Green
    borderColor: 'rgba(52, 211, 153, 0.55)',
    shadowColor: '#059669',
  },
  paymentCashCardDominant: {
    flex: 1.25,
  },
  paymentTextCol: {
    justifyContent: 'center',
    zIndex: 2,
  },
  paymentUdhaarTopLabel: {
    fontSize: 12,
    fontWeight: '900',
    color: '#E0E7FF',
    letterSpacing: 0.6,
  },
  paymentUdhaarSubLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  paymentCashTopLabel: {
    fontSize: 11,
    fontWeight: '900',
    color: '#A7F3D0',
    letterSpacing: 0.6,
  },
  paymentCashAmountLabel: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },

  /* 5. EMPTY BILL NOTICE MODAL (APP MODAL WITH NICE IMAGE) */
  emptyNoticeBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  emptyNoticeCard: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 20,
    alignItems: 'center',
    elevation: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
  },
  emptyNoticeCloseBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    padding: 4,
    zIndex: 2,
  },
  emptyNoticeImageBox: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyNoticeArtImage: {
    width: 64,
    height: 64,
  },
  emptyNoticeTitle: {
    fontSize: 17,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 6,
    letterSpacing: -0.2,
  },
  emptyNoticeSub: {
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: 18,
    paddingHorizontal: 6,
  },
  emptyNoticeActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    width: '100%',
    height: 48,
    backgroundColor: '#059669',
    borderRadius: 14,
    elevation: 3,
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  emptyNoticeActionBtnText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#FFFFFF',
  },

  /* 6. SIDE SLIDE-OUT MINI RECEIPT DRAWER */
  drawerBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000000',
    zIndex: 90,
  },
  sideDrawerWrap: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    zIndex: 95,
    flexDirection: 'row',
  },
  miniReceiptCard: {
    flex: 1,
    borderLeftWidth: 1,
    paddingHorizontal: 14,
    elevation: 16,
    shadowColor: '#000',
    shadowOffset: { width: -4, height: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
  },
  miniReceiptHeader: {
    alignItems: 'center',
    paddingBottom: 6,
  },
  miniReceiptStoreName: {
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: -0.2,
    textAlign: 'center',
  },
  miniReceiptStoreSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
    textAlign: 'center',
  },
  miniReceiptMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: 6,
  },
  miniReceiptMetaDate: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  miniReceiptBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  miniReceiptBadgeText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#0284C7',
    letterSpacing: 0.5,
  },
  miniReceiptDashedLine: {
    borderBottomWidth: 1,
    borderColor: '#CBD5E1',
    borderStyle: 'dashed',
    marginVertical: 8,
  },
  miniReceiptTableHeader: {
    flexDirection: 'row',
    paddingVertical: 4,
  },
  miniReceiptTableCol: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.4,
  },
  miniReceiptScroll: {
    flex: 1,
  },
  miniReceiptScrollContent: {
    paddingVertical: 4,
  },
  miniReceiptEmptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
  },
  miniReceiptEmptyText: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 4,
  },
  miniReceiptEmptySub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  miniReceiptItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
  },
  miniReceiptItemRowBorder: {
    borderBottomWidth: 0.5,
    borderBottomColor: 'rgba(203, 213, 225, 0.4)',
  },
  miniReceiptItemName: {
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 15,
  },
  miniReceiptItemUnit: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 1,
  },
  miniReceiptItemQty: {
    fontSize: 12,
    fontWeight: '800',
  },
  miniReceiptItemTotal: {
    fontSize: 12,
    fontWeight: '800',
  },
  miniReceiptSummary: {
    paddingVertical: 2,
    gap: 4,
  },
  miniReceiptSummaryRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  miniReceiptSummaryLabel: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  miniReceiptSummaryVal: {
    fontSize: 12,
    fontWeight: '800',
  },
  miniReceiptGrandTotalLabel: {
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  miniReceiptGrandTotalVal: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  miniReceiptFooter: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 2,
    gap: 3,
  },
  miniReceiptFooterText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#64748B',
  },

  /* ================= 9. FLYING ITEM PARTICLE ANIMATION ================= */
  flightOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
    elevation: 9999,
  },
  flyingItemToken: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
    elevation: 8,
    overflow: 'visible',
  },
  flyingItemImage: {
    width: 46,
    height: 46,
    borderRadius: 11,
  },
  flyingItemPlaceholder: {
    width: 46,
    height: 46,
    borderRadius: 11,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  flyingItemInitial: {
    fontSize: 20,
    fontWeight: '900',
    color: '#059669',
  },
  flyingPlusBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    backgroundColor: '#059669',
    borderRadius: 10,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    elevation: 4,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  flyingPlusBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
});
