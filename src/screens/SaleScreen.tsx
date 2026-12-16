import { SaleBarcodeScannerSection } from '@/components/SaleBarcodeScannerSection';
import { HeldCart, HeldCartsModal } from '@/components/HeldCartsModal';
import { LooseWeightModal } from '@/components/LooseWeightModal';
import { QuickItemModal } from '@/components/QuickItemModal';
import { QuickBillPad } from '@/components/QuickBillPad';
import { UdhaarConfirmPayload, UdhaarQuickSheet } from '@/components/UdhaarQuickSheet';
import { ItemsSidebarDrawer } from '@/components/ItemsSidebarDrawer';
import { SubScreenHeader } from '@/components/SubScreenHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { BorderRadius, Colors, Shadows, Spacing } from '@/constants/theme';
import { useShop } from '@/context/ShopContext';
import { CartItem, CustomerKhata, PaymentMethod, Product, ProductCategory } from '@/types';
import { formatCompactPrice } from '@/utils/formatters';
import { openWhatsAppReceipt, openWhatsAppWithMessage, buildBohaniShareText } from '@/utils/whatsapp';
import { BillSavedSheet } from '@/components/BillSavedSheet';
import { DashedTile, FlyClone, ProductTile, type NbFlyData, type TileRect } from '@/components/newbill/ProductTile';
import { BillSheet, CustomSheet, CustomerPickerSheet, QtySheet } from '@/components/newbill/Sheets';
import { NB, categoryTint, fmtMoney, isLoose, nbPalette, realImageUri, stepOf } from '@/components/newbill/palette';
import { CoachMark } from '@/components/CoachMark';
import { trackEvent, trackScreenView } from '@/services/telemetryService';
import { playCashRegisterChime } from '@/utils/soundbox';
import { ShopStoreLoader } from '@/components/ShopStoreLoader';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const NOTE_GREEN = require('../../assets/notes/note-green-500.jpg');
const NOTE_GOLD = require('../../assets/notes/note-gold-5000.jpg');

// Charge notes-transfer (design C · Counter Beech Mein): PKR denominations,
// greedy breakdown of an amount into notes, and a pile diff keyed by
// denomination + occurrence so transfers can be paired note-for-note.
const NOTE_DENOMS = [5000, 1000, 500, 100, 50, 20, 10];
const NOTE_W = 60;
const NOTE_H = 42;
const NOTE_GAP = 5;
const MAX_PILE_NOTES = 4; // total ROW SLOTS (notes + chip) — 5 slots overflowed the section on phones (user report 2026-12-06)
const noteBreakdown = (amount: number): number[] => {
  const out: number[] = [];
  let rest = Math.max(0, Math.floor(amount));
  for (const d of NOTE_DENOMS) {
    while (rest >= d) {
      out.push(d);
      rest -= d;
    }
  }
  return out;
};
const diffDenoms = (oldArr: number[], newArr: number[]) => {
  const key = (d: number, i: number) => d + '#' + i;
  const newKeys = new Set(newArr.map(key));
  const oldKeys = new Set(oldArr.map(key));
  return {
    exits: oldArr.filter((d, i) => !newKeys.has(key(d, i))),
    enters: newArr.filter((d, i) => !oldKeys.has(key(d, i))),
  };
};

const CASH_DENOMINATIONS = [100, 500, 1000, 5000];
const DISCOUNT_SHORTCUTS = [10, 20, 50, 100];

export interface SaleScreenProps {
  isModal?: boolean;
  onClose?: () => void;
}

export const SaleScreen: React.FC<SaleScreenProps> = ({ isModal, onClose }) => {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isWideScreen = width >= 860;

  // W3-3: Responsive grid — 2 col narrow, 3 col medium, 4 col wide
  const catalogWidth = isWideScreen ? width * 0.55 : width;
  const gridCols = catalogWidth >= 700 ? 4 : catalogWidth >= 480 ? 3 : 2;
  const gridGap = 8;
  const gridColWidth = Math.floor(
    (catalogWidth - Spacing.md * 2 - gridGap * (gridCols - 1) - 2) / gridCols
  );

  const {
    products,
    isProductsLoading,
    khata,
    addCustomer,
    sales,
    completeSale,
    refundSale,
    settings,
    t,
    language,
    setActiveReceipt,
    setIsAddProductOpen,
    isAddProductOpen,
    teaching,
    setTeachingStatus,
    setEditingProduct,
    showAlert,
    hideAlert,
    saleViewMode,
    setSaleViewMode,
    activeTab,
    setActiveTab,
    saleScannerPending,
    clearSaleScannerRequest,
    user,
  } = useShop();
  const theme = settings.darkMode ? Colors.dark : Colors.light;
  const nbPal = nbPalette(settings.darkMode);
  const softBorder = settings.darkMode ? 'rgba(255,255,255,0.08)' : 'rgba(148,163,184,0.35)';
  const cardBg = settings.darkMode ? theme.card : '#FFFFFF';

  // Cart state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discount, setDiscount] = useState<string>('');
  const [discountType, setDiscountType] = useState<'fixed' | 'percent'>('fixed');
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [tenderedCash, setTenderedCash] = useState<string>('');
  const [selectedKhataCustomer, setSelectedKhataCustomer] = useState<CustomerKhata | null>(null);
  const [customerSearchQuery, setCustomerSearchQuery] = useState<string>('');
  const [isAddingNewCustomer, setIsAddingNewCustomer] = useState<boolean>(false);
  // Which field of the inline new-customer form currently holds focus —
  // the teaching mission watches this to know when the keeper has
  // FINISHED the form (see the step 6 → 7 gate below).
  const [custFieldFocus, setCustFieldFocus] = useState<'name' | 'phone' | null>(null);
  const customerPhoneRef = useRef<TextInput>(null);

  // Counter amount entry & right-edge Items sidebar state
  const [calcEntry, setCalcEntry] = useState<string>('');
  const [isItemsSidebarOpen, setIsItemsSidebarOpen] = useState<boolean>(false);
  const [counterAreaHeight, setCounterAreaHeight] = useState<number>(0);

  // Search, Filters & View Mode
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory>('All');
  const viewMode = saleViewMode;

  const toggleViewMode = () => {
    setSaleViewMode(saleViewMode === 'grid' ? 'list' : 'grid');
  };

  // Modals & Drawers
  const [isBarcodeScannerActive, setIsBarcodeScannerActive] = useState(false);

  // Open the barcode scanner automatically when launched from Home's quick-action grid
  useEffect(() => {
    if (saleScannerPending) {
      clearSaleScannerRequest();
      setIsBarcodeScannerActive(true);
    }
  }, [saleScannerPending, clearSaleScannerRequest]);
  const [isQuickItemOpen, setIsQuickItemOpen] = useState(false);
  const [isCheckoutDrawerOpen, setIsCheckoutDrawerOpen] = useState(false);
  const [chargeScrollEnabled, setChargeScrollEnabled] = useState(true);
  // Safety: a slider drag can never leave the Charge page scroll locked —
  // every (re)open of the checkout starts with scroll enabled.
  useEffect(() => {
    if (isCheckoutDrawerOpen) setChargeScrollEnabled(true);
  }, [isCheckoutDrawerOpen]);
  // Charge screen (final design): cash part of the split; null = full cash.
  const [payAmt, setPayAmt] = useState<number | null>(null);
  const [payText, setPayText] = useState<string | null>(null);
  const [stripBarWidth, setStripBarWidth] = useState(0);
  // Notes-transfer piles actually on screen (they chase the split one
  // flight at a time) + the single in-flight note + measured row positions.
  const [dispNotes, setDispNotes] = useState<{ cash: number[]; udhaar: number[] }>({ cash: [], udhaar: [] });
  const [flight, setFlight] = useState<{ denom: number; enterDenom: number | null; from: 'cash' | 'udhaar' } | null>(null);
  const flightAnim = useRef(new Animated.Value(0)).current;
  const [cashSectPos, setCashSectPos] = useState<{ x: number; y: number } | null>(null);
  const [cashRowPos, setCashRowPos] = useState<{ x: number; y: number } | null>(null);
  const [udhaarSectPos, setUdhaarSectPos] = useState<{ x: number; y: number } | null>(null);
  const [udhaarRowPos, setUdhaarRowPos] = useState<{ x: number; y: number } | null>(null);
  const [isUdhaarSheetOpen, setIsUdhaarSheetOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const checkoutScrollRef = useRef<ScrollView>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  // Rush-Hour Counter: Active Cart & Held / Parked Carts Storage
  const ACTIVE_CART_STORAGE_KEY = '@shopkeeper_active_cart';
  const HELD_CARTS_STORAGE_KEY = '@shopkeeper_held_carts';
  const isCartLoadedRef = useRef(false);
  const [isCartLoaded, setIsCartLoaded] = useState(false);
  const [heldCarts, setHeldCarts] = useState<HeldCart[]>([]);
  const [isHeldCartsModalOpen, setIsHeldCartsModalOpen] = useState(false);
  // Concept 3 shell (user lock 2026-12-04): 'bill' = Bill Always Visible, 'pad' = legacy QuickBillPad.
  // Hold/Held deliberately NOT surfaced in this shell (user: "remove the hold and held for now").
  const [shellMode, setShellMode] = useState<'bill' | 'pad'>('bill');
  // PAD SHELL HIDDEN (user decision, Counter cycle 2026-12-09): the Bill/Pad
  // toggle is not rendered, so shellMode can never leave 'bill'. ALL pad
  // code (QuickBillPad, pad handlers, spotlight tour) is KEPT intact and
  // this is fully reversible — flip this flag to bring the toggle back.
  // FLAGGED for permanent removal later, pending the user's decision.
  const SHOW_PAD_TOGGLE = false;
  const [saleSearch, setSaleSearch] = useState('');

  // ——— New Bill v24 shell state (mockup: newbill-colour-tiles.html) ———
  const [nbActiveId, setNbActiveId] = useState<string | null>(null);
  const [nbBillSheetOpen, setNbBillSheetOpen] = useState(false);
  const [nbQtyProduct, setNbQtyProduct] = useState<Product | null>(null);
  const [nbCustomOpen, setNbCustomOpen] = useState(false);
  const [nbCustomerOpen, setNbCustomerOpen] = useState(false);
  const [nbUndoSnapshot, setNbUndoSnapshot] = useState<{
    cart: CartItem[];
    discount: string;
    discountType: 'fixed' | 'percent';
    customerName: string;
    customerPhone: string;
    selectedKhataCustomer: CustomerKhata | null;
    paymentMethod: PaymentMethod;
    tenderedCash: string;
    activeId: string | null;
  } | null>(null);
  const [nbCoachText, setNbCoachText] = useState<string | null>(null);
  const [nbGridWidth, setNbGridWidth] = useState(0);
  const [nbSearchFocused, setNbSearchFocused] = useState(false);
  const [nbReducedMotion, setNbReducedMotion] = useState(false);
  const checkoutCompletedRef = useRef(false);
  const wasCheckoutOpenRef = useRef(false);
  const wasScannerActiveRef = useRef(false);
  const wasBillSheetOpenRef = useRef(false);

  useEffect(() => {
    if (isCheckoutDrawerOpen) {
      wasCheckoutOpenRef.current = true;
      checkoutCompletedRef.current = false;
      trackScreenView('checkout_charge');
      trackEvent('checkout_opened', {
        item_count: cart.length,
        has_customer: Boolean(selectedKhataCustomer || customerName.trim()),
      });
    } else if (wasCheckoutOpenRef.current) {
      wasCheckoutOpenRef.current = false;
      if (!checkoutCompletedRef.current && cart.length > 0) {
        const payVal = payAmt ?? grandTotal;
        const bakiVal = Math.max(0, grandTotal - payVal);
        const custMissing =
          bakiVal > 0 && !selectedKhataCustomer && customerName.trim().length === 0;
        trackEvent('checkout_abandoned', {
          item_count: cart.length,
          missing_customer: custMissing,
        });
      }
      if (activeTab === 'sale') trackScreenView('sale');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCheckoutDrawerOpen]);

  useEffect(() => {
    if (isBarcodeScannerActive) {
      wasScannerActiveRef.current = true;
      trackScreenView('barcode_scanner');
    } else if (wasScannerActiveRef.current) {
      wasScannerActiveRef.current = false;
      if (activeTab === 'sale') trackScreenView('sale');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isBarcodeScannerActive]);

  useEffect(() => {
    if (nbBillSheetOpen) {
      wasBillSheetOpenRef.current = true;
      trackScreenView('bill_sheet');
    } else if (wasBillSheetOpenRef.current) {
      wasBillSheetOpenRef.current = false;
      if (activeTab === 'sale' && !isCheckoutDrawerOpen) trackScreenView('sale');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nbBillSheetOpen]);
  const [nbFlies, setNbFlies] = useState<NbFlyData[]>([]);
  const nbRootRef = useRef<View>(null);
  const nbBillIconRef = useRef<View>(null);
  const nbUndoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nbCoachTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nbCoachSeenRef = useRef(true); // assume seen until storage says otherwise
  const nbFlyIdRef = useRef(0);
  const nbPillPulseAnim = useRef(new Animated.Value(0)).current;
  const nbPillSquashAnim = useRef(new Animated.Value(0)).current;
  const nbBadgePopAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        if (alive) setNbReducedMotion(v);
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (v) =>
      setNbReducedMotion(v)
    );
    // Loose-item coach hint is suppressed while onboarding is disabled.
    nbCoachSeenRef.current = true;
    return () => {
      alive = false;
      sub.remove();
      if (nbUndoTimerRef.current) clearTimeout(nbUndoTimerRef.current);
      if (nbCoachTimerRef.current) clearTimeout(nbCoachTimerRef.current);
    };
  }, []);

  // Rush-Hour Counter: Loose Goods Weight Modal
  const [looseModalProduct, setLooseModalProduct] = useState<Product | null>(null);
  const [looseModalInitialQty, setLooseModalInitialQty] = useState<number>(1);
  const [isLooseModalOpen, setIsLooseModalOpen] = useState(false);

  // Pure localized product name helper (strips Urdu parentheticals in English mode)
  const getProductName = (prod: { name: string; nameUrdu?: string }) => {
    if (language === 'ur' && prod.nameUrdu) return prod.nameUrdu;
    return prod.name.replace(/\s*\([\u0600-\u06FF\s/]+\)$/, '').trim();
  };

  // Load active cart on mount (empty by default so Fresh Start never inherits demo items)
  useEffect(() => {
    AsyncStorage.getItem(ACTIVE_CART_STORAGE_KEY)
      .then((saved) => {
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed)) {
              setCart(parsed);
            } else {
              setCart([]);
            }
          } catch {
            setCart([]);
          }
        } else {
          setCart([]);
        }
        isCartLoadedRef.current = true;
        setIsCartLoaded(true);
      })
      .catch((err) => {
        console.error(err);
        setCart([]);
        isCartLoadedRef.current = true;
        setIsCartLoaded(true);
      });
  }, []);

  // Sync active cart changes to AsyncStorage
  useEffect(() => {
    if (!isCartLoadedRef.current) return;
    AsyncStorage.setItem(ACTIVE_CART_STORAGE_KEY, JSON.stringify(cart)).catch(console.error);
  }, [cart]);

  // Load held carts on mount
  useEffect(() => {
    AsyncStorage.getItem(HELD_CARTS_STORAGE_KEY)
      .then((saved) => {
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            setHeldCarts(Array.isArray(parsed) ? parsed : []);
          } catch {
            setHeldCarts([]);
          }
        } else {
          setHeldCarts([]);
        }
      })
      .catch(console.error);
  }, []);

  // When switching to the Sale tab, refresh active cart if empty in memory but present in storage
  useEffect(() => {
    if (activeTab === 'sale') {
      AsyncStorage.getItem(ACTIVE_CART_STORAGE_KEY)
        .then((saved) => {
          if (saved) {
            try {
              const parsed = JSON.parse(saved);
              if (Array.isArray(parsed) && parsed.length > 0 && cart.length === 0) {
                setCart(parsed);
              }
            } catch (e) {}
          }
        })
        .catch(() => {});
      AsyncStorage.getItem(HELD_CARTS_STORAGE_KEY)
        .then((saved) => {
          if (saved) {
            try {
              const parsed = JSON.parse(saved);
              if (Array.isArray(parsed) && parsed.length > 0) {
                setHeldCarts(parsed);
              }
            } catch (e) {}
          }
        })
        .catch(() => {});
    }
  }, [activeTab]);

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

  // W1-3: Success toast — stores last completed sale for explicit receipt view
  const [lastCompletedSale, setLastCompletedSale] = useState<any>(null);
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Frictionless POS Parked Cart Toast with Instant Undo
  const [heldCartToast, setHeldCartToast] = useState<{
    visible: boolean;
    itemsCount: number;
    heldCart: HeldCart;
  } | null>(null);
  const heldToastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // VU-01: Detect if first sale of today (Pehli Bohani)
  const isFirstSaleOfDay = useMemo(() => {
    const today = new Date().toDateString();
    return sales.filter((s) => new Date(s.date).toDateString() === today && !s.refundedAt).length === 0;
  }, [sales]);


  // Filter products by search query and category
  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchSearch =
        !query ||
        p.name.toLowerCase().includes(query) ||
        (p.nameUrdu && p.nameUrdu.toLowerCase().includes(query)) ||
        (p.barcode && p.barcode.toLowerCase().includes(query));
      const matchCat = selectedCategory === 'All' || p.category === selectedCategory;
      return matchSearch && matchCat;
    });
  }, [products, searchQuery, selectedCategory]);

  // AI-02: Associative Basket Companion Intelligence ("Bhai ke sath aur kya?")
  const COMPANION_RULES = useMemo(() => [
    {
      triggers: ['bread', 'ڈبل روٹی', 'روٹی', 'bun', 'بَن', 'rusk', 'رسک'],
      companionKeywords: ['egg', 'انڈے', 'milk', 'دودھ', 'butter', 'مکھن', 'jam', 'جام'],
    },
    {
      triggers: ['tea', 'chai', 'چائے', 'tapal', 'lipton', 'vital', 'tarang'],
      companionKeywords: ['milk', 'دودھ', 'sugar', 'چینی', 'cheeni', 'rusk', 'رسک', 'biscuit', 'بسکٹ'],
    },
    {
      triggers: ['atta', 'آٹا', 'rice', 'چاول', 'chawal', 'flour'],
      companionKeywords: ['oil', 'تیل', 'ghee', 'گھی', 'dalda', 'sufi', 'daal', 'دال', 'dal', 'salt', 'نمک'],
    },
    {
      triggers: ['chips', 'چپس', 'lays', 'kurkure', 'nimko', 'نمکو', 'biscuit', 'بسکٹ'],
      companionKeywords: ['coke', 'pepsi', 'drink', 'مشروب', 'juice', 'جوس', 'dew', '7up', 'sting'],
    },
    {
      triggers: ['soap', 'صابن', 'surf', 'detergent', 'سرف', 'ariel', 'bonus'],
      companionKeywords: ['bleach', 'بلیچ', 'harpic', 'ہارپک', 'dishwash', 'برتن'],
    },
  ], []);

  const companionSuggestions = useMemo(() => {
    if (cart.length === 0) return [];
    const cartProductNames = cart.map((c) => `${c.product.name} ${c.product.nameUrdu || ''}`.toLowerCase());

    const neededKeywords = new Set<string>();
    COMPANION_RULES.forEach((rule) => {
      const hasTrigger = rule.triggers.some((tr) => cartProductNames.some((cName) => cName.includes(tr)));
      if (hasTrigger) {
        rule.companionKeywords.forEach((kw) => neededKeywords.add(kw));
      }
    });

    if (neededKeywords.size === 0) return [];

    const cartIds = new Set(cart.map((c) => c.product.id));
    const suggestions: Product[] = [];

    for (const p of products) {
      if (cartIds.has(p.id) || p.stock === 0) continue;
      const pText = `${p.name} ${p.nameUrdu || ''}`.toLowerCase();
      const matches = Array.from(neededKeywords).some((kw) => pText.includes(kw));
      if (matches) {
        suggestions.push(p);
        if (suggestions.length >= 4) break;
      }
    }

    return suggestions;
  }, [cart, products, COMPANION_RULES]);

  // AI-03: Khata Customer Routine Basket Memory ("Chacha Ji ka Maamool")
  const customerUsualBasket = useMemo(() => {
    if (!selectedKhataCustomer) return null;
    const cSales = sales.filter(
      (s) =>
        (s.customerId && s.customerId === selectedKhataCustomer.id) ||
        (selectedKhataCustomer.phone && s.customerPhone === selectedKhataCustomer.phone) ||
        (s.customerName && s.customerName.toLowerCase() === selectedKhataCustomer.name.toLowerCase())
    );
    if (cSales.length === 0) return null;

    const itemMap = new Map<string, { product: Product; count: number; avgQty: number }>();
    cSales.forEach((s) => {
      s.items.forEach((it) => {
        const currentProd = products.find((p) => p.id === it.product.id) || it.product;
        const existing = itemMap.get(it.product.id);
        if (existing) {
          existing.count += 1;
          existing.avgQty = Math.max(1, Math.round((existing.avgQty + it.quantity) / 2));
        } else {
          itemMap.set(it.product.id, { product: currentProd, count: 1, avgQty: it.quantity });
        }
      });
    });

    const sorted = Array.from(itemMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);

    return sorted.length > 0 ? sorted : null;
  }, [selectedKhataCustomer, sales, products]);

  const handleAddUsualBasket = () => {
    if (!customerUsualBasket || customerUsualBasket.length === 0) return;
    const newCart = [...cart];
    customerUsualBasket.forEach((entry) => {
      const idx = newCart.findIndex((c) => c.product.id === entry.product.id);
      if (idx >= 0) {
        newCart[idx] = {
          ...newCart[idx],
          quantity: newCart[idx].quantity + entry.avgQty,
          total: (newCart[idx].quantity + entry.avgQty) * newCart[idx].unitPrice,
        };
      } else {
        newCart.push({
          product: entry.product,
          quantity: entry.avgQty,
          unitPrice: entry.product.price,
          total: entry.product.price * entry.avgQty,
        });
      }
    });
    setCart(newCart);
  };

  // Cart totals
  const subtotal = useMemo(() => cart.reduce((sum, item) => sum + item.total, 0), [cart]);
  const totalItemsCount = useMemo(
    () =>
      cart.reduce(
        (sum, item) =>
          sum +
          // Loose (by-weight) lines always count as ONE item (v24 mockup);
          // the old integer check counted a 2kg line as 2 items.
          (item.product.unit === 'kg'
            ? 1
            : Number.isInteger(item.quantity)
              ? item.quantity
              : 1),
        0
      ),
    [cart]
  );
  const parsedDiscount = parseFloat(discount) || 0;
  const discountAmount =
    discountType === 'percent'
      ? Math.round((subtotal * parsedDiscount) / 100)
      : parsedDiscount;
  const grandTotal = Math.max(0, subtotal - discountAmount);

  // ——— First-bill teaching mission (CoachMark; design locked in the
  // onboarding simulation) ———
  // Steps: 1 add-first-item (empty shop) · 2 tap an item · 3 look at the
  // bill · 4 tap Charge · 5 drag the slider · 6 pick the customer ·
  // 7 tap Confirm. Every step advances by the user DOING the real action;
  // the mission state is derived from the real cart / drawer / payment
  // state below, never from tour-only buttons.
  const billCardRef = useRef<any>(null);
  const firstTileRef = useRef<any>(null);
  const chargeBtnRef = useRef<any>(null);
  const emptyAddRef = useRef<any>(null);
  const sliderRef = useRef<View>(null);
  const udhaarSectRef = useRef<View>(null);
  const confirmBtnRef = useRef<any>(null);

  const missionEligible =
    teaching.bill === 'pending' &&
    shellMode === 'bill' &&
    !isBarcodeScannerActive &&
    !isModal &&
    !isProductsLoading &&
    isCartLoaded;
  const [missionStep, setMissionStep] = useState(0);
  const missionStepRef = useRef(0);
  const setMission = (s: number) => {
    missionStepRef.current = s;
    setMissionStep(s);
  };
  const skipMission = () => {
    setTeachingStatus('bill', 'skipped');
    setMission(0);
  };
  const missionVisible =
    missionEligible &&
    missionStep !== 0 &&
    !isQuickItemOpen &&
    !isLooseModalOpen &&
    !isUdhaarSheetOpen &&
    !isHeldCartsModalOpen &&
    !isAddProductOpen &&
    !nbBillSheetOpen &&
    !nbQtyProduct &&
    !nbCustomOpen &&
    !nbCustomerOpen;

  // Start (or restart after a tab switch unmounted this screen) from
  // wherever the real state says the user is.
  useEffect(() => {
    if (!missionEligible) {
      if (missionStepRef.current !== 0) setMission(0);
      return;
    }
    if (missionStepRef.current === 0) {
      setMission(products.length === 0 ? 1 : cart.length === 0 ? 2 : 3);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missionEligible]);

  // 1 → 2: the first product now exists (the new-item tour just saved it).
  useEffect(() => {
    if (missionStep === 1 && products.length > 0) setMission(2);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missionStep, products.length]);

  // 2 → 3: an item landed in the bill.
  useEffect(() => {
    if (missionStep === 2 && cart.length > 0) setMission(3);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missionStep, cart.length]);

  // Backwards: if the bill is emptied mid-mission (the bill card's own
  // remove buttons sit inside the step-3 spotlight), walk back to the
  // item step — otherwise the mission would point at a Charge button
  // that an empty bill hides, and the lesson would silently vanish.
  useEffect(() => {
    if ((missionStep === 3 || missionStep === 4) && cart.length === 0) {
      setMission(products.length > 0 ? 2 : 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missionStep, cart.length, products.length]);

  // 4 → 5: Charge opened (on wide screens the panel is always visible).
  useEffect(() => {
    if (missionStep === 4 && (isCheckoutDrawerOpen || isWideScreen)) setMission(5);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missionStep, isCheckoutDrawerOpen, isWideScreen]);

  // 5 → 6/7: the user set the received amount (slider drag, typing or a
  // preset all flow into payAmt). The decision waits until the amount
  // SETTLES — the slider's first touch lands on the full amount, and only
  // the resting position says whether any udhaar was created. It also
  // waits until the keeper's hand is OFF the controls (amountBusy):
  // advancing on a mid-typing pause would dim the amount box under
  // them, the same trap as the customer form.
  const payBaselineRef = useRef<number | null>(null);
  const [amountBusy, setAmountBusy] = useState(false);
  useEffect(() => {
    if (missionStep === 5) payBaselineRef.current = payAmt;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missionStep]);
  useEffect(() => {
    if (missionStep !== 5) return;
    if (amountBusy) return;
    if (payAmt === payBaselineRef.current) return;
    const id = setTimeout(() => {
      setMission(payAmt !== null && payAmt < grandTotal ? 6 : 7);
    }, 650);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missionStep, payAmt, grandTotal, amountBusy]);

  // The split can change at any time (the slider stays live on steps 6-7):
  // udhaar appearing after the Confirm step sends the mission BACK to the
  // customer step — Confirm is disabled until a customer exists, so
  // pointing at it would trap the user. Udhaar disappearing skips ahead.
  useEffect(() => {
    if (missionStep === 6 && (payAmt === null || payAmt >= grandTotal)) {
      setMission(7);
    } else if (
      missionStep === 7 &&
      payAmt !== null &&
      payAmt < grandTotal &&
      !selectedKhataCustomer &&
      customerName.trim().length === 0
    ) {
      setMission(6);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missionStep, payAmt, grandTotal, selectedKhataCustomer, customerName]);

  // Reset the form-focus tracker whenever the new-customer form closes,
  // so a stale value can never block a later form session.
  useEffect(() => {
    if (!isAddingNewCustomer) setCustFieldFocus(null);
  }, [isAddingNewCustomer]);

  // 6 → 7: a customer is chosen. Picking an existing customer completes
  // the step at once. CREATING one must not: the form writes the name
  // into customerName on the first keystroke, and an earlier version of
  // this effect advanced right there — spotlight gone to Confirm while
  // the keeper still had the WhatsApp number to type, and the phone
  // field dimmed out under them. While the form is open, the step
  // completes only when the keeper FINISHES the form: name filled and
  // focus has left both fields (keyboard Done / dismissed), given a
  // short settle so switching name → phone does not fire it.
  useEffect(() => {
    if (missionStep !== 6) return;
    if (selectedKhataCustomer) {
      setMission(7);
      return;
    }
    if (isAddingNewCustomer) {
      if (customerName.trim().length === 0 || custFieldFocus !== null) return;
      const id = setTimeout(() => setMission(7), 500);
      return () => clearTimeout(id);
    }
    if (customerName.trim().length > 0) setMission(7);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missionStep, selectedKhataCustomer, customerName, isAddingNewCustomer, custFieldFocus]);

  // Keep the spotlighted Charge section on screen.
  useEffect(() => {
    if (missionStep === 6 && udhaarSectPos) {
      checkoutScrollRef.current?.scrollTo({
        y: Math.max(0, udhaarSectPos.y - 40),
        animated: true,
      });
    }
    if (missionStep === 7) {
      const id = setTimeout(
        () => checkoutScrollRef.current?.scrollToEnd({ animated: true }),
        250
      );
      return () => clearTimeout(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missionStep, udhaarSectPos]);

  // Paid sales record exact bill amount (change is handled at the counter, not in-app)
  const parsedTendered = parseFloat(tenderedCash) || 0;

  // Cart actions
  const addToCart = (product: Product, delta: number = 1) => {
    const doAdd = () => {
      const existingIndex = cart.findIndex((item) => item.product.id === product.id);

      if (existingIndex >= 0) {
        const existingItem = cart[existingIndex];
        const newQty = existingItem.quantity + delta;

        if (product.stock > 0 && newQty > product.stock) {
          showAlert({
            type: 'warning',
            title: t('warningAlert'),
            message: `${t('stockExceededWarn')} (${t('saleAvailableWord')}: ${product.stock} ${product.unit})`,
          });
          return;
        }

        if (newQty <= 0) {
          removeFromCart(product.id);
          return;
        }

        const updated = [...cart];
        updated[existingIndex] = {
          ...existingItem,
          quantity: newQty,
          total: newQty * existingItem.unitPrice,
        };
        setCart(updated);
      } else {
        if (product.stock > 0 && delta > product.stock) {
          showAlert({
            type: 'warning',
            title: t('warningAlert'),
            message: `${t('stockExceededWarn')} (${t('saleAvailableWord')}: ${product.stock} ${product.unit})`,
          });
          return;
        }
        // BUG FIX (v24): a new line must honour delta — the old code
        // hardcoded quantity 1, so a loose item's first +500g tap
        // silently became a full 1kg.
        setCart([
          ...cart,
          {
            product,
            quantity: delta,
            unitPrice: product.price,
            total: product.price * delta,
          },
        ]);
      }

      // Micro-Friction Eraser (MF-01): Clear search query so counter person is immediately ready for next item
      if (searchQuery.trim().length > 0) {
        setSearchQuery('');
      }
    };

    if (product.stock <= 0) {
      showAlert({
        type: 'warning',
        title: t('warningAlert'),
        message: t('saleStockZeroMsg'),
        buttons: [
          { text: t('cancel'), style: 'cancel' },
          {
            text: t('saleAddAnyway'),
            style: 'default',
            onPress: () => {
              hideAlert();
              doAdd();
            },
          },
        ],
      });
      return;
    }

    doAdd();
  };

  // Micro-Friction Eraser (MF-02): Instant Barcode Scanner & Enter Key Auto-Add
  const handleSearchSubmit = () => {
    const q = saleSearch.trim().toLowerCase();
    if (!q) return;

    const addAndClear = (p: Product) => {
      addToCart(p, stepOf(p));
      setNbActiveId(p.id);
      setSaleSearch('');
    };

    // 1. Check exact barcode match first
    const exactBarcodeMatch = products.find(
      (p) => p.barcode && p.barcode.toLowerCase() === q
    );
    if (exactBarcodeMatch) {
      addAndClear(exactBarcodeMatch);
      return;
    }

    // 2. Check exact name match
    const exactNameMatch = products.find(
      (p) => p.name.toLowerCase() === q || (p.nameUrdu && p.nameUrdu.toLowerCase() === q)
    );
    if (exactNameMatch) {
      addAndClear(exactNameMatch);
      return;
    }

    // 3. If the search shows exactly 1 item, auto-add it!
    const matches = products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.nameUrdu ?? '').toLowerCase().includes(q) ||
        (p.barcode ?? '').toLowerCase().includes(q)
    );
    if (matches.length === 1) {
      addAndClear(matches[0]);
    }
  };

  const updateQuantity = (productId: string, delta: number) => {
    const updated = cart
      .map((item) => {
        if (item.product.id === productId) {
          const newQty = item.quantity + delta;

          if (delta > 0 && newQty > item.product.stock) {
            showAlert({
              type: 'warning',
              title: t('warningAlert'),
              message: `${t('stockExceededWarn')} (${t('saleStockWord')}: ${item.product.stock})`,
            });
            return item;
          }

          if (newQty <= 0) return null;

          return {
            ...item,
            quantity: newQty,
            total: newQty * item.unitPrice,
          };
        }
        return item;
      })
      .filter(Boolean) as CartItem[];

    setCart(updated);
  };

  const removeFromCart = (productId: string) => {
    setCart(cart.filter((item) => item.product.id !== productId));
  };

  const clearCart = () => {
    setCart([]);
    setCalcEntry('');
    setDiscount('');
    setCustomerName('');
    setCustomerPhone('');
    setTenderedCash('');
    setPaymentMethod('cash');
    setSelectedKhataCustomer(null);
    setCustomerSearchQuery('');
    setIsAddingNewCustomer(false);
    setIsCheckoutDrawerOpen(false);
    setIsUdhaarSheetOpen(false);
    setNbActiveId(null);
    setNbBillSheetOpen(false);
    AsyncStorage.setItem(ACTIVE_CART_STORAGE_KEY, JSON.stringify([])).catch(console.error);
  };

  // Rush-Hour Counter: Loose Goods Weight Converter
  const openLooseWeightModal = (product: Product, currentQty: number = 1) => {
    setLooseModalProduct(product);
    setLooseModalInitialQty(currentQty);
    setIsLooseModalOpen(true);
  };

  const handleApplyLooseWeight = (quantity: number, customTotal?: number) => {
    if (!looseModalProduct) return;
    const p = looseModalProduct;
    const existingIndex = cart.findIndex((item) => item.product.id === p.id);
    const computedTotal = customTotal ?? Math.round(quantity * p.price);

    if (existingIndex >= 0) {
      const updated = [...cart];
      updated[existingIndex] = {
        ...updated[existingIndex],
        quantity,
        total: computedTotal,
      };
      setCart(updated);
    } else {
      setCart([
        ...cart,
        {
          product: p,
          quantity,
          unitPrice: p.price,
          total: computedTotal,
        },
      ]);
    }
  };

  // Rush-Hour Counter: Frictionless 1-Tap Hold & Resume Cart
  const handleHoldCart = () => {
    if (cart.length === 0) {
      showAlert({
        type: 'info',
        title: t('saleCartEmptyTitle'),
        message: t('saleHoldNeedsItems'),
      });
      return;
    }

    const newHeldCart: HeldCart = {
      id: 'held_' + Date.now(),
      heldAt: Date.now(),
      items: [...cart],
      customerName: customerName.trim() || undefined,
      customerPhone: customerPhone.trim() || undefined,
      discount,
      discountType,
      total: grandTotal,
      totalItemsCount,
    };

    const nextHeld = [newHeldCart, ...heldCarts];
    setHeldCarts(nextHeld);
    AsyncStorage.setItem(HELD_CARTS_STORAGE_KEY, JSON.stringify(nextHeld)).catch(console.error);

    clearCart();
    setIsCheckoutDrawerOpen(false);

    // Show Non-Blocking Floating Toast with instant Undo (Zero blocking modal friction)
    if (heldToastTimer.current) clearTimeout(heldToastTimer.current);
    setHeldCartToast({
      visible: true,
      itemsCount: newHeldCart.totalItemsCount,
      heldCart: newHeldCart,
    });

    heldToastTimer.current = setTimeout(() => {
      setHeldCartToast(null);
    }, 3800);
  };

  const handleUndoHoldCart = (heldCart: HeldCart) => {
    if (heldToastTimer.current) clearTimeout(heldToastTimer.current);
    setHeldCartToast(null);

    // Remove from held carts
    const updatedHeld = heldCarts.filter((c) => c.id !== heldCart.id);
    setHeldCarts(updatedHeld);
    AsyncStorage.setItem(HELD_CARTS_STORAGE_KEY, JSON.stringify(updatedHeld)).catch(console.error);

    // Restore to active cart
    setCart(heldCart.items);
    setCustomerName(heldCart.customerName || '');
    setCustomerPhone(heldCart.customerPhone || '');
    setDiscount(heldCart.discount || '');
    setDiscountType(heldCart.discountType || 'fixed');
  };

  const handleResumeCart = (heldCart: HeldCart) => {
    if (cart.length > 0) {
      showAlert({
        type: 'warning',
        title: t('saleActiveCartTitle'),
        message: t('saleHoldAndResumeMsg'),
        buttons: [
          {
            text: t('saleHoldCurrentResume'),
            style: 'default',
            onPress: () => {
              const currentHeld: HeldCart = {
                id: 'held_' + Date.now(),
                heldAt: Date.now(),
                items: [...cart],
                customerName: customerName.trim() || undefined,
                customerPhone: customerPhone.trim() || undefined,
                discount,
                discountType,
                total: grandTotal,
                totalItemsCount,
              };
              const updatedHeld = [currentHeld, ...heldCarts.filter((c) => c.id !== heldCart.id)];
              setHeldCarts(updatedHeld);
              AsyncStorage.setItem(HELD_CARTS_STORAGE_KEY, JSON.stringify(updatedHeld)).catch(console.error);

              setCart(heldCart.items);
              setCustomerName(heldCart.customerName || '');
              setCustomerPhone(heldCart.customerPhone || '');
              setDiscount(heldCart.discount || '');
              setDiscountType(heldCart.discountType || 'fixed');
              setIsHeldCartsModalOpen(false);
              if (!isWideScreen) setIsCheckoutDrawerOpen(true);
            },
          },
          {
            text: t('saleReplaceCurrent'),
            style: 'destructive',
            onPress: () => {
              const updatedHeld = heldCarts.filter((c) => c.id !== heldCart.id);
              setHeldCarts(updatedHeld);
              AsyncStorage.setItem(HELD_CARTS_STORAGE_KEY, JSON.stringify(updatedHeld)).catch(console.error);

              setCart(heldCart.items);
              setCustomerName(heldCart.customerName || '');
              setCustomerPhone(heldCart.customerPhone || '');
              setDiscount(heldCart.discount || '');
              setDiscountType(heldCart.discountType || 'fixed');
              setIsHeldCartsModalOpen(false);
              if (!isWideScreen) setIsCheckoutDrawerOpen(true);
            },
          },
          { text: t('cancel'), style: 'cancel' },
        ],
      });
      return;
    }

    const updatedHeld = heldCarts.filter((c) => c.id !== heldCart.id);
    setHeldCarts(updatedHeld);
    AsyncStorage.setItem(HELD_CARTS_STORAGE_KEY, JSON.stringify(updatedHeld)).catch(console.error);

    setCart(heldCart.items);
    setCustomerName(heldCart.customerName || '');
    setCustomerPhone(heldCart.customerPhone || '');
    setDiscount(heldCart.discount || '');
    setDiscountType(heldCart.discountType || 'fixed');
    setIsHeldCartsModalOpen(false);
    if (!isWideScreen) setIsCheckoutDrawerOpen(true);
  };

  const handleDeleteHeldCart = (cartId: string) => {
    const updated = heldCarts.filter((c) => c.id !== cartId);
    setHeldCarts(updated);
    AsyncStorage.setItem(HELD_CARTS_STORAGE_KEY, JSON.stringify(updated)).catch(console.error);
  };

  const handleClearAllHeldCarts = () => {
    setHeldCarts([]);
    AsyncStorage.removeItem(HELD_CARTS_STORAGE_KEY).catch(console.error);
    setIsHeldCartsModalOpen(false);
  };

  // Add loose or custom uncataloged item
  const handleAddQuickItem = ({
    name,
    nameUrdu,
    price,
    quantity,
    productId,
  }: {
    name: string;
    nameUrdu?: string;
    price: number;
    quantity: number;
    productId?: string;
  }) => {
    if (productId) {
      const existingProduct = products.find((p) => p.id === productId);
      if (existingProduct) {
        const inCart = cart.find((item) => item.product.id === productId);
        if (inCart) {
          const newQty = inCart.quantity + quantity;
          setCart(
            cart.map((item) =>
              item.product.id === productId
                ? { ...item, quantity: newQty, unitPrice: price, total: newQty * price }
                : item
            )
          );
        } else {
          setCart([
            ...cart,
            {
              product: existingProduct,
              quantity,
              unitPrice: price,
              total: price * quantity,
            },
          ]);
        }
        return;
      }
    }

    const customProduct: Product = {
      id: 'custom-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      name,
      nameUrdu,
      price,
      costPrice: undefined,
      stock: 9999,
      category: 'Others',
      unit: 'piece',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    setCart([
      ...cart,
      {
        product: customProduct,
        quantity,
        unitPrice: price,
        total: price * quantity,
      },
    ]);
  };

  // 1-Tap Khata customer selection & helpers
  const handleSelectKhataCustomer = (customer: CustomerKhata) => {
    setSelectedKhataCustomer(customer);
    setCustomerName(customer.name);
    setCustomerPhone(customer.phone);
    setCustomerSearchQuery('');
    setIsAddingNewCustomer(false);
  };

  const handleStartNewCustomer = (initialName: string = '') => {
    setSelectedKhataCustomer(null);
    setCustomerName(initialName);
    setCustomerPhone('');
    setCustomerSearchQuery('');
    setIsAddingNewCustomer(true);
  };

  const handleClearSelectedCustomer = () => {
    setSelectedKhataCustomer(null);
    setCustomerName('');
    setCustomerPhone('');
    setCustomerSearchQuery('');
    setIsAddingNewCustomer(false);
  };

  const handleSaveNewCustomer = async () => {
    const trimmedName = customerName.trim();
    if (!trimmedName) return;
    const trimmedPhone = customerPhone.trim();
    try {
      const existing = khata.find(
        (c) =>
          (trimmedPhone && c.phone && c.phone.trim() === trimmedPhone) ||
          c.name.trim().toLowerCase() === trimmedName.toLowerCase()
      );
      const saved =
        existing ||
        (await addCustomer({
          name: trimmedName,
          phone: trimmedPhone,
          totalDebt: 0,
          balance: 0,
        }));
      handleSelectKhataCustomer(saved);
      trackEvent('customer_created', {
        has_phone: Boolean(trimmedPhone),
        has_initial_balance: false,
      });
    } catch {
      setIsAddingNewCustomer(false);
    } finally {
      setNbCustomerOpen(false);
    }
  };

  const matchingKhataCustomers = useMemo(() => {
    const q = customerSearchQuery.trim().toLowerCase();
    if (!q) return [];
    return khata
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.nameUrdu && c.nameUrdu.toLowerCase().includes(q)) ||
          (c.phone && c.phone.includes(q))
      )
      .slice(0, 20);
  }, [khata, customerSearchQuery]);

  const recentKhataCustomers = useMemo(() => {
    return [...khata].sort(
      (a, b) => (b.lastUpdated ?? b.createdAt ?? 0) - (a.lastUpdated ?? a.createdAt ?? 0)
    );
  }, [khata]);

  /** Paid (cash) is the default counter path; Udhaar only when credit is needed. */
  const setSaleAsPaid = () => {
    setPaymentMethod('cash');
    setTenderedCash(grandTotal > 0 ? grandTotal.toString() : '');
    setSelectedKhataCustomer(null);
    setIsAddingNewCustomer(false);
    setCustomerSearchQuery('');
  };

  const setSaleAsUdhaar = () => {
    setPaymentMethod('udhaar');
    setTenderedCash('0');
  };

  const openCheckoutDrawer = () => {
    if (!tenderedCash || tenderedCash === '0') {
      setTenderedCash(grandTotal.toString());
    }
    setIsCheckoutDrawerOpen(true);
  };

  // Keep exact cash in sync if grandTotal changes and user hasn't manually customized amount
  const prevGrandTotalRef = useRef(grandTotal);
  useEffect(() => {
    if (paymentMethod === 'cash' && grandTotal > 0) {
      if (tenderedCash === prevGrandTotalRef.current.toString()) {
        setTenderedCash(grandTotal.toString());
      }
    }
    prevGrandTotalRef.current = grandTotal;
  }, [grandTotal, paymentMethod, tenderedCash]);

  // Auto-initialize cash on first item added to empty cart
  const prevCartLenRef = useRef(cart.length);
  useEffect(() => {
    if (cart.length > 0 && prevCartLenRef.current === 0 && paymentMethod === 'cash') {
      if (!tenderedCash || tenderedCash === '0') {
        setTenderedCash(grandTotal.toString());
      }
    }
    prevCartLenRef.current = cart.length;
  }, [cart.length, paymentMethod, grandTotal]);

  // Dynamic Validation State for Checkout CTA
  const getCheckoutValidationState = () => {
    if (cart.length === 0) {
      return {
        isValid: false,
        reason: 'empty_cart',
        btnLabel: t('saleBillIsEmpty'),
        btnColor: theme.border,
        textColor: theme.textMuted,
        icon: 'receipt-outline',
      };
    }

    const tenderNum =
      tenderedCash !== '' && !isNaN(Number(tenderedCash))
        ? Math.max(0, parseFloat(tenderedCash))
        : paymentMethod === 'cash'
        ? grandTotal
        : 0;

    const baki = Math.max(0, grandTotal - tenderNum);
    const hasCustomer =
      !!selectedKhataCustomer ||
      customerName.trim().length > 0 ||
      customerPhone.trim().length > 0;

    if (baki > 0) {
      if (!hasCustomer) {
        return {
          isValid: false,
          reason: 'udhaar_missing_customer',
          btnLabel: `${t('saleSelectCustomerWord')} · ${t('saleBakiWord')} ${settings.currencySymbol}${baki.toLocaleString()}`,
          btnColor: settings.darkMode ? 'rgba(239, 68, 68, 0.25)' : '#FEE2E2',
          textColor: settings.darkMode ? '#FCA5A5' : '#DC2626',
          icon: 'person-outline',
        };
      }
      const cName = selectedKhataCustomer
        ? selectedKhataCustomer.name
        : customerName.trim() || t('saleCustomerFallback');
      return {
        isValid: true,
        reason: 'split_ready',
        btnLabel:
          tenderNum > 0
            ? `${t('saleConfirmBtn')} · ${t('salePaidWord')} ${settings.currencySymbol}${tenderNum.toLocaleString()} (${t('saleBakiWord')} ${settings.currencySymbol}${baki.toLocaleString()})`
            : `${t('saleUdhaarBillBtn')} (${cName})`,
        btnColor: theme.primary,
        textColor: '#FFFFFF',
        icon: 'checkmark-circle',
      };
    }

    // Fully paid cash sale (baki === 0)
    return {
      isValid: true,
      reason: 'cash_exact',
      btnLabel: `${t('saleConfirmCashPrefix')} ${settings.currencySymbol}${grandTotal.toLocaleString()}`,
      btnColor: theme.primary,
      textColor: '#FFFFFF',
      icon: 'checkmark-circle',
    };
  };

  const finalizeSuccessFeedback = (
    sale: any,
    finalAmount: number,
    method: 'cash' | 'udhaar',
    cName?: string
  ) => {
    // Teaching: a sale completed on the Confirm step finishes the
    // first-bill mission (every completion path funnels through here).
    if (missionStepRef.current === 7) {
      setTeachingStatus('bill', 'done');
      setMission(0);
    }
    const wasBohani = isFirstSaleOfDay;
    const completedSaleObj = sale ? { ...sale, isBohani: wasBohani } : null;

    setLastCompletedSale(completedSaleObj);
    setShowSuccessToast(true);

    if (settings.enableSound !== false) {
      playCashRegisterChime();
    }

    // The Bill Saved sheet stays until the keeper dismisses it (no auto-hide).
    if (toastTimer.current) clearTimeout(toastTimer.current);
  };

  const handleUndoLastSale = async () => {
    if (!lastCompletedSale) return;
    const res = await refundSale(lastCompletedSale.id, 'Undo — Bill Saved sheet');
    if (res.success) {
      setShowSuccessToast(false);
      setLastCompletedSale(null);
      showAlert({
        type: 'success',
        title: t('saleBillUndone'),
        message: t('saleBillUndoneMsg'),
      });
    } else {
      showAlert({
        type: 'error',
        title: t('error'),
        message: res.error || t('saleCouldNotUndo'),
      });
    }
  };

  const buildCounterCartItem = (
    amount: number,
    label?: { en: string; ur: string }
  ): CartItem => {
    const itemId = 'custom-' + Date.now() + '-' + Math.floor(Math.random() * 10000);
    return {
      product: {
        id: itemId,
        name: label?.en || 'Counter Item',
        nameUrdu: label?.ur || 'کاؤنٹر آئٹم',
        price: amount,
        costPrice: undefined,
        stock: 9999,
        category: 'Others',
        unit: 'piece',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      quantity: 1,
      unitPrice: amount,
      total: amount,
    };
  };

  const handleAddQuickAmount = (
    amount: number,
    label?: { en: string; ur: string }
  ) => {
    if (amount <= 0) return;
    setCart((prev) => [...prev, buildCounterCartItem(amount, label)]);
  };

  const commitPendingEntryToCart = (
    pendingAmount: number,
    label?: { en: string; ur: string }
  ): CartItem[] => {
    if (pendingAmount <= 0) return cart;
    const nextItem = buildCounterCartItem(pendingAmount, label);
    const nextCart = [...cart, nextItem];
    setCart(nextCart);
    setCalcEntry('');
    return nextCart;
  };

  const handleInstantCashFromPad = async (
    pendingAmount: number,
    label?: { en: string; ur: string }
  ) => {
    if (isProcessing) return;
    const finalItems =
      pendingAmount > 0
        ? [...cart, buildCounterCartItem(pendingAmount, label)]
        : [...cart];
    if (finalItems.length === 0) return;

    const finalSubtotal = finalItems.reduce((sum, it) => sum + it.total, 0);
    const rawDisc = parseFloat(discount) || 0;
    const finalDisc =
      discountType === 'percent'
        ? Math.round((finalSubtotal * rawDisc) / 100)
        : rawDisc;
    const finalGrandTotal = Math.max(0, finalSubtotal - finalDisc);

    setIsProcessing(true);
    try {
      const result = await completeSale({
        items: finalItems,
        discount: rawDisc,
        discountType,
        paymentMethod: 'cash',
        tenderedCash: finalGrandTotal,
      });
      if (!result.success) {
        showAlert({
          type: 'error',
          title: t('warningAlert'),
          message: result.error || t('saleFailedComplete'),
        });
        return;
      }
      finalizeSuccessFeedback(result.sale, finalGrandTotal, 'cash');
      clearCart();
    } catch (e: any) {
      console.error(e);
      showAlert({
        type: 'error',
        title: t('warningAlert'),
        message: e?.message || t('saleFailedComplete'),
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleStartUdhaarFromPad = (
    pendingAmount: number,
    label?: { en: string; ur: string }
  ) => {
    const nextCart = commitPendingEntryToCart(pendingAmount, label);
    if (nextCart.length === 0) return;
    setIsUdhaarSheetOpen(true);
  };

  const handleConfirmUdhaarSheet = async (payload: UdhaarConfirmPayload) => {
    if (isProcessing || cart.length === 0) return;
    const cashPaid = Math.max(0, Math.min(grandTotal, payload.cashPaid));
    const baki = Math.max(0, grandTotal - cashPaid);
    const resolvedMethod: PaymentMethod = baki > 0 ? 'udhaar' : 'cash';

    setIsProcessing(true);
    try {
      const result = await completeSale({
        customerId: payload.selectedCustomer?.id,
        customerName: payload.customerName || undefined,
        customerPhone: payload.customerPhone || undefined,
        items: cart,
        discount: parsedDiscount,
        discountType,
        paymentMethod: resolvedMethod,
        tenderedCash: cashPaid,
      });

      if (!result.success) {
        showAlert({
          type: 'error',
          title: t('warningAlert'),
          message: result.error || t('saleFailedUdhaar'),
        });
        return;
      }

      setIsUdhaarSheetOpen(false);
      finalizeSuccessFeedback(
        result.sale,
        grandTotal,
        resolvedMethod,
        payload.customerName || undefined
      );
      clearCart();
    } catch (e: any) {
      console.error(e);
      showAlert({
        type: 'error',
        title: t('warningAlert'),
        message: e?.message || t('saleFailedUdhaar'),
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleOpenOptionsFromPad = (
    pendingAmount: number,
    label?: { en: string; ur: string }
  ) => {
    const nextCart = commitPendingEntryToCart(pendingAmount, label);
    const nextSub = nextCart.reduce((sum, it) => sum + it.total, 0);
    if (!tenderedCash || tenderedCash === '0') {
      setTenderedCash(nextSub.toString());
    }
    if (!isWideScreen) {
      setIsCheckoutDrawerOpen(true);
    }
  };

  // Complete Sale and Generate Bill
  const handleGenerateBill = async () => {
    if (cart.length === 0) {
      trackEvent('checkout_error', { reason: 'empty_cart' });
      showAlert({
        type: 'warning',
        title: t('warningAlert'),
        message: t('cartEmpty'),
      });
      return;
    }

    const tenderNum =
      tenderedCash !== '' && !isNaN(Number(tenderedCash))
        ? Math.max(0, parseFloat(tenderedCash))
        : paymentMethod === 'cash'
        ? grandTotal
        : 0;

    const baki = Math.max(0, grandTotal - tenderNum);
    const hasCustomer =
      !!selectedKhataCustomer ||
      customerName.trim().length > 0 ||
      customerPhone.trim().length > 0;

    if (baki > 0 && !hasCustomer) {
      trackEvent('checkout_error', { reason: 'customer_required' });
      setPaymentMethod('udhaar');
      setIsAddingNewCustomer(false);
      showAlert({
        type: 'warning',
        title: t('saleCustomerRequired'),
        message: `${t('saleCustReqMsgPre')} ${settings.currencySymbol}${baki.toLocaleString()} ${t('saleCustReqMsgPost')}`,
      });
      return;
    }

    setIsProcessing(true);
    try {
      const result = await completeSale({
        customerName: customerName.trim() || undefined,
        customerPhone: customerPhone.trim() || undefined,
        customerId: selectedKhataCustomer?.id,
        items: cart,
        discount: parsedDiscount,
        discountType,
        paymentMethod: baki > 0 ? 'udhaar' : 'cash',
        tenderedCash: tenderNum,
      });

      if (!result.success) {
        showAlert({
          type: 'error',
          title: t('warningAlert'),
          message: result.error || t('saleFailedComplete'),
        });
        return;
      }

      checkoutCompletedRef.current = true;
      finalizeSuccessFeedback(
        result.sale,
        grandTotal,
        paymentMethod === 'udhaar' ? 'udhaar' : 'cash',
        selectedKhataCustomer?.name || customerName.trim()
      );

      // Clear cart and close drawer
      clearCart();
    } catch (e: any) {
      console.error(e);
      showAlert({
        type: 'error',
        title: t('warningAlert'),
        message: e.message || t('saleFailedComplete'),
      });
    } finally {
      setIsProcessing(false);
    }
  };

  // ================= New Bill v24 shell =================
  // Pixel implementation of shopkeeper-html/newbill-colour-tiles.html.
  // Cart / checkout / teaching state above is untouched; this section only
  // adds presentation + the mockup's counter-speed behaviours on top of it.
  const nbRect = viewMode === 'list';

  const nbQuery = saleSearch.trim().toLowerCase();
  const nbVisibleProducts = useMemo(() => {
    if (nbQuery) {
      return products.filter(
        (p) =>
          p.name.toLowerCase().includes(nbQuery) ||
          (p.nameUrdu ?? '').toLowerCase().includes(nbQuery) ||
          (p.barcode ?? '').toLowerCase().includes(nbQuery)
      );
    }
    return products;
  }, [products, nbQuery]);

  const nbShowDashedTiles = !nbQuery;
  const nbCartQtyById = useMemo(() => {
    const map = new Map<string, number>();
    cart.forEach((item) => map.set(item.product.id, item.quantity));
    return map;
  }, [cart]);

  const nbMaybeShowCoach = (product: Product) => {
    if (nbCoachSeenRef.current) return;
    nbCoachSeenRef.current = true;
    AsyncStorage.setItem('@shopkeeper_nb_loose_coach_seen', '1').catch(() => {});
    setNbCoachText(t('nbCoachLoose').replace('{name}', getProductName(product)));
    if (nbCoachTimerRef.current) clearTimeout(nbCoachTimerRef.current);
    nbCoachTimerRef.current = setTimeout(() => setNbCoachText(null), 6000);
  };

  const nbLandOnPill = () => {
    if (nbReducedMotion) return;
    nbPillSquashAnim.setValue(0);
    Animated.timing(nbPillSquashAnim, {
      toValue: 1,
      duration: 400,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    }).start();
    nbBadgePopAnim.setValue(1);
    Animated.sequence([
      Animated.timing(nbBadgePopAnim, {
        toValue: 1.5,
        duration: 162,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(nbBadgePopAnim, {
        toValue: 1,
        duration: 198,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }),
    ]).start();
  };

  const nbFlyToBill = (product: Product, from: TileRect) => {
    if (nbReducedMotion || isWideScreen) return;
    if (nbFlies.length >= 6) {
      nbLandOnPill();
      return;
    }
    nbRootRef.current?.measureInWindow((rootX, rootY) => {
      nbBillIconRef.current?.measureInWindow((iconX, iconY, iconW, iconH) => {
        const tint = categoryTint(product.category, settings.darkMode);
        const dx = iconX + iconW / 2 - (from.x + from.width / 2);
        const dy = iconY + iconH / 2 - (from.y + from.height / 2);
        const id = ++nbFlyIdRef.current;
        setNbFlies((prev) =>
          prev.length >= 6
            ? prev
            : [
                ...prev,
                {
                  id,
                  x: from.x - rootX,
                  y: from.y - rootY,
                  width: from.width,
                  height: from.height,
                  dx,
                  dy,
                  initial: (getProductName(product).trim().charAt(0) || '?').toUpperCase(),
                  tintBg: tint.bg,
                  tintFg: tint.fg,
                  imageUri: realImageUri(product),
                },
              ]
        );
      });
    });
  };

  const nbFlyDone = (id: number) => {
    setNbFlies((prev) => prev.filter((f) => f.id !== id));
    nbLandOnPill();
  };

  // Bill-pill pulse whenever the bill changes (mockup update()).
  const nbPulseBaselineRef = useRef<{ count: number; total: number } | null>(null);
  useEffect(() => {
    if (nbPulseBaselineRef.current === null) {
      nbPulseBaselineRef.current = { count: totalItemsCount, total: grandTotal };
      return;
    }
    if (
      nbPulseBaselineRef.current.count === totalItemsCount &&
      nbPulseBaselineRef.current.total === grandTotal
    ) {
      return;
    }
    nbPulseBaselineRef.current = { count: totalItemsCount, total: grandTotal };
    if (nbReducedMotion) return;
    nbPillPulseAnim.setValue(0);
    Animated.sequence([
      Animated.timing(nbPillPulseAnim, {
        toValue: 1,
        duration: 225,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(nbPillPulseAnim, {
        toValue: 0,
        duration: 225,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }),
    ]).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalItemsCount, grandTotal]);

  const nbTapProduct = (product: Product) => {
    const step = stepOf(product);
    if (nbCartQtyById.has(product.id)) {
      updateQuantity(product.id, step);
    } else {
      addToCart(product, step);
    }
    setNbActiveId(product.id);
    if (isLoose(product)) nbMaybeShowCoach(product);
  };

  const nbMinusProduct = (product: Product) => {
    const step = stepOf(product);
    const current = nbCartQtyById.get(product.id) || 0;
    updateQuantity(product.id, -step);
    if (current - step <= 0) setNbActiveId(null);
  };

  const nbSetQtyExact = (product: Product, qty: number): boolean => {
    if (qty > 0 && product.stock > 0 && qty > product.stock) {
      trackEvent('checkout_error', { reason: 'stock_exceeded' });
      showAlert({
        type: 'warning',
        title: t('warningAlert'),
        message: `${t('stockExceededWarn')} (${t('saleAvailableWord')}: ${product.stock} ${product.unit})`,
      });
      return false;
    }
    if (qty <= 0) {
      removeFromCart(product.id);
      if (nbActiveId === product.id) setNbActiveId(null);
      return true;
    }
    const existing = cart.find((item) => item.product.id === product.id);
    if (existing) {
      setCart(
        cart.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: qty, total: qty * item.unitPrice }
            : item
        )
      );
    } else {
      setCart([
        ...cart,
        { product, quantity: qty, unitPrice: product.price, total: qty * product.price },
      ]);
    }
    setNbActiveId(product.id);
    return true;
  };

  const nbAddCustom = (amount: number, name: string) => {
    const item = buildCounterCartItem(amount, {
      en: name || 'Custom item',
      ur: name || 'کسٹم آئٹم',
    });
    setCart((prev) => [...prev, item]);
    trackEvent('custom_item_added');
  };

  const nbClearWithUndo = () => {
    if (cart.length === 0) return;
    trackEvent('cart_cleared', { item_count: cart.length });
    setNbUndoSnapshot({
      cart,
      discount,
      discountType,
      customerName,
      customerPhone,
      selectedKhataCustomer,
      paymentMethod,
      tenderedCash,
      activeId: nbActiveId,
    });
    clearCart();
    if (nbUndoTimerRef.current) clearTimeout(nbUndoTimerRef.current);
    nbUndoTimerRef.current = setTimeout(() => setNbUndoSnapshot(null), 5000);
  };

  const nbUndoClear = () => {
    if (!nbUndoSnapshot) return;
    trackEvent('cart_clear_undone');
    const snap = nbUndoSnapshot;
    setNbUndoSnapshot(null);
    if (nbUndoTimerRef.current) clearTimeout(nbUndoTimerRef.current);
    setCart(snap.cart);
    setDiscount(snap.discount);
    setDiscountType(snap.discountType);
    setCustomerName(snap.customerName);
    setCustomerPhone(snap.customerPhone);
    setSelectedKhataCustomer(snap.selectedKhataCustomer);
    setPaymentMethod(snap.paymentMethod);
    setTenderedCash(snap.tenderedCash);
    setNbActiveId(snap.activeId);
  };

  const renderBillShell = () => {
    const pal = nbPal;
    const containerW = nbGridWidth > 0 ? nbGridWidth : catalogWidth;
    // Responsive columns (window width): phone keeps the mockup exactly
    // (grid 3 / rect 2); wider screens add columns instead of giant tiles.
    const nbCols = nbRect
      ? width > 1024
        ? 4
        : width >= 600
          ? 3
          : 2
      : width > 1024
        ? 6
        : width >= 600
          ? 4
          : 3;
    const nbGap = nbRect ? 8 : 14;
    const tileW = (containerW - 40 - nbGap * (nbCols - 1)) / nbCols;
    const customerLabel = selectedKhataCustomer
      ? selectedKhataCustomer.name
      : customerName.trim();
    const customerSet = customerLabel.length > 0;
    const shopDisplayName =
      language === 'ur' && settings.shopNameUrdu
        ? settings.shopNameUrdu
        : settings.shopName || t('appTitle');
    const shopSub = [settings.address, settings.phone].filter(Boolean).join(' · ');

    return (
      <View
        ref={nbRootRef}
        style={[nbStyles.root, { backgroundColor: pal.bg }]}
        onLayout={(e) => setNbGridWidth(e.nativeEvent.layout.width)}>
        {/* ---- compact header (mockup v14/v16/v24) ---- */}
        <View style={nbStyles.header}>
          {!isModal && (
            <Pressable
              onPress={() => setActiveTab('dashboard')}
              accessibilityRole="button"
              accessibilityLabel={t('home')}
              style={nbStyles.backBtn}>
              <Text style={[nbStyles.backText, { color: pal.back }]}>‹</Text>
            </Pressable>
          )}
          <Text
            style={[
              nbStyles.headerTitle,
              { color: pal.title },
              language === 'ur' && nbStyles.headerTitleUrdu,
            ]}
            numberOfLines={1}>
            {t('saleNewBillTitle')}
          </Text>
          <Pressable
            onPress={() => {
              setIsAddingNewCustomer(false);
              setNbCustomerOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel={t('nbCustomerPickerTitle')}
            style={[
              nbStyles.customerChip,
              customerSet
                ? {
                    backgroundColor: pal.customerSetBg,
                    borderColor: pal.customerSetBorder,
                  }
                : { backgroundColor: pal.chipBg, borderColor: pal.chipBorder },
            ]}>
            <Text
              style={[
                nbStyles.customerChipText,
                { color: customerSet ? pal.customerSetText : pal.chipText },
                language === 'ur' && nbStyles.customerChipTextUrdu,
              ]}
              numberOfLines={1}>
              {customerSet
                ? `👤 ${customerLabel.split(/\s+/)[0]} · ${t('saleUdhaarWord')}`
                : `👤 ${t('saleCustomerFallback')}`}
            </Text>
          </Pressable>
          <Pressable
            onPress={nbClearWithUndo}
            disabled={cart.length === 0}
            accessibilityRole="button"
            accessibilityLabel={t('nbClear')}
            style={[nbStyles.clearBtn, cart.length === 0 && { opacity: 0.3 }]}>
            <Text style={[nbStyles.clearText, { color: pal.clear }]}>{t('nbClear')}</Text>
          </Pressable>
        </View>

        {/* ---- search + scan + view toggle ---- */}
        <View style={nbStyles.searchRow}>
          <View style={nbStyles.searchWrap}>
            <Ionicons
              name="search"
              size={20}
              color={pal.searchIcon}
              style={nbStyles.searchIcon}
            />
            <TextInput
              style={[
                nbStyles.searchInput,
                {
                  backgroundColor: nbSearchFocused ? pal.searchBgFocus : pal.searchBg,
                  borderColor: nbSearchFocused ? NB.emerald : 'transparent',
                  color: pal.searchText,
                },
              ]}
              value={saleSearch}
              onChangeText={setSaleSearch}
              onFocus={() => setNbSearchFocused(true)}
              onBlur={() => setNbSearchFocused(false)}
              onSubmitEditing={handleSearchSubmit}
              placeholder={t('nbSearchItemPh')}
              placeholderTextColor={pal.searchPlaceholder}
              returnKeyType="search"
              autoCorrect={false}
            />
            {saleSearch.length > 0 && (
              <Pressable
                onPress={() => setSaleSearch('')}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t('nbClear')}
                style={nbStyles.searchClear}>
                <Ionicons name="close-circle" size={18} color={pal.searchIcon} />
              </Pressable>
            )}
          </View>
          <Pressable
            onPress={() => setIsBarcodeScannerActive(true)}
            accessibilityRole="button"
            accessibilityLabel={t('saleScanBarcode')}
            style={({ pressed }) => [
              nbStyles.scanBtn,
              pressed && { opacity: 0.85, transform: [{ scale: 0.95 }] },
            ]}>
            <Ionicons name="barcode-outline" size={24} color="#FFFFFF" />
          </Pressable>
          <View style={[nbStyles.viewToggle, { backgroundColor: pal.toggleBg }]}>
            <Pressable
              onPress={() => {
                setSaleViewMode('grid');
                trackEvent('bill_view_toggled', { mode: 'grid' });
              }}
              accessibilityRole="button"
              accessibilityLabel={t('nbGridView')}
              style={[
                nbStyles.viewToggleBtn,
                !nbRect && {
                  backgroundColor: pal.toggleActiveBg,
                  shadowColor: '#0F172A',
                  shadowOpacity: 0.3,
                  shadowRadius: 6,
                  shadowOffset: { width: 0, height: 4 },
                  elevation: 4,
                },
              ]}>
              <View style={nbStyles.toggleGridIcon}>
                {Array.from({ length: 9 }).map((_, i) => (
                  <View
                    key={i}
                    style={[
                      nbStyles.toggleGridCell,
                      { backgroundColor: !nbRect ? pal.toggleActiveText : pal.toggleText },
                    ]}
                  />
                ))}
              </View>
            </Pressable>
            <Pressable
              onPress={() => {
                setSaleViewMode('list');
                trackEvent('bill_view_toggled', { mode: 'rect' });
              }}
              accessibilityRole="button"
              accessibilityLabel={t('nbRectView')}
              style={[
                nbStyles.viewToggleBtn,
                nbRect && {
                  backgroundColor: pal.toggleActiveBg,
                  shadowColor: '#0F172A',
                  shadowOpacity: 0.3,
                  shadowRadius: 6,
                  shadowOffset: { width: 0, height: 4 },
                  elevation: 4,
                },
              ]}>
              <View style={nbStyles.toggleRectIcon}>
                {Array.from({ length: 6 }).map((_, i) => (
                  <View
                    key={i}
                    style={[
                      nbStyles.toggleRectCell,
                      { backgroundColor: nbRect ? pal.toggleActiveText : pal.toggleText },
                    ]}
                  />
                ))}
              </View>
            </Pressable>
          </View>
        </View>

        {/* ---- items grid ---- */}
        <ScrollView
          style={nbStyles.gridScroll}
          contentContainerStyle={[
            nbStyles.gridContent,
            products.length === 0 && { flexGrow: 1, justifyContent: 'center' },
            // Clear the floating tab bar (66 + wrapper) and, on phone,
            // leave scroll room above the bill-pill/Charge footer.
            { paddingBottom: isWideScreen ? 110 : 28 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {products.length === 0 ? (
            <View style={nbStyles.emptyShopWrap}>
              <View style={nbStyles.emptyShopCard}>
                <View
                  style={[
                    nbStyles.emptyEmblem,
                    {
                      backgroundColor: settings.darkMode ? 'rgba(5,150,105,0.16)' : '#ECFDF5',
                      borderColor: settings.darkMode ? 'rgba(5,150,105,0.32)' : '#A7F3D0',
                    },
                  ]}>
                  <Ionicons name="storefront-outline" size={30} color={NB.emerald} />
                </View>
                <Text style={[nbStyles.emptyAddTitle, { color: pal.title }]}>
                  {t('saleNoItemsYet')}
                </Text>
                <Text style={[nbStyles.emptyAddSub, { color: pal.rowSub }]}>
                  {t('saleTapPlusFirst')}
                </Text>
                <View style={nbStyles.emptyActions}>
                  <Pressable
                    ref={emptyAddRef}
                    onPress={() => {
                      setEditingProduct(null);
                      setIsAddProductOpen(true);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={t('saleAddNewItemA11y')}
                    style={({ pressed }) => [
                      nbStyles.emptyPrimaryBtn,
                      pressed && { opacity: 0.92, transform: [{ scale: 0.975 }] },
                    ]}>
                    <Ionicons name="add" size={16} color="#FFFFFF" />
                    <Text style={nbStyles.emptyPrimaryBtnText}>{t('nbNewItemSub')}</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setNbCustomOpen(true)}
                    accessibilityRole="button"
                    accessibilityLabel={t('nbCustomAmountTitle')}
                    style={({ pressed }) => [
                      nbStyles.emptySecondaryBtn,
                      {
                        borderColor: pal.tileBorder,
                      },
                      pressed && { opacity: 0.78, transform: [{ scale: 0.975 }] },
                    ]}>
                    <Ionicons name="flash-outline" size={14} color={NB.emerald} />
                    <Text style={[nbStyles.emptySecondaryBtnText, { color: pal.rowSub }]}>
                      {t('nbCustomAmountTitle')}
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>
          ) : nbVisibleProducts.length === 0 && !nbShowDashedTiles ? (
            <Text style={[nbStyles.emptyText, { color: pal.emptyText }]}>
              {t('nbNoItemFound')}
            </Text>
          ) : (
            <View key={`${nbRect ? 'rect' : 'grid'}-${nbCols}`} style={[nbStyles.grid, nbRect && nbStyles.gridRect]}>
              {nbShowDashedTiles && (
                <>
                  <DashedTile
                    rect={nbRect}
                    width={tileW}
                    palette={pal}
                    title={t('nbCustom')}
                    sub={t('nbCustomSub')}
                    onPress={() => setNbCustomOpen(true)}
                    accessibilityLabel={t('nbCustomAmountTitle')}
                  />
                  <DashedTile
                    rect={nbRect}
                    width={tileW}
                    palette={pal}
                    title={t('saleNewItem')}
                    sub={t('nbNewItemSub')}
                    onPress={() => {
                      setEditingProduct(null);
                      setIsAddProductOpen(true);
                    }}
                    accessibilityLabel={t('saleAddNewItemA11y')}
                  />
                </>
              )}
              {nbVisibleProducts.map((p, idx) => {
                const qty = nbCartQtyById.get(p.id) || 0;
                return (
                  <ProductTile
                    key={p.id}
                    product={p}
                    displayName={getProductName(p)}
                    qty={qty}
                    active={nbActiveId === p.id && qty > 0}
                    rect={nbRect}
                    width={tileW}
                    palette={pal}
                    currencySymbol={settings.currencySymbol}
                    language={language}
                    reducedMotion={nbReducedMotion}
                    tileRef={idx === 0 ? firstTileRef : undefined}
                    onTap={nbTapProduct}
                    onFly={nbFlyToBill}
                    onMinus={nbMinusProduct}
                    onPlus={nbTapProduct}
                    onQtyPress={(prod) => setNbQtyProduct(prod)}
                    onLongPress={(prod) => setNbQtyProduct(prod)}
                    addLabel={t('saleA11yAddToBill')}
                    decreaseLabel={t('saleA11yDecreaseQty')}
                    increaseLabel={t('saleA11yIncreaseQty')}
                    changeQtyLabel={t('saleA11yChangeQty')}
                  />
                );
              })}
              {nbVisibleProducts.length === 0 && (
                <Text style={[nbStyles.emptyText, { color: pal.emptyText }]}>
                  {t('nbNoItemFound')}
                </Text>
              )}
            </View>
          )}
        </ScrollView>

        {/* ---- footer: bill pill + Charge (wide screens use the side panel) ---- */}
        {!isWideScreen && (
          <View style={nbStyles.footer}>
            <Animated.View
              style={{
                transform: [
                  {
                    scaleX: nbPillSquashAnim.interpolate({
                      inputRange: [0, 0.35, 0.65, 1],
                      outputRange: [1, 1.07, 0.98, 1],
                    }),
                  },
                  {
                    scaleY: nbPillSquashAnim.interpolate({
                      inputRange: [0, 0.35, 0.65, 1],
                      outputRange: [1, 0.9, 1.05, 1],
                    }),
                  },
                ],
              }}>
              <View style={nbStyles.billPillShadow}>
                <Pressable
                  ref={billCardRef}
                  onPress={() => setNbBillSheetOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel={t('nbViewBill')}
                  style={({ pressed }) => [
                    nbStyles.billPill,
                    pressed && { transform: [{ scale: 0.97 }] },
                  ]}>
                  <LinearGradient
                    colors={NB.pillGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[StyleSheet.absoluteFill, { borderRadius: 999 }]}
                  />
                  <Animated.View
                    pointerEvents="none"
                    style={[nbStyles.billPillPulseRing, { opacity: nbPillPulseAnim }]}
                  />
                  <View ref={nbBillIconRef} style={nbStyles.billPillIconWrap}>
                    <Text style={nbStyles.billPillIcon}>🧾</Text>
                    <Animated.View
                      style={[
                        nbStyles.billPillBadgePos,
                        { transform: [{ scale: nbBadgePopAnim }] },
                      ]}>
                      <View style={nbStyles.billPillBadge}>
                        <Text style={nbStyles.billPillBadgeText}>{totalItemsCount}</Text>
                      </View>
                    </Animated.View>
                  </View>
                  <Text style={nbStyles.billPillLabel}>{t('nbViewBill')}</Text>
                </Pressable>
              </View>
            </Animated.View>
            <Pressable
              ref={chargeBtnRef}
              onPress={openCheckoutDrawer}
              disabled={cart.length === 0}
              accessibilityRole="button"
              accessibilityLabel={t('saleCharge')}
              style={({ pressed }) => [
                nbStyles.chargeBtn,
                cart.length === 0 && nbStyles.chargeBtnDisabled,
                pressed && cart.length > 0 && { transform: [{ scale: 0.97 }] },
              ]}>
              <Text
                style={[
                  nbStyles.chargeText,
                  cart.length === 0 && nbStyles.chargeTextDisabled,
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}>
                {cart.length === 0
                  ? t('saleCharge')
                  : `${t('saleCharge')} · ${fmtMoney(settings.currencySymbol, grandTotal)}`}
              </Text>
            </Pressable>
          </View>
        )}

        {/* ---- one-time loose coach hint ---- */}
        {nbCoachText && (
          <View
            style={[
              nbStyles.coachHint,
              {
                backgroundColor: pal.coachBg,
                borderColor: pal.coachBorder,
              },
            ]}>
            <Text style={[nbStyles.coachText, { color: pal.coachText }]}>{nbCoachText}</Text>
            <Pressable
              onPress={() => setNbCoachText(null)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('close')}
              style={nbStyles.coachClose}>
              <Text style={[nbStyles.coachCloseText, { color: pal.coachText }]}>✕</Text>
            </Pressable>
          </View>
        )}

        {/* ---- Clear undo snackbar ---- */}
        {nbUndoSnapshot && (
          <View
            style={[
              nbStyles.snackbar,
              {
                backgroundColor: pal.snackbarBg,
                borderColor: pal.snackbarBorder,
                bottom: nbCoachText ? 164 : 92,
              },
            ]}>
            <Text style={nbStyles.snackbarText}>{t('nbBillCleared')}</Text>
            <Pressable
              onPress={nbUndoClear}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('saleUndo')}
              style={nbStyles.snackbarUndo}>
              <Text style={nbStyles.snackbarUndoText}>{t('saleUndo')}</Text>
            </Pressable>
          </View>
        )}

        {/* ---- fly-to-bill clones ---- */}
        {nbFlies.length > 0 && (
          <View style={nbStyles.flyOverlay} pointerEvents="none">
            {nbFlies.map((fly) => (
              <FlyClone key={fly.id} fly={fly} onDone={nbFlyDone} />
            ))}
          </View>
        )}

        {/* ---- sheets ---- */}
        <BillSheet
          visible={nbBillSheetOpen}
          onClose={() => setNbBillSheetOpen(false)}
          cart={cart}
          subtotal={subtotal}
          discountAmount={discountAmount}
          grandTotal={grandTotal}
          totalItemsCount={totalItemsCount}
          currencySymbol={settings.currencySymbol}
          shopName={shopDisplayName}
          shopSub={shopSub}
          customerName={customerSet ? customerLabel : null}
          isUdhaar={customerSet}
          onRemoveLine={(id) => {
            removeFromCart(id);
            if (nbActiveId === id) setNbActiveId(null);
          }}
          onCharge={() => {
            setNbBillSheetOpen(false);
            // Let the sheet finish dismissing before presenting the
            // checkout modal (two live Modals can clash on iOS).
            setTimeout(openCheckoutDrawer, 300);
          }}
          getProductName={getProductName}
          t={t}
        />
        <QtySheet
          product={nbQtyProduct}
          currentQty={nbQtyProduct ? nbCartQtyById.get(nbQtyProduct.id) || 0 : 0}
          palette={pal}
          currencySymbol={settings.currencySymbol}
          language={language}
          displayName={nbQtyProduct ? getProductName(nbQtyProduct) : ''}
          onClose={() => setNbQtyProduct(null)}
          onDone={nbSetQtyExact}
          onRemove={(prod) => {
            removeFromCart(prod.id);
            if (nbActiveId === prod.id) setNbActiveId(null);
          }}
          t={t}
        />
        <CustomSheet
          visible={nbCustomOpen}
          palette={pal}
          currencySymbol={settings.currencySymbol}
          onClose={() => setNbCustomOpen(false)}
          onAdd={nbAddCustom}
          t={t}
        />
        <CustomerPickerSheet
          visible={nbCustomerOpen}
          palette={pal}
          currencySymbol={settings.currencySymbol}
          selected={selectedKhataCustomer}
          customerName={customerName}
          customerPhone={customerPhone}
          isAddingNew={isAddingNewCustomer}
          searchQuery={customerSearchQuery}
          matching={matchingKhataCustomers}
          recent={recentKhataCustomers}
          onClose={() => {
            setNbCustomerOpen(false);
            if (isAddingNewCustomer && !selectedKhataCustomer) {
              setCustomerName('');
              setCustomerPhone('');
            }
            setIsAddingNewCustomer(false);
          }}
          onSearchChange={setCustomerSearchQuery}
          onSelect={handleSelectKhataCustomer}
          onClear={handleClearSelectedCustomer}
          onStartNew={handleStartNewCustomer}
          onBackToList={() => {
            if (!selectedKhataCustomer) {
              setCustomerName('');
              setCustomerPhone('');
            }
            setIsAddingNewCustomer(false);
          }}
          onDoneNew={handleSaveNewCustomer}
          onNameChange={setCustomerName}
          onPhoneChange={setCustomerPhone}
          t={t}
        />
      </View>
    );
  };

  // ——— Charge notes-transfer engine ———
  // The displayed piles chase the split (payAmt vs grandTotal): exactly one
  // note flies at a time, each flight removes the note from its pile at
  // lift-off and lands it in the other pile. Section sums are always
  // computed from the split maths, never from counting piles, so the
  // numbers are exact at every moment. If the BILL total itself changes
  // (items added/removed), the piles snap instantly — notes never fly
  // because the cart changed.
  const chargeCashTarget = Math.min(payAmt === null ? grandTotal : payAmt, grandTotal);
  const chargeUdhaarTarget = Math.max(0, grandTotal - chargeCashTarget);
  const prevChargeTotalRef = useRef(grandTotal);
  useEffect(() => {
    const target = { cash: noteBreakdown(chargeCashTarget), udhaar: noteBreakdown(chargeUdhaarTarget) };
    if (prevChargeTotalRef.current !== grandTotal) {
      prevChargeTotalRef.current = grandTotal;
      setFlight(null);
      setDispNotes(target);
      return;
    }
    if (flight) return;
    const dC = diffDenoms(dispNotes.cash, target.cash);
    const dU = diffDenoms(dispNotes.udhaar, target.udhaar);
    let step: { denom: number; enterDenom: number | null; from: 'cash' | 'udhaar' } | null = null;
    if (dC.exits.length > 0 && dU.enters.length > 0)
      step = { denom: dC.exits[0], enterDenom: dU.enters[0], from: 'cash' };
    else if (dU.exits.length > 0 && dC.enters.length > 0)
      step = { denom: dU.exits[0], enterDenom: dC.enters[0], from: 'udhaar' };
    if (!step) {
      // Only re-denomination residue (or nothing) — settle instantly.
      if (dC.exits.length || dC.enters.length || dU.exits.length || dU.enters.length) setDispNotes(target);
      return;
    }
    if (!cashSectPos || !udhaarSectPos) {
      // Rows not measured yet (first paint) — snap instead of flying blind.
      setDispNotes(target);
      return;
    }
    const st = step;
    setDispNotes((prev) => {
      const cash = prev.cash.slice();
      const udhaar = prev.udhaar.slice();
      const srcPile = st.from === 'cash' ? cash : udhaar;
      const ix = srcPile.indexOf(st.denom);
      if (ix >= 0) srcPile.splice(ix, 1);
      return { cash, udhaar };
    });
    setFlight(st);
    flightAnim.setValue(0);
    Animated.timing(flightAnim, {
      toValue: 1,
      duration: 380,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished) return;
      setDispNotes((prev) => {
        const cash = prev.cash.slice();
        const udhaar = prev.udhaar.slice();
        if (st.enterDenom !== null) (st.from === 'cash' ? udhaar : cash).push(st.enterDenom);
        return { cash, udhaar };
      });
      setFlight(null);
    });
  }, [chargeCashTarget, chargeUdhaarTarget, grandTotal, dispNotes, flight]);

  const renderCheckoutContent = () => {
    const total = grandTotal;
    const pay = payAmt === null ? total : payAmt;
    const cashPart = Math.min(pay, total);
    const udhaarPart = Math.max(0, total - pay);
    const wapasi = Math.max(0, pay - total);
    const hasCustomer =
      !!selectedKhataCustomer || customerName.trim().length > 0;
    const canConfirm =
      cart.length > 0 && !isProcessing && (udhaarPart === 0 || hasCustomer);
    const custName =
      selectedKhataCustomer?.name || customerName.trim() || '';
    const sym = settings.currencySymbol;
    const sliderPct = total > 0 ? cashPart / total : 0;
    const cashPileTarget = noteBreakdown(cashPart);
    const udhaarPileTarget = noteBreakdown(udhaarPart);

    // One denomination pile: note images with the amount band drawn by the
    // app (the artwork itself carries no printed price). Beyond
    // MAX_PILE_NOTES the rest collapse into one aggregate chip.
    const renderPile = (denoms: number[], img: any) => {
      const showChip = denoms.length > MAX_PILE_NOTES;
      const visible = showChip ? denoms.slice(0, MAX_PILE_NOTES - 1) : denoms;
      const rest = showChip ? denoms.slice(MAX_PILE_NOTES - 1) : [];
      const restSum = rest.reduce((a, b) => a + b, 0);
      return (
        <>
          {visible.map((d, i) => (
            <View key={i} style={{ width: NOTE_W, height: NOTE_H, borderRadius: 7, overflow: 'hidden' }}>
              <Image source={img} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
              <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(10,25,18,0.82)', paddingVertical: 2 }}>
                <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800', textAlign: 'center', fontVariant: ['tabular-nums'] }}>
                  {sym} {d.toLocaleString()}
                </Text>
              </View>
            </View>
          ))}
          {showChip && (
            <View
              style={{
                width: NOTE_W,
                height: NOTE_H,
                borderRadius: 7,
                borderWidth: 1.5,
                borderStyle: 'dashed',
                borderColor: theme.textMuted,
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: 4,
              }}>
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.text, fontVariant: ['tabular-nums'] }}>+{rest.length} {t('saleNoteMany')}</Text>
              <Text style={{ fontSize: 11, color: theme.textMuted, fontVariant: ['tabular-nums'] }}>
                {sym} {restSum.toLocaleString()}
              </Text>
            </View>
          )}
          {denoms.length === 0 && (
            <Text style={{ fontSize: 12, fontWeight: '600', color: theme.textMuted, alignSelf: 'center' }}>
              {t('saleNoNote')}
            </Text>
          )}
        </>
      );
    };

    // Flight geometry — absolute positions of the two note rows inside the
    // card body (section position + row position inside the section).
    const cashRowAbs =
      cashSectPos && cashRowPos ? { x: cashSectPos.x + cashRowPos.x, y: cashSectPos.y + cashRowPos.y } : null;
    const udhaarRowAbs =
      udhaarSectPos && udhaarRowPos ? { x: udhaarSectPos.x + udhaarRowPos.x, y: udhaarSectPos.y + udhaarRowPos.y } : null;
    let flightGeom: { startX: number; startY: number; dx: number; dy: number } | null = null;
    if (flight && cashRowAbs && udhaarRowAbs) {
      const srcAbs = flight.from === 'cash' ? cashRowAbs : udhaarRowAbs;
      const dstAbs = flight.from === 'cash' ? udhaarRowAbs : cashRowAbs;
      const srcLen = flight.from === 'cash' ? dispNotes.cash.length : dispNotes.udhaar.length;
      const dstLen = flight.from === 'cash' ? dispNotes.udhaar.length : dispNotes.cash.length;
      const startX = srcAbs.x + Math.min(srcLen, MAX_PILE_NOTES - 1) * (NOTE_W + NOTE_GAP);
      const endX = dstAbs.x + Math.min(dstLen, MAX_PILE_NOTES - 1) * (NOTE_W + NOTE_GAP);
      flightGeom = { startX, startY: srcAbs.y, dx: endX - startX, dy: dstAbs.y - srcAbs.y };
    }
    const flightTX = flightAnim.interpolate({ inputRange: [0, 1], outputRange: [0, flightGeom ? flightGeom.dx : 0] });
    const flightTY = flightAnim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -26, flightGeom ? flightGeom.dy : 0] });

    // The white centre card's own bold slider — same pay amount, pad 17
    // for its 34px thumb.
    const setPayFromStripX = (x: number) => {
      if (stripBarWidth <= 34 || total <= 0) return;
      const ratio = Math.max(0, Math.min(1, (x - 17) / (stripBarWidth - 34)));
      const snapped =
        ratio > 0.98 ? total : ratio < 0.02 ? 0 : Math.round((ratio * total) / 10) * 10;
      setPayAmt(snapped);
      setPayText(null);
    };

    const completeCharge = async (method: PaymentMethod, paid: number) => {
      if (isProcessing || cart.length === 0) return;
      const cashPaid = Math.max(0, Math.min(total, paid));
      const baki = Math.max(0, total - cashPaid);
      const resolved: PaymentMethod =
        method === 'online' ? 'online' : baki > 0 ? 'udhaar' : 'cash';
      setIsProcessing(true);
      try {
        const result = await completeSale({
          customerId: selectedKhataCustomer?.id,
          customerName: customerName.trim() || undefined,
          customerPhone: customerPhone.trim() || undefined,
          items: cart,
          discount: parsedDiscount,
          discountType,
          paymentMethod: resolved,
          tenderedCash: paid,
        });
        if (!result.success) {
          showAlert({
            type: 'error',
            title: t('warningAlert'),
            message: result.error || t('saleFailedComplete'),
          });
          return;
        }
        checkoutCompletedRef.current = true;
        finalizeSuccessFeedback(
          result.sale,
          total,
          resolved === 'udhaar' ? 'udhaar' : 'cash',
          custName || undefined
        );
        setPayAmt(null);
        setPayText(null);
        setSelectedKhataCustomer(null);
        setCustomerName('');
        setCustomerPhone('');
        setCustomerSearchQuery('');
        setIsAddingNewCustomer(false);
        setIsCheckoutDrawerOpen(false);
        clearCart();
      } catch (e: any) {
        showAlert({
          type: 'error',
          title: t('warningAlert'),
          message: e?.message || t('saleFailedComplete'),
        });
      } finally {
        setIsProcessing(false);
      }
    };

    return (
      <View style={{ flex: 1 }}>
      <ScrollView
        ref={checkoutScrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 14 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
        scrollEnabled={chargeScrollEnabled}>
        {/* Header — Payment · Bill · n items */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {!isWideScreen && (
            <Pressable
              onPress={() => setIsCheckoutDrawerOpen(false)}
              hitSlop={8}
              accessibilityLabel={t('custBack')}
              accessibilityRole="button"
              style={({ pressed }) => ({ padding: 4, opacity: pressed ? 0.6 : 1 })}>
              <Ionicons
                name={language === 'ur' ? 'arrow-forward' : 'arrow-back'}
                size={22}
                color="#059669"
              />
            </Pressable>
          )}
          <Text style={{ fontSize: 17, fontWeight: '800', color: theme.text }}>
            {`${t('salePaymentWord')} · ${t('saleBillWord')} · ${totalItemsCount} ${totalItemsCount === 1 ? t('saleItemOne') : t('saleItemsMany')}`}
          </Text>
        </View>

        {/* Counter Beech Mein card (user pick, design C) — Cash section on
            top, the dark counter strip with the typed amount in the middle,
            Udhaar section below with the customer picker living INSIDE it.
            Notes are denomination piles; one note flies at a time. */}
        <View
          style={{
            backgroundColor: theme.card,
            borderColor: theme.border,
            borderWidth: 1,
            borderRadius: 26,
            overflow: 'hidden',
          }}>
          {/* Head band — the total lives here, never re-typed */}
          <View style={{ backgroundColor: '#065F46', paddingVertical: 13, paddingHorizontal: 16 }}>
            <Text
              style={{
                textAlign: 'center',
                fontSize: 12,
                fontWeight: '800',
                letterSpacing: 2.5,
                color: '#E7C873',
              }}>
              {t('salePaymentBand')}
            </Text>
            <Text
              style={{
                textAlign: 'center',
                color: '#FFFFFF',
                fontSize: 16,
                fontWeight: '800',
                marginTop: 3,
                fontVariant: ['tabular-nums'],
              }}>
              {`${t('saleTotalBillPre')} ${sym} ${total.toLocaleString()}`}
            </Text>
            {parsedDiscount > 0 && (
              <Text style={{ textAlign: 'center', fontSize: 12, color: 'rgba(255,255,255,0.75)', marginTop: 2 }}>
                {`${t('saleDiscountAppliedPre')} ${sym} ${parsedDiscount.toLocaleString()}`}
              </Text>
            )}
          </View>

          {/* Card body — the flight overlay positions itself over this view */}
          <View style={{ padding: 14, gap: 12, position: 'relative' }}>
            {/* CASH section */}
            <View
              onLayout={(e) => setCashSectPos({ x: e.nativeEvent.layout.x, y: e.nativeEvent.layout.y })}
              style={{
                backgroundColor: settings.darkMode ? 'rgba(5,150,105,0.10)' : '#F0FDF6',
                borderColor: settings.darkMode ? 'rgba(5,150,105,0.45)' : '#A7F3D0',
                borderWidth: 1.5,
                borderRadius: 16,
                padding: 12,
              }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <Text style={{ fontSize: 12.5, fontWeight: '800', letterSpacing: 1.4, color: settings.darkMode ? '#34D399' : '#065F46' }}>
                  {t('saleReceivedCashBand')}
                </Text>
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: theme.textMuted, fontVariant: ['tabular-nums'] }}>
                  {cashPileTarget.length} {cashPileTarget.length === 1 ? t('saleNoteOne') : t('saleNoteMany')}
                </Text>
              </View>
              <Text style={{ fontSize: 20, fontWeight: '800', color: theme.text, marginTop: 3, fontVariant: ['tabular-nums'] }}>
                {sym} {cashPart.toLocaleString()}
              </Text>
              <View
                onLayout={(e) => setCashRowPos({ x: e.nativeEvent.layout.x, y: e.nativeEvent.layout.y })}
                style={{ flexDirection: 'row', gap: NOTE_GAP, marginTop: 9, minHeight: NOTE_H }}>
                {renderPile(dispNotes.cash, NOTE_GREEN)}
              </View>
            </View>

            {/* COUNTER card — white (user design 2026-12-06): no steppers;
                a bold premium slider under the amount adjusts the pay.
                Nothing outside this card was changed. The teaching
                mission's step-5 spotlight refs THIS card, so the amount
                input and the slider are both inside the hole — the user
                can type the amount or drag, whichever they prefer. */}
            <View ref={sliderRef} style={{ backgroundColor: '#FFFFFF', borderRadius: 18, padding: 14, gap: 7, borderWidth: 1.5, borderColor: '#E9E4D2', shadowColor: '#14201B', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 }}>
              <Text style={{ textAlign: 'center', fontSize: 12.5, fontWeight: '800', letterSpacing: 1.6, color: '#5C6B61' }}>
                {t('saleHowMuchReceived')}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 4, borderBottomWidth: 3, borderBottomColor: '#059669', paddingHorizontal: 6, paddingBottom: 2, alignSelf: 'center' }}>
                <Text style={{ color: '#14201B', fontSize: 20, fontWeight: '800' }}>{sym}</Text>
                <TextInput
                  style={{
                    minWidth: 0,
                    width: 148,
                    fontSize: 34,
                    fontWeight: '800',
                    color: '#14201B',
                    fontVariant: ['tabular-nums'],
                    textAlign: 'center',
                    padding: 0,
                  }}
                  keyboardType="numeric"
                  value={payText !== null ? payText : pay.toLocaleString()}
                  onFocus={() => {
                    setAmountBusy(true);
                    setPayText(pay === 0 ? '' : String(pay));
                  }}
                  onChangeText={(txt) => {
                    const digits = txt.replace(/[^0-9]/g, '');
                    setPayText(digits);
                    setPayAmt(digits === '' ? 0 : parseInt(digits, 10));
                  }}
                  onBlur={() => {
                    setAmountBusy(false);
                    setPayText(null);
                  }}
                  onSubmitEditing={() => {
                    setAmountBusy(false);
                    Keyboard.dismiss();
                  }}
                  selectTextOnFocus
                  // @ts-ignore web-only: stop the focus outline overflowing the card
                  outlineStyle="none"
                />
              </View>
              {/* Bold premium slider — drag or tap to set the amount */}
              <View
                onLayout={(e) => setStripBarWidth(e.nativeEvent.layout.width)}
                onStartShouldSetResponder={() => true}
                onResponderGrant={(e) => {
                  setChargeScrollEnabled(false);
                  setAmountBusy(true);
                  setPayFromStripX(e.nativeEvent.locationX);
                }}
                onResponderMove={(e) => setPayFromStripX(e.nativeEvent.locationX)}
                onResponderRelease={(e) => {
                  setPayFromStripX(e.nativeEvent.locationX);
                  setChargeScrollEnabled(true);
                  setAmountBusy(false);
                }}
                onResponderTerminate={() => {
                  setChargeScrollEnabled(true);
                  setAmountBusy(false);
                }}
                style={{ height: 44, justifyContent: 'center', position: 'relative' }}>
                <View pointerEvents="none" style={{ height: 12, borderRadius: 6, backgroundColor: '#E9E4D2', marginHorizontal: 17 }} />
                {total > 0 && (
                  <LinearGradient
                    pointerEvents="none"
                    colors={['#059669', '#10B981']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={{ position: 'absolute', top: 16, left: 17, height: 12, borderRadius: 6, width: Math.max(12, sliderPct * Math.max(0, stripBarWidth - 34)) }}
                  />
                )}
                {total > 0 && (
                  <View
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      top: 5,
                      left: sliderPct * Math.max(0, stripBarWidth - 34),
                      width: 34,
                      height: 34,
                      borderRadius: 17,
                      backgroundColor: '#FFFFFF',
                      borderWidth: 3.5,
                      borderColor: '#059669',
                      alignItems: 'center',
                      justifyContent: 'center',
                      shadowColor: '#000',
                      shadowOpacity: 0.25,
                      shadowRadius: 5,
                      shadowOffset: { width: 0, height: 2 },
                      elevation: 4,
                    }}>
                    <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: '#059669' }} />
                  </View>
                )}
              </View>
              {wapasi > 0 && (
                <View
                  style={{
                    alignSelf: 'center',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 7,
                    borderWidth: 1.5,
                    borderColor: '#D97706',
                    backgroundColor: 'rgba(217,119,6,0.10)',
                    borderRadius: 999,
                    paddingHorizontal: 14,
                    paddingVertical: 6,
                  }}>
                  <Ionicons name="checkmark-circle" size={16} color="#B45309" />
                  <Text style={{ color: '#92400E', fontSize: 13.5, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
                    {`${t('saleChangeDuePre')} ${sym} ${wapasi.toLocaleString()}`}
                  </Text>
                </View>
              )}
              {udhaarPart === 0 && total > 0 ? (
                <Text style={{ textAlign: 'center', fontSize: 13.5, fontWeight: '800', color: '#047857' }}>
                  {t('saleFullCashNoUdhaar')}
                </Text>
              ) : cashPart === 0 && total > 0 ? (
                <Text style={{ textAlign: 'center', fontSize: 13.5, fontWeight: '800', color: '#B45309' }}>
                  {t('saleFullUdhaarNoneReceived')}
                </Text>
              ) : total > 0 ? (
                <Text style={{ textAlign: 'center', fontSize: 12.5, fontWeight: '600', color: theme.textMuted, fontVariant: ['tabular-nums'] }}>
                  {sym} {cashPart.toLocaleString()} {t('cash')} · {sym} {udhaarPart.toLocaleString()} {t('saleUdhaarWord')}
                </Text>
              ) : null}
            </View>

            {/* UDHAAR section — the customer picker lives inside this section */}
            <View
              ref={udhaarSectRef}
              onLayout={(e) => setUdhaarSectPos({ x: e.nativeEvent.layout.x, y: e.nativeEvent.layout.y })}
              style={{
                backgroundColor: settings.darkMode ? 'rgba(217,119,6,0.10)' : '#FFF7E0',
                borderColor: settings.darkMode ? 'rgba(217,119,6,0.45)' : '#FDE68A',
                borderWidth: 1.5,
                borderRadius: 16,
                padding: 12,
              }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <Text style={{ fontSize: 12.5, fontWeight: '800', letterSpacing: 1.4, color: settings.darkMode ? '#FBBF24' : '#92400E' }}>
                  {t('saleUdhaarBand')}
                </Text>
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: theme.textMuted, fontVariant: ['tabular-nums'] }}>
                  {udhaarPileTarget.length} {udhaarPileTarget.length === 1 ? t('saleNoteOne') : t('saleNoteMany')}
                </Text>
              </View>
              <Text style={{ fontSize: 20, fontWeight: '800', color: theme.text, marginTop: 3, fontVariant: ['tabular-nums'] }}>
                {sym} {udhaarPart.toLocaleString()}
              </Text>
              <View
                onLayout={(e) => setUdhaarRowPos({ x: e.nativeEvent.layout.x, y: e.nativeEvent.layout.y })}
                style={{ flexDirection: 'row', gap: NOTE_GAP, marginTop: 9, minHeight: NOTE_H }}>
                {renderPile(dispNotes.udhaar, NOTE_GOLD)}
              </View>

              {/* Customer — appears inside the udhaar section, only when there
                  is an udhaar part. One-tap quick-pick for the last customer,
                  search + chips otherwise; collapses to one row once chosen. */}
              {udhaarPart > 0 && (
                <View style={{ marginTop: 12, borderTopWidth: 1, borderTopColor: settings.darkMode ? 'rgba(217,119,6,0.35)' : '#FDE68A', paddingTop: 11, gap: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons name="person-outline" size={14} color={settings.darkMode ? '#FBBF24' : '#92400E'} />
                    <Text style={{ fontSize: 12.5, fontWeight: '800', letterSpacing: 0.8, color: settings.darkMode ? '#FBBF24' : '#92400E' }}>
                      {selectedKhataCustomer || customerName.trim()
                        ? t('saleUdhaarOnName')
                        : t('saleSelectCustomerUdhaarQ')}
                    </Text>
                  </View>

                  {selectedKhataCustomer ? (
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 12,
                        backgroundColor: settings.darkMode ? theme.surfaceSubtle : 'rgba(255,255,255,0.65)',
                        borderColor: theme.border,
                        borderWidth: 1,
                        borderRadius: 12,
                        padding: 10,
                      }}>
                      <View
                        style={{
                          width: 42,
                          height: 42,
                          borderRadius: 21,
                          backgroundColor: '#D97706',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}>
                        <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '800' }}>
                          {selectedKhataCustomer.name
                            .trim()
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((w) => w.charAt(0).toUpperCase())
                            .join('')}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 15, fontWeight: '700', color: theme.text }} numberOfLines={1}>
                          {selectedKhataCustomer.name}
                        </Text>
                        <Text style={{ fontSize: 12, color: theme.textMuted, fontVariant: ['tabular-nums'] }}>
                          {`${t('salePrevBaqiPre')} ${sym} ${(selectedKhataCustomer.totalDebt || 0).toLocaleString()} ${t('saleNewBaqiMid')} ${sym} ${((selectedKhataCustomer.totalDebt || 0) + udhaarPart).toLocaleString()}`}
                        </Text>
                      </View>
                      <Pressable onPress={handleClearSelectedCustomer} hitSlop={8}>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#059669', textDecorationLine: 'underline' }}>
                          {t('saleChangeCustomer')}
                        </Text>
                      </Pressable>
                    </View>
                  ) : !isAddingNewCustomer && customerName.trim().length > 0 ? (
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 12,
                        backgroundColor: settings.darkMode ? theme.surfaceSubtle : 'rgba(255,255,255,0.65)',
                        borderColor: theme.border,
                        borderWidth: 1,
                        borderRadius: 12,
                        padding: 10,
                      }}>
                      <View
                        style={{
                          width: 42,
                          height: 42,
                          borderRadius: 21,
                          backgroundColor: '#D97706',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}>
                        <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '800' }}>
                          {customerName.trim().charAt(0).toUpperCase()}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 15, fontWeight: '700', color: theme.text }} numberOfLines={1}>
                          {customerName.trim()}
                        </Text>
                        {customerPhone.trim().length > 0 && (
                          <Text style={{ fontSize: 12, color: theme.textMuted, fontVariant: ['tabular-nums'] }}>
                            {customerPhone.trim()}
                          </Text>
                        )}
                      </View>
                      <Pressable onPress={handleClearSelectedCustomer} hitSlop={8}>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#059669', textDecorationLine: 'underline' }}>
                          {t('saleChangeCustomer')}
                        </Text>
                      </Pressable>
                    </View>
                  ) : isAddingNewCustomer ? (
                    <View style={{ gap: 8 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: theme.primary }}>
                          {t('saleNewCustomer')}
                        </Text>
                        <Pressable onPress={() => setIsAddingNewCustomer(false)} hitSlop={8}>
                          <Text style={{ fontSize: 12, color: theme.textMuted }}>
                            {t('saleSearchWord')}
                          </Text>
                        </Pressable>
                      </View>
                      <TextInput
                        style={[styles.formInput, { backgroundColor: theme.card, color: theme.text, borderColor: theme.border }]}
                        placeholder={t('saleNameRequiredPh')}
                        placeholderTextColor={theme.textMuted}
                        value={customerName}
                        onChangeText={setCustomerName}
                        autoFocus
                        returnKeyType="next"
                        onFocus={() => setCustFieldFocus('name')}
                        onBlur={() =>
                          setCustFieldFocus((f) => (f === 'name' ? null : f))
                        }
                        onSubmitEditing={() => customerPhoneRef.current?.focus()}
                      />
                      <TextInput
                        ref={customerPhoneRef}
                        style={[styles.formInput, { backgroundColor: theme.card, color: theme.text, borderColor: theme.border }]}
                        placeholder={t('salePhoneWhatsAppPh')}
                        placeholderTextColor={theme.textMuted}
                        keyboardType="phone-pad"
                        value={customerPhone}
                        onChangeText={setCustomerPhone}
                        returnKeyType="done"
                        onFocus={() => setCustFieldFocus('phone')}
                        onBlur={() =>
                          setCustFieldFocus((f) => (f === 'phone' ? null : f))
                        }
                        onSubmitEditing={() => Keyboard.dismiss()}
                      />
                    </View>
                  ) : (
                    <View style={{ gap: 8 }}>
                      {recentKhataCustomers.length > 0 && customerSearchQuery.trim().length === 0 && (
                        <Pressable
                          onPress={() => handleSelectKhataCustomer(recentKhataCustomers[0])}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 10,
                            backgroundColor: '#D97706',
                            borderRadius: 12,
                            paddingVertical: 9,
                            paddingHorizontal: 12,
                          }}>
                          <Ionicons name="flash" size={15} color="#FFFFFF" />
                          <Text style={{ flex: 1, color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' }} numberOfLines={1}>
                            {recentKhataCustomers[0].name}
                            {recentKhataCustomers[0].totalDebt > 0
                              ? ` · ${t('saleBakiWord')} ${sym} ${recentKhataCustomers[0].totalDebt.toLocaleString()}`
                              : ''}
                          </Text>
                          <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>
                            {t('saleSelectOneTap')}
                          </Text>
                        </Pressable>
                      )}
                      <View style={[styles.customerSearchWrap, { backgroundColor: theme.card, borderColor: theme.border }]}>
                        <Ionicons name="search-outline" size={16} color={theme.textMuted} />
                        <TextInput
                          style={[styles.customerSearchInput, { color: theme.text }]}
                          placeholder={t('saleSearchNamePhonePh')}
                          placeholderTextColor={theme.textMuted}
                          value={customerSearchQuery}
                          onChangeText={setCustomerSearchQuery}
                        />
                        {customerSearchQuery.length > 0 && (
                          <Pressable onPress={() => setCustomerSearchQuery('')} style={{ padding: 4 }}>
                            <Ionicons name="close-circle" size={16} color={theme.textMuted} />
                          </Pressable>
                        )}
                      </View>
                      {customerSearchQuery.trim().length > 0 ? (
                        <View style={[styles.suggestionsList, { backgroundColor: theme.card, borderColor: theme.border }]}>
                          {matchingKhataCustomers.map((cust) => (
                            <Pressable
                              key={cust.id}
                              onPress={() => handleSelectKhataCustomer(cust)}
                              style={[styles.suggestionRow, { borderBottomColor: theme.border }]}>
                              <View style={{ flex: 1 }}>
                                <Text style={[styles.suggestionName, { color: theme.text }]}>{cust.name}</Text>
                                <Text style={[styles.suggestionPhone, { color: theme.textMuted }]}>
                                  {cust.phone || t('saleNoPhone')}
                                </Text>
                              </View>
                              {cust.totalDebt > 0 && (
                                <Text style={{ fontSize: 12, fontWeight: '700', color: theme.danger }}>
                                  {sym}
                                  {cust.totalDebt}
                                </Text>
                              )}
                            </Pressable>
                          ))}
                          <Pressable
                            onPress={() => handleStartNewCustomer(customerSearchQuery.trim())}
                            style={[styles.createCustomerRow, { backgroundColor: theme.primaryLight }]}>
                            <Ionicons name="person-add" size={15} color={theme.primary} />
                            <Text style={[styles.createCustomerRowText, { color: theme.primary }]}>
                              {`${t('saleAddCustomerPre')} "${customerSearchQuery.trim()}"`}
                            </Text>
                          </Pressable>
                        </View>
                      ) : (
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          nestedScrollEnabled
                          contentContainerStyle={styles.khataChipsContent}>
                          <Pressable
                            onPress={() => handleStartNewCustomer('')}
                            style={[styles.khataChip, { backgroundColor: theme.primary, borderColor: theme.primary }]}>
                            <Ionicons name="person-add" size={13} color="#FFFFFF" />
                            <Text style={[styles.khataChipName, { color: '#FFFFFF', fontWeight: '700' }]}>
                              {t('salePlusNew')}
                            </Text>
                          </Pressable>
                          {recentKhataCustomers
                            .filter((cust) => cust.id !== recentKhataCustomers[0]?.id)
                            .map((cust) => (
                              <Pressable
                                key={cust.id}
                                onPress={() => handleSelectKhataCustomer(cust)}
                                style={[styles.khataChip, { backgroundColor: theme.card, borderColor: theme.border }]}>
                                <Text style={[styles.khataChipName, { color: theme.text }]}>{cust.name}</Text>
                                {cust.totalDebt > 0 && (
                                  <Text style={{ fontSize: 11.5, color: theme.danger, fontWeight: '700' }}>
                                    {sym}
                                    {cust.totalDebt}
                                  </Text>
                                )}
                              </Pressable>
                            ))}
                        </ScrollView>
                      )}
                    </View>
                  )}
                </View>
              )}
            </View>

            {/* Presets */}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[
                { label: t('saleFullCashLabel'), value: total, active: pay === total && total > 0 },
                { label: t('saleHalfHalfLabel'), value: Math.round(total / 2 / 10) * 10, active: total > 0 && pay === Math.round(total / 2 / 10) * 10 && pay !== total && pay !== 0 },
                { label: t('saleFullUdhaarLabel'), value: 0, active: pay === 0 && total > 0 },
              ].map((p) => (
                <Pressable
                  key={p.label}
                  onPress={() => {
                    setPayAmt(p.value);
                    setPayText(null);
                  }}
                  style={{
                    flex: 1,
                    borderWidth: 1.5,
                    borderColor: p.active ? '#059669' : theme.border,
                    backgroundColor: p.active ? (settings.darkMode ? 'rgba(5,150,105,0.15)' : '#ECFDF5') : theme.card,
                    borderRadius: 999,
                    paddingVertical: 8,
                    alignItems: 'center',
                  }}>
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: p.active ? '#059669' : theme.text }}>{p.label}</Text>
                </Pressable>
              ))}
            </View>

            {/* The one flying note — only ever one in the air */}
            {flight && flightGeom && (
              <Animated.View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: flightGeom.startX,
                  top: flightGeom.startY,
                  width: NOTE_W,
                  height: NOTE_H,
                  zIndex: 50,
                  transform: [{ translateX: flightTX }, { translateY: flightTY }],
                }}>
                <View
                  style={{
                    flex: 1,
                    borderRadius: 7,
                    backgroundColor: '#0A1912',
                    shadowColor: '#000',
                    shadowOpacity: 0.3,
                    shadowRadius: 6,
                    shadowOffset: { width: 0, height: 3 },
                    elevation: 6,
                  }}>
                  <View style={{ flex: 1, borderRadius: 7, overflow: 'hidden' }}>
                    <Image
                      source={flight.from === 'cash' ? NOTE_GREEN : NOTE_GOLD}
                      style={{ width: '100%', height: '100%' }}
                      resizeMode="cover"
                    />
                    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(10,25,18,0.82)', paddingVertical: 2 }}>
                      <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800', textAlign: 'center', fontVariant: ['tabular-nums'] }}>
                        {sym} {flight.denom.toLocaleString()}
                      </Text>
                    </View>
                  </View>
                </View>
              </Animated.View>
            )}
          </View>
        </View>

        {/* Online — quiet line */}
        <Pressable
          onPress={() => completeCharge('online', total)}
          disabled={cart.length === 0 || isProcessing}
          style={{ alignItems: 'center', paddingVertical: 0 }}>
          <Text style={{ fontSize: 12.5, color: theme.textMuted, textDecorationLine: 'underline' }}>
            {t('saleOnlineReceivedQ')}
          </Text>
        </Pressable>

        {/* Discount — compact, optional */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            backgroundColor: theme.surfaceSubtle,
            borderColor: theme.border,
            borderWidth: 1,
            borderRadius: 12,
            paddingHorizontal: 12,
            paddingVertical: 8,
          }}>
          <Ionicons name="pricetag-outline" size={15} color={theme.textMuted} />
          <Text style={{ fontSize: 13, fontWeight: '600', color: theme.textMuted, flex: 1 }}>
            {t('saleDiscountOptional')}
          </Text>
          <TextInput
            style={{
              width: 84,
              backgroundColor: theme.card,
              borderColor: theme.border,
              borderWidth: 1,
              borderRadius: 8,
              paddingHorizontal: 8,
              paddingVertical: 6,
              fontSize: 14,
              fontWeight: '700',
              color: theme.text,
              textAlign: 'center',
            }}
            placeholder="0"
            placeholderTextColor={theme.textMuted}
            keyboardType="numeric"
            value={discount}
            onChangeText={setDiscount}
          />
          <Pressable
            onPress={() => setDiscountType(discountType === 'percent' ? 'fixed' : 'percent')}
            style={{ borderWidth: 1, borderColor: theme.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: theme.card }}>
            <Text style={{ fontSize: 13, fontWeight: '800', color: theme.primary }}>
              {discountType === 'percent' ? '%' : sym}
            </Text>
          </Pressable>
        </View>

        {/* Confirm — the button spells the outcome */}
        <Pressable
          ref={confirmBtnRef}
          onPress={() => completeCharge(udhaarPart > 0 ? 'udhaar' : 'cash', pay)}
          disabled={!canConfirm}
          style={{
            backgroundColor: canConfirm ? '#065F46' : theme.border,
            borderRadius: 16,
            paddingVertical: 14,
            alignItems: 'center',
            gap: 2,
          }}>
          <Text style={{ color: '#FFFFFF', fontSize: 17, fontWeight: '800', letterSpacing: 0.5 }}>
            {isProcessing ? t('saleSaving') : t('saleCompleteCaps')}
          </Text>
          <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 12, fontVariant: ['tabular-nums'] }}>
            {wapasi > 0
              ? `${t('saleFullCashLabel')} · ${t('saleChangeWord')} ${sym} ${wapasi.toLocaleString()}`
              : udhaarPart === 0
              ? `${sym} ${total.toLocaleString()} ${t('cash')}`
              : `${sym} ${cashPart.toLocaleString()} ${t('cash')} + ${sym} ${udhaarPart.toLocaleString()} ${t('saleUdhaarWord')}${custName ? ` · ${custName}` : ''}`}
          </Text>
        </Pressable>
        {udhaarPart > 0 && !hasCustomer && (
          <Text style={{ textAlign: 'center', fontSize: 12, color: '#DC2626', fontWeight: '600' }}>
            {t('saleSelectCustomerFirstUdhaar')}
          </Text>
        )}
      </ScrollView>
      {/* First-bill mission, steps 5-7 (payment side) — rendered here so
          the overlay lives in the same tree as the checkout modal on
          phones and the side panel on wide screens. */}
      {missionVisible && missionStep >= 5 && (
        <CoachMark
          targetRef={missionStep === 5 ? sliderRef : missionStep === 6 ? udhaarSectRef : confirmBtnRef}
          stepTag={`${t('teachBillTag')} · ${missionStep - 1}/6`}
          title={
            missionStep === 5
              ? t('teachBillSliderT')
              : missionStep === 6
                ? t('teachBillCustT')
                : t('teachBillConfirmT')
          }
          body={
            missionStep === 5
              ? t('teachBillSliderB')
              : missionStep === 6
                ? t('teachBillCustB')
                : t('teachBillConfirmB')
          }
          kind="action"
          tapLine={t('teachTapGlowing')}
          nextLabel={t('teachNext')}
          skipLabel={t('teachSkip')}
          stepIndex={missionStep - 1}
          totalSteps={6}
          onSkip={skipMission}
        />
      )}
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={[
        styles.container,
        {
          backgroundColor:
            shellMode === 'bill' && !isBarcodeScannerActive ? nbPal.bg : theme.background,
        },
      ]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {!isModal && !isBarcodeScannerActive && shellMode !== 'bill' && (
        <SubScreenHeader
          title={t('saleNewBillTitle')}
          subtitle={`${products.length} ${products.length === 1 ? t('saleItemOne') : t('saleItemsMany')}`}
          onBack={() => setActiveTab('dashboard')}
          rightElement={
            <Pressable
              onPress={() => {
                setEditingProduct(null);
                setIsAddProductOpen(true);
              }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel={t('saleAddNewProductA11y')}
              style={({ pressed }) => [
                styles.headerAddProductBtn,
                { backgroundColor: theme.primary },
                pressed && { opacity: 0.82, transform: [{ scale: 0.96 }] },
              ]}>
              <Ionicons name="add" size={18} color="#FFFFFF" />
              <Text style={styles.headerAddProductBtnText}>
                {t('saleNewItem')}
              </Text>
            </Pressable>
          }
        />
      )}
      {isModal && (
        <View style={[styles.modalTopHeader, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
          <Pressable
            onPress={onClose}
            accessibilityLabel={t('cancel')}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.modalCloseBtn,
              pressed && { opacity: 0.7 },
            ]}>
            <Ionicons name="close" size={24} color={theme.text} />
          </Pressable>
          <View style={styles.modalHeaderTitleWrap}>
            <Ionicons name="cart" size={20} color={theme.primary} />
            <Text style={[styles.modalHeaderTitle, { color: theme.text }]}>
              {t('sale')}
            </Text>
          </View>
          <Pressable
            onPress={onClose}
            style={({ pressed }) => [
              styles.modalDoneBtn,
              { backgroundColor: theme.primaryLight },
              pressed && { opacity: 0.7 },
            ]}>
            <Text style={[styles.modalDoneBtnText, { color: theme.primary }]}>
              {t('saleDone')}
            </Text>
          </Pressable>
        </View>
      )}
      <View style={styles.mainLayout}>
        {/* ================= Counter Section ================= */}
        <View
          style={styles.catalogSection}
          onLayout={(e) => setCounterAreaHeight(e.nativeEvent.layout.height)}>
          {SHOW_PAD_TOGGLE && !isBarcodeScannerActive && (
            <View style={styles.shellStrip}>
              <View style={[styles.shellModeToggle, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <Pressable
                  onPress={() => setShellMode('bill')}
                  accessibilityRole="button"
                  accessibilityLabel={t('saleBillViewA11y')}
                  style={[
                    styles.shellModeBtn,
                    shellMode === 'bill' && { backgroundColor: settings.darkMode ? 'rgba(5,150,105,0.25)' : '#E7F6EF' },
                  ]}>
                  <Ionicons name="receipt-outline" size={14} color={shellMode === 'bill' ? theme.primary : theme.textMuted} />
                  <Text style={[styles.shellModeBtnText, { color: shellMode === 'bill' ? theme.primary : theme.textMuted }]}>
                    {t('saleBillTab')}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setShellMode('pad')}
                  accessibilityRole="button"
                  accessibilityLabel={t('saleQuickPadViewA11y')}
                  style={[
                    styles.shellModeBtn,
                    shellMode === 'pad' && { backgroundColor: settings.darkMode ? 'rgba(5,150,105,0.25)' : '#E7F6EF' },
                  ]}>
                  <Ionicons name="calculator-outline" size={14} color={shellMode === 'pad' ? theme.primary : theme.textMuted} />
                  <Text style={[styles.shellModeBtnText, { color: shellMode === 'pad' ? theme.primary : theme.textMuted }]}>
                    {t('saleQuickPadTab')}
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
          {isBarcodeScannerActive ? (
            <SaleBarcodeScannerSection
              onClose={() => setIsBarcodeScannerActive(false)}
              onAddToCart={(p, q) => addToCart(p, q || 1)}
              onUpdateQuantity={updateQuantity}
              onRemoveFromCart={removeFromCart}
              cart={cart}
              grandTotal={grandTotal}
              totalItemsCount={totalItemsCount}
              onOpenCurrentBill={openCheckoutDrawer}
              onHoldCart={handleHoldCart}
              onClearCart={clearCart}
              onAddNewProductWithBarcode={(barcode) => {
                setEditingProduct({
                  id: '',
                  name: '',
                  price: 0,
                  stock: 50,
                  category: 'Others',
                  unit: 'piece',
                  barcode,
                  createdAt: Date.now(),
                  updatedAt: Date.now(),
                });
                setIsAddProductOpen(true);
              }}
            />
          ) : shellMode === 'bill' ? (
            renderBillShell()
          ) : (
              <QuickBillPad
                cart={cart}
                cartTotal={subtotal}
                products={products}
                entry={calcEntry}
                onChangeEntry={setCalcEntry}
                onAddAmount={handleAddQuickAmount}
                onAddProduct={(prod) => addToCart(prod, 1)}
                onUpdateQuantity={updateQuantity}
                onRemoveCartItem={removeFromCart}
                onInstantCash={handleInstantCashFromPad}
                onStartUdhaar={handleStartUdhaarFromPad}
                onOpenScanner={() => setIsBarcodeScannerActive(true)}
                onOpenFullCatalog={() => setIsItemsSidebarOpen(true)}
                onOpenCart={() => setIsCheckoutDrawerOpen(true)}
                onClearAll={clearCart}
                isProcessing={isProcessing}
              />
          )}
        </View>

        {/* ================= Wide Screen Dedicated Checkout Panel ================= */}
        {isWideScreen && (
          <View style={[styles.sideCheckoutPanel, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            {renderCheckoutContent()}
          </View>
        )}
      </View>

      {/* ================= Mobile Checkout Bottom Sheet Modal ================= */}
      {!isWideScreen && (
        <Modal
          visible={isCheckoutDrawerOpen}
          animationType="slide"
          onRequestClose={() => setIsCheckoutDrawerOpen(false)}>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <View
              style={[
                styles.mobileModalContainer,
                {
                  backgroundColor: theme.surface,
                  paddingTop: insets.top > 0 ? insets.top : Platform.OS === 'ios' ? 16 : 8,
                },
                Platform.OS === 'android' && keyboardHeight > 0 && {
                  paddingBottom: keyboardHeight,
                },
              ]}>
              {renderCheckoutContent()}
            </View>
          </KeyboardAvoidingView>
        </Modal>
      )}


      {/* Right Slide-Over Items Sidebar */}
      <ItemsSidebarDrawer
        visible={isItemsSidebarOpen}
        products={products}
        cart={cart}
        billTotal={grandTotal}
        onAddProduct={(prod) => addToCart(prod, 1)}
        onUpdateQuantity={updateQuantity}
        onOpenScanner={() => setIsBarcodeScannerActive(true)}
        onClose={() => setIsItemsSidebarOpen(false)}
      />

      {/* Focused, Ultra-Simple Udhaar Bottom Sheet */}
      <UdhaarQuickSheet
        visible={isUdhaarSheetOpen}
        billTotal={grandTotal}
        customers={khata}
        isProcessing={isProcessing}
        onClose={() => setIsUdhaarSheetOpen(false)}
        onConfirm={handleConfirmUdhaarSheet}
      />

      {/* First-bill mission, steps 1-4 (bill side). Steps 5-7 render
          inside the checkout content itself so they sit above the
          checkout modal / beside the wide panel. */}
      {missionVisible && missionStep >= 1 && missionStep <= 4 && (
        <CoachMark
          targetRef={
            missionStep === 1
              ? emptyAddRef
              : missionStep === 2
                ? firstTileRef
                : missionStep === 3
                  ? billCardRef
                  : chargeBtnRef
          }
          stepTag={
            missionStep === 1
              ? t('teachItemTag')
              : `${t('teachBillTag')} · ${missionStep - 1}/6`
          }
          title={
            missionStep === 1
              ? t('teachBillAddItemT')
              : missionStep === 2
                ? t('teachBillItemT')
                : missionStep === 3
                  ? t('teachBillLookT')
                  : t('teachBillChargeT')
          }
          body={
            missionStep === 1
              ? t('teachBillAddItemB')
              : missionStep === 2
                ? t('teachBillItemB')
                : missionStep === 3
                  ? t('teachBillLookB')
                  : t('teachBillChargeB')
          }
          kind={missionStep === 3 ? 'look' : 'action'}
          tapLine={t('teachTapGlowing')}
          nextLabel={t('teachNext')}
          skipLabel={t('teachSkip')}
          stepIndex={missionStep === 1 ? undefined : missionStep - 1}
          totalSteps={missionStep === 1 ? undefined : 6}
          onNext={() => setMission(4)}
          onSkip={skipMission}
        />
      )}

      {/* Rush-Hour Counter: Held Carts Modal */}
      <HeldCartsModal
        visible={isHeldCartsModalOpen}
        onClose={() => setIsHeldCartsModalOpen(false)}
        heldCarts={heldCarts}
        onResumeCart={handleResumeCart}
        onDeleteHeldCart={handleDeleteHeldCart}
        onClearAllHeldCarts={handleClearAllHeldCarts}
      />

      {/* Rush-Hour Counter: Loose Goods Weight Modal */}
      <LooseWeightModal
        visible={isLooseModalOpen}
        onClose={() => {
          setIsLooseModalOpen(false);
          setLooseModalProduct(null);
        }}
        product={looseModalProduct}
        initialQuantity={looseModalInitialQty}
        onApply={handleApplyLooseWeight}
      />

      {/* 1-Tap Quick Custom Item Modal */}
      <QuickItemModal
        visible={isQuickItemOpen}
        onClose={() => setIsQuickItemOpen(false)}
        onAddItem={handleAddQuickItem}
      />

      {/* ── Frictionless POS Held Cart Floating Toast with Instant Undo ── */}
      {heldCartToast && heldCartToast.visible && (
        <View
          style={[
            styles.heldToast,
            !isWideScreen && { top: 112, bottom: undefined },
            {
              backgroundColor: settings.darkMode ? '#78350F' : '#FEF3C7',
              borderColor: settings.darkMode ? '#F59E0B' : '#F59E0B',
            },
          ]}>
          <View style={styles.heldToastLeft}>
            <View style={[styles.heldToastIconBox, { backgroundColor: '#F59E0B' }]}>
              <Ionicons name="pause-circle" size={17} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                style={[
                  styles.heldToastTitle,
                  { color: settings.darkMode ? '#FDE68A' : '#92400E' },
                ]}
                numberOfLines={1}>
                {`${t('saleBillParkedPre')} (${heldCartToast.itemsCount} ${heldCartToast.itemsCount === 1 ? t('saleItemOne') : t('saleItemsMany')})`}
              </Text>
              <Text
                style={[
                  styles.heldToastSub,
                  { color: settings.darkMode ? '#FCD34D' : '#B45309' },
                ]}
                numberOfLines={1}>
                {t('saleReadyNextCustomer')}
              </Text>
            </View>
          </View>

          <View style={styles.heldToastActions}>
            <Pressable
              onPress={() => handleUndoHoldCart(heldCartToast.heldCart)}
              style={({ pressed }) => [
                styles.heldToastUndoBtn,
                { backgroundColor: '#F59E0B' },
                pressed && { opacity: 0.8 },
              ]}>
              <Ionicons name="arrow-undo" size={13} color="#FFFFFF" />
              <Text style={styles.heldToastUndoBtnText}>
                {t('saleUndo')}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setHeldCartToast(null)}
              hitSlop={8}
              style={{ padding: 4 }}>
              <Ionicons
                name="close"
                size={18}
                color={settings.darkMode ? '#FDE68A' : '#92400E'}
              />
            </Pressable>
          </View>
        </View>
      )}

      {/* ── Bill Saved sheet (Receipt Unfurl) — replaces the old success toast ── */}
      <BillSavedSheet
        sale={lastCompletedSale}
        visible={showSuccessToast && !!lastCompletedSale}
        onClose={() => {
          setShowSuccessToast(false);
          setLastCompletedSale(null);
        }}
        onUndo={handleUndoLastSale}
      />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  headerAddProductBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 18,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
  },
  headerAddProductBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  container: {
    flex: 1,
  },
  mainLayout: {
    flex: 1,
    flexDirection: 'row',
  },
  catalogSection: {
    flex: 1,
    position: 'relative',
  },
  topSection: {
    width: '100%',
    maxWidth: 720,
    marginHorizontal: 'auto',
    paddingHorizontal: Spacing.lg,
    paddingTop: 8,
    paddingBottom: 4,
    gap: 10,
  },
  collapsibleTopCards: {
    width: '100%',
    overflow: 'hidden',
    gap: 10,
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
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  titleSpacer: {
    flex: 1,
  },
  screenTitleText: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  countText: {
    fontSize: 14,
    fontWeight: '600',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionTile: {
    flex: 1,
    borderRadius: 18,
    borderCurve: 'continuous',
    padding: 12,
    gap: 2,
    minHeight: 86,
    justifyContent: 'flex-end',
  },
  actionIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  actionTileTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  actionTileSub: {
    color: 'rgba(255, 255, 255, 0.82)',
    fontSize: 12,
    fontWeight: '500',
  },
  catalogItemsWrap: {
    flex: 1,
    width: '100%',
    maxWidth: 720,
    marginHorizontal: 'auto',
    paddingHorizontal: Spacing.md,
    paddingTop: 4,
  },
  gridHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
    paddingTop: 4,
  },
  showingText: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  viewToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    padding: 2,
    gap: 2,
  },
  viewToggleBtn: {
    width: 28,
    height: 28,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickItemBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    ...Shadows.sm,
  },
  quickItemBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  iconSquareBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryScroll: {
    maxHeight: 36,
  },
  categoryScrollContent: {
    gap: 6,
    alignItems: 'center',
  },


  categoryPill: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
    borderWidth: 1.5,
  },
  categoryPillText: {
    fontSize: 12,
  },
  catalogScroll: {
    flex: 1,
  },
  catalogScrollContent: {
    flexGrow: 1,
    paddingBottom: Spacing.xl,
  },
  catalogGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: Spacing.xl,
  },
  gridCard: {
    borderRadius: 14,
    borderCurve: 'continuous',
    padding: 10,
    justifyContent: 'space-between',
    minHeight: 98,
    position: 'relative',
    overflow: 'hidden',
  },
  listRowOnBill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    paddingVertical: 10,
    paddingHorizontal: 10,
    gap: 10,
    minHeight: 64,
  },
  listOnBillInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  listOnBillMeta: {
    fontSize: 12,
    fontWeight: '600',
  },
  gridCardOnBill: {
    borderRadius: 14,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    padding: 10,
    gap: 8,
    minHeight: 98,
    justifyContent: 'space-between',
  },
  gridOnBillTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  gridOnBillPrice: {
    fontSize: 12,
    fontWeight: '800',
    marginTop: 2,
  },
  gridOnBillActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  gridOnBillLine: {
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  qtyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: BorderRadius.full,
    padding: 3,
    gap: 2,
    flexShrink: 0,
  },
  qtyPillBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyPillBtnPlus: {},
  qtyPillCount: {
    minWidth: 28,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyPillCountText: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  stockTag: {
    position: 'absolute',
    top: 6,
    right: 6,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: BorderRadius.full,
    zIndex: 1,
  },
  stockTagText: {
    fontSize: 9,
    fontWeight: '700',
  },
  gridCardTop: {
    flexDirection: 'row',
    gap: 7,
    alignItems: 'center',
    paddingRight: 28,
  },
  gridThumb: {
    width: 36,
    height: 36,
    borderRadius: 8,
  },
  gridThumbFallback: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  gridTextContainer: {
    flex: 1,
  },
  gridName: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    lineHeight: 16,
  },
  gridCategory: {
    fontSize: 10,
    marginTop: 1,
  },
  gridCardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  gridPrice: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  cardAddBtn: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.full,
  },
  cardAddBtnText: {
    fontSize: 10,
    fontWeight: '700',
  },
  // List View Styles
  catalogList: {
    gap: 8,
    paddingBottom: Spacing.xl,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 10,
    minHeight: 64,
    gap: 8,
    borderRadius: 14,
    borderCurve: 'continuous',
    overflow: 'hidden',
    position: 'relative',
  },
  listThumbOuter: {
    width: 42,
    height: 42,
    position: 'relative',
  },
  listThumbWrap: {
    width: 42,
    height: 42,
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  listRowNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  listThumb: {
    width: '100%',
    height: '100%',
  },
  listThumbFallback: {
    width: 42,
    height: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listRowContent: {
    flex: 1,
    gap: 4,
    justifyContent: 'center',
  },
  listRowName: {
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  listRowBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'wrap',
  },
  listCategoryBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
  },
  listCategoryText: {
    fontSize: 10,
    fontWeight: '600',
  },
  listStockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
  },
  listStockText: {
    fontSize: 10,
    fontWeight: '700',
  },
  listRowMeta: {
    fontSize: 11,
    marginTop: 1,
  },
  listRowRight: {
    flexDirection: 'column',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
  },
  listRowPrice: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  listAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
  },
  listAddBtnText: {
    fontSize: 11,
    fontWeight: '800',
  },

  // Bottom Thumb-Zone Active POS Bill Bar
  topActiveBillCard: {
    marginHorizontal: Spacing.md,
    marginTop: 4,
    marginBottom: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  topBillMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  topBillBadgeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  topBillLiveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  topBillBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.1,
  },
  topBillCountText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  topBillControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  topBillHoldBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  topBillHoldText: {
    fontSize: 11,
    fontWeight: '700',
  },
  topBillCancelBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  topBillActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  topBillAmountPressable: {
    flex: 1,
    justifyContent: 'center',
  },
  topBillTotalLabel: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  topBillTotalValue: {
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  topBillCurrency: {
    fontSize: 13,
    fontWeight: '800',
  },
  topBillPayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: BorderRadius.full,
  },
  topBillPayBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },

  // Top Parked / Held Carts Banner
  topHeldBanner: {
    marginHorizontal: Spacing.md,
    marginTop: 8,
    marginBottom: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topHeldBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  topHeldBadge: {
    backgroundColor: '#F59E0B',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
  },
  topHeldBadgeCount: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  topHeldBannerText: {
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  topHeldResumePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  topHeldResumeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#D97706',
  },


  // Side Panel / Modal Drawer Shared
  sideCheckoutPanel: {
    width: 420,
    borderLeftWidth: 1,
    height: '100%',
    ...Shadows.lg,
  },
  mobileModalContainer: {
    flex: 1,
  },
  drawerHandle: {
    width: 38,
    height: 4.5,
    borderRadius: 3,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 4,
  },
  checkoutInner: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
  },
  drawerHeaderTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  drawerIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  drawerHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  clearBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  clearBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },

  closeDrawerBtn: {
    width: 32,
    height: 32,
    borderRadius: BorderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerScroll: {
    flex: 1,
  },
  drawerScrollContent: {
    padding: Spacing.md,
    gap: Spacing.md,
  },
  emptyDrawerBox: {
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyDrawerText: {
    fontSize: 12,
    textAlign: 'center',
  },
  itemsCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  cartItemsScroll: {
    width: '100%',
  },
  cartItemsScrollContent: {
    flexGrow: 0,
  },
  // ---- Concept 3 shell (Bill Always Visible) ----
  shellStrip: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 2,
  },
  shellModeToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    padding: 3,
    gap: 2,
  },
  shellModeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 9,
  },
  shellModeBtnText: { fontSize: 12.5, fontWeight: '700' },
  shellRoot: { flex: 1, minHeight: 0 },
  shellBillCard: {
    marginHorizontal: 14,
    marginTop: 6,
    borderRadius: 18,
    borderCurve: 'continuous',
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingTop: 10,
    paddingBottom: 8,
  },
  shellBillHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingBottom: 4,
  },
  shellBillTitle: { fontSize: 13, fontWeight: '800', letterSpacing: 0.4 },
  shellEmptyText: { fontSize: 13, fontWeight: '600', paddingHorizontal: 10, paddingVertical: 10 },
  // Bill zone shrunk (user order 2026-12-06): ~2 rows + a peek of the next,
  // so the items grid below gets the room. The list still scrolls internally.
  shellBillScroll: { maxHeight: 118, flexGrow: 0 },
  shellTotalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1.5,
    marginTop: 4,
    paddingTop: 8,
    paddingHorizontal: 10,
  },
  shellTotalLabel: { fontSize: 12, fontWeight: '800', letterSpacing: 0.5 },
  shellTotalValue: { fontSize: 21, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: -0.3 },
  shellItemsHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  shellScanBtn: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shellItemsScroll: { flex: 1, minHeight: 0, marginTop: 8 },
  shellItemsContent: { paddingHorizontal: 14, paddingBottom: 12 },
  shellAddWrap: { alignItems: 'center', paddingTop: 44, paddingBottom: 28 },
  shellAddCircle: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: '#E7F6EF',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shellAddTitle: { fontSize: 17, fontWeight: '800', marginTop: 14 },
  shellAddSub: { fontSize: 13, marginTop: 4 },
  shellGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  shellTileWrap: {
    width: Platform.select({ web: 'calc(25% - 6px)' as any, default: '23.6%' }),
  },
  shellTile: {
    borderRadius: 15,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 7,
    alignItems: 'center',
  },
  shellTileImgWrap: {
    width: '100%',
    height: 54,
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 5,
    position: 'relative',
  },
  shellTileImg: { width: '100%', height: '100%' },
  shellTileBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: '#059669',
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
  },
  shellTileBadgeText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800', fontVariant: ['tabular-nums'] },
  // alignSelf stretch: without it the name block shrink-wraps and long
  // 2-line names look left-aligned next to centred short names (render QA).
  shellTileName: { fontSize: 12.5, fontWeight: '700', textAlign: 'center', alignSelf: 'stretch' },
  shellTilePrice: { fontSize: 13.5, fontWeight: '800', fontVariant: ['tabular-nums'], marginTop: 1 },
  shellChargeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 12,
    marginTop: 8,
    marginBottom: 10,
    borderRadius: 20,
    borderCurve: 'continuous',
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 14,
    shadowColor: '#14201B',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 6,
  },
  shellBarTotal: { flex: 1 },
  shellBarTotalLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 0.4 },
  shellBarTotalValue: { fontSize: 20, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: -0.3 },
  shellChargeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderRadius: 14,
    paddingHorizontal: 20,
    paddingVertical: 13,
  },
  shellChargeText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  cartItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: Spacing.md,
  },
  scrollIndicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 6,
    borderTopWidth: 1,
  },
  scrollIndicatorText: {
    fontSize: 11,
    fontWeight: '600',
  },
  cartItemName: {
    fontSize: 15,
    fontWeight: '700',
  },
  cartItemPriceInfo: {
    fontSize: 12.5,
    marginTop: 2,
  },
  itemStepperWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  smallStepBtn: {
    width: 32,
    height: 32,
    minWidth: 32,
    minHeight: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallStepQtyBox: {
    minWidth: 36,
    height: 32,
    paddingHorizontal: 6,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallStepQty: {
    fontSize: 13,
    fontWeight: '800',
    minWidth: 22,
    textAlign: 'center',
  },
  trashBtn: {
    padding: 8,
    marginLeft: 2,
    minWidth: 32,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Payment Selection
  sectionBlock: {
    gap: 6,
  },
  sectionHeading: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  payMethodsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  payCard: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    position: 'relative',
  },
  payCardEmoji: {
    fontSize: 22,
    marginBottom: 2,
  },
  payCardLabel: {
    fontSize: 12,
    textAlign: 'center',
  },
  selectedCheckBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Context Panels
  contextPanel: {
    borderRadius: 14,
    borderWidth: 1,
    padding: Spacing.md,
    gap: 8,
  },
  contextLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  cashHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  denomScroll: {
    marginHorizontal: -Spacing.md,
  },
  denomScrollContent: {
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  denomBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    flexShrink: 0,
  },
  denomText: {
    fontSize: 12,
    fontWeight: '700',
  },
  cashInput: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    fontSize: 15,
    fontWeight: '700',
  },
  changeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  changeBannerLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  changeBannerAmount: {
    fontSize: 20,
    fontWeight: '900',
    marginTop: 2,
  },
  onlineProvidersRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
    marginTop: 6,
  },
  onlineProviderChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    flex: 1,
    minWidth: '45%',
    justifyContent: 'center',
  },
  onlineProviderText: {
    fontSize: 12,
  },
  inputFieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  validationHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
  },
  validationHintText: {
    fontSize: 11,
    fontWeight: '600',
    flex: 1,
  },
  exactBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  exactBadgeText: {
    fontSize: 12,
    fontWeight: '800',
  },

  // Khata chips & Customer Selector
  khataChipsScroll: {
    maxHeight: 38,
  },
  khataChipsContent: {
    gap: 6,
  },
  khataChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  khataChipName: {
    fontSize: 12,
    fontWeight: '600',
  },
  formInput: {
    height: 40,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    fontSize: 13,
  },
  selectedCustomerCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 12,
    gap: 10,
  },
  selectedCustomerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  customerAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customerAvatarText: {
    fontSize: 16,
    fontWeight: '800',
  },
  selectedCustomerName: {
    fontSize: 14,
    fontWeight: '800',
  },
  selectedCustomerPhone: {
    fontSize: 11,
    marginTop: 2,
  },
  customerChangeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  customerChangeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  balancePreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 8,
  },
  balancePreviewCol: {
    gap: 2,
  },
  balancePreviewLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
  balancePreviewVal: {
    fontSize: 12,
    fontWeight: '700',
  },
  customerSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    gap: 8,
  },
  customerSearchInput: {
    flex: 1,
    fontSize: 13,
    height: '100%',
  },
  suggestionsList: {
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  suggestionName: {
    fontSize: 13,
    fontWeight: '700',
  },
  suggestionPhone: {
    fontSize: 11,
    marginTop: 2,
  },
  suggestionBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  suggestionBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  createCustomerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  createCustomerRowText: {
    fontSize: 12,
    fontWeight: '700',
  },

  // Collapsible
  collapsibleWrap: {
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
  },
  collapsibleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  collapsibleTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  collapsibleTitle: {
    fontSize: 12,
    fontWeight: '600',
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  optionalContent: {
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    gap: 10,
  },
  inputSubgroup: {
    gap: 4,
  },
  inputSubLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  discountInputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  discShortcuts: {
    flexDirection: 'row',
    gap: 4,
  },
  discShortcutBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  discShortcutText: {
    fontSize: 12,
    fontWeight: '700',
  },

  // Always-visible discount row (W2-1 / W2-4)
  discountRow: {
    padding: Spacing.md,
    borderRadius: 14,
    borderWidth: 1,
    gap: 8,
  },
  discountRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  discountRowLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    flex: 1,
  },
  discountSavedBadge: {
    fontSize: 11,
    fontWeight: '800',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
  },
  discTypeToggle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discTypeToggleText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  discountInput: {
    flex: 1,
    height: 36,
  },

  sheetSectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  saleTypeBlock: {
    gap: 8,
  },
  saleTypeSeg: {
    flexDirection: 'row',
    gap: 10,
  },
  saleTypeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    minHeight: 64,
  },
  saleTypeIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saleTypeTextCol: {
    flex: 1,
    gap: 1,
  },
  saleTypeBtnText: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  saleTypeBtnSub: {
    fontSize: 11,
    fontWeight: '600',
  },
  optionalPhoneBlock: {
    gap: 8,
  },
  optionalPhoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    minHeight: 44,
  },
  optionalPhoneInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 10,
  },

  // Checkout Footer
  checkoutFooter: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderTopWidth: 1,
    ...Shadows.md,
  },
  footerSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  footerSummaryTitle: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  subtotalLine: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  grandTotalLine: {
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  completeSaleBtn: {
    width: '100%',
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    ...Shadows.md,
  },
  quickSplitRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
    marginBottom: 4,
  },
  quickSplitBtn: {
    flex: 1,
    minHeight: 54,
    borderRadius: 12,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 6,
    paddingVertical: 10,
  },
  quickSplitBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  amountReceivedCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 12,
    marginTop: 8,
  },
  amountReceivedLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  amountReceivedInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  currencyPrefix: {
    fontSize: 22,
    fontWeight: '900',
  },
  amountReceivedInput: {
    flex: 1,
    fontSize: 24,
    fontWeight: '900',
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  splitIndicatorPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  splitIndicatorText: {
    fontSize: 13,
    fontWeight: '600',
  },
  completeSaleBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 15,
    letterSpacing: 0.2,
    flexShrink: 1,
    textAlign: 'center',
  },

  // W1-3: Sale success toast
  successToast: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    marginBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  successToastLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  successToastText: {
    fontSize: 13,
    fontWeight: '700',
  },
  successToastBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: BorderRadius.md,
    minHeight: 32,
  },
  successToastBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },

  // Modal header for in-home sale window
  modalTopHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
    zIndex: 15,
  },
  modalCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalHeaderTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalHeaderTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  modalDoneBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.md,
  },
  modalDoneBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  catalogEmptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.xxl * 1.5,
    minHeight: 380,
  },
  catalogEmptyIconBox: {
    width: 90,
    height: 90,
    borderRadius: 45,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  catalogEmptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 6,
  },
  catalogEmptySub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 340,
    marginBottom: Spacing.xl,
  },
  catalogEmptyBtnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  catalogEmptyPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: BorderRadius.xl,
    ...Shadows.md,
  },
  catalogEmptyPrimaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  catalogEmptySecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
  },
  catalogEmptySecondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  holdCartHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
  },
  holdCartHeaderBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  smallScaleBtn: {
    width: 28,
    height: 28,
    borderRadius: BorderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 2,
  },
  heldPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  heldPillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  floatingHoldBtn: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.full,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    ...Shadows.md,
  },
  floatingHeldBar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    borderRadius: BorderRadius.xl,
    borderWidth: 1.5,
    ...Shadows.md,
  },
  floatingHeldTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  floatingHeldSub: {
    fontSize: 11,
    fontWeight: '600',
  },
  floatingHeldActionText: {
    fontSize: 13,
    fontWeight: '800',
  },
  cardScaleQuickBtn: {
    width: 28,
    height: 28,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  clearTenderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  smartTenderGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
    width: '100%',
    marginVertical: 4,
  },
  smartTenderCol: {
    width: '48.5%',
    position: 'relative',
  },
  smartTenderCard: {
    width: '100%',
    minHeight: 54,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    ...Shadows.sm,
  },
  smartTenderLabel: {
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
  },
  smartTenderSub: {
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  cashInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 50,
    borderRadius: 14,
    borderWidth: 1.5,
    overflow: 'hidden',
    marginTop: 4,
  },
  cashPrefixBox: {
    height: '100%',
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cashPrefixText: {
    fontSize: 14,
    fontWeight: '800',
  },
  cashInputText: {
    flex: 1,
    height: '100%',
    paddingHorizontal: 12,
    fontSize: 17,
    fontWeight: '800',
  },
  changeReturnHeroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#ECFDF5',
    borderColor: '#10B981',
    borderWidth: 2,
    borderRadius: 16,
    padding: 14,
    marginTop: 6,
    ...Shadows.sm,
  },
  changeReturnHeroIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#D1FAE5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  changeReturnHeroLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#065F46',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  changeReturnHeroAmount: {
    fontSize: 24,
    fontWeight: '900',
    color: '#047857',
    marginTop: 1,
  },
  exactPaymentHeroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 12,
    marginTop: 6,
  },
  exactPaymentHeroTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#15803D',
  },
  exactPaymentHeroSub: {
    fontSize: 11.5,
    fontWeight: '500',
    color: '#166534',
    marginTop: 1,
  },
  shortCashHeroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderColor: '#EF4444',
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 12,
    marginTop: 6,
  },
  shortCashHeroLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#991B1B',
    textTransform: 'uppercase',
  },
  shortCashHeroAmount: {
    fontSize: 16,
    fontWeight: '900',
    color: '#DC2626',
    marginTop: 1,
  },
  postSaleToast: {
    position: 'absolute',
    bottom: 24,
    left: 16,
    right: 16,
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.5,
    zIndex: 9999,
    ...Shadows.lg,
  },
  postSaleToastLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  postSaleCheckCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
  },
  postSaleToastTitle: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  postSaleToastSub: {
    color: '#D1FAE5',
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 1,
  },
  postSaleToastActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  toastActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
  },
  toastActionBtnText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
  },

  // Frictionless POS Parked Cart Toast
  heldToast: {
    position: 'absolute',
    bottom: 24,
    left: 16,
    right: 16,
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.5,
    zIndex: 9999,
    ...Shadows.lg,
  },
  heldToastLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  heldToastIconBox: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heldToastTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  heldToastSub: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 1,
  },
  heldToastActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  heldToastUndoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  heldToastUndoBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },


  // AI-02: Associative Basket Companion Intelligence
  companionPanel: {
    marginHorizontal: Spacing.md,
    marginTop: 6,
    marginBottom: 8,
    padding: 10,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
  },
  companionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  companionTitle: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  companionChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  companionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  companionChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  companionChipPrice: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  dockCompanionWrap: {
    borderBottomWidth: 1,
    paddingBottom: 2,
  },
  dockCompanionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
  },
  dockCompanionText: {
    fontSize: 11,
    fontWeight: '600',
  },

  // AI-03: Khata Customer Routine Basket
  usualBasketBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  usualBasketHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  usualBasketTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  addUsualBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#059669',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  addUsualBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  usualItemsChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  usualItemChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  modeSwitchWrap: {
    width: '100%',
    maxWidth: 640,
    marginHorizontal: 'auto',
    paddingHorizontal: Spacing.lg,
    paddingTop: 8,
    paddingBottom: 4,
  },
  modeSwitchTrack: {
    flexDirection: 'row',
    borderRadius: 16,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  modeSwitchBtn: {
    flex: 1,
    height: 38,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  modeSwitchText: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  usualItemChipText: {
    fontSize: 11,
    fontWeight: '600',
  },
});

// ——— New Bill v24 shell styles (values from newbill-colour-tiles.html) ———
const nbStyles = StyleSheet.create({
  root: { flex: 1, minHeight: 0, position: 'relative' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 12,
    paddingHorizontal: 14,
    paddingBottom: 4,
  },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 26, lineHeight: 30 },
  headerTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
    lineHeight: 25,
  },
  headerTitleUrdu: { lineHeight: 34 },
  customerChip: {
    maxWidth: 158,
    borderWidth: 1.5,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  customerChipText: { fontSize: 13, fontWeight: '700', lineHeight: 17 },
  customerChipTextUrdu: { lineHeight: 24 },
  clearBtn: { paddingVertical: 10, paddingHorizontal: 6 },
  clearText: { fontSize: 14, fontWeight: '700', lineHeight: 18 },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingRight: 20,
  },
  searchWrap: { flex: 1, paddingLeft: 20, paddingTop: 8, paddingBottom: 4, position: 'relative' },
  searchIcon: { position: 'absolute', left: 38, top: 23, zIndex: 1 },
  searchInput: {
    height: 50,
    borderRadius: 25,
    borderWidth: 2,
    paddingLeft: 48,
    paddingRight: 36,
    fontSize: 16,
  },
  searchClear: { position: 'absolute', right: 14, top: 24, zIndex: 1 },
  scanBtn: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: NB.emerald,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  viewToggle: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 3,
    gap: 2,
    marginTop: 4,
  },
  viewToggleBtn: {
    width: 46,
    height: 46,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleGridIcon: {
    width: 18,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 1.5,
  },
  toggleGridCell: { width: 5, height: 5, borderRadius: 1.2 },
  toggleRectIcon: {
    width: 18.5,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 1,
  },
  toggleRectCell: { width: 8.5, height: 5, borderRadius: 1 },
  gridScroll: { flex: 1 },
  gridContent: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 18 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  gridRect: { gap: 8 },
  emptyText: {
    width: '100%',
    textAlign: 'center',
    fontSize: 15,
    paddingVertical: 48,
  },
  emptyShopWrap: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  emptyShopCard: {
    width: '100%',
    maxWidth: 320,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
  },
  emptyEmblem: {
    width: 64,
    height: 64,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyAddTitle: {
    fontSize: 22,
    fontWeight: '800',
    lineHeight: 28,
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  emptyAddSub: {
    fontSize: 14,
    fontWeight: '400',
    marginTop: 6,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 280,
  },
  emptyActions: {
    alignItems: 'center',
    gap: 8,
    marginTop: 20,
  },
  emptyPrimaryBtn: {
    height: 40,
    paddingHorizontal: 18,
    borderRadius: 11,
    backgroundColor: NB.emerald,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowColor: '#059669',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  emptyPrimaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  emptySecondaryBtn: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  emptySecondaryBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'stretch',
    paddingTop: 10,
    paddingHorizontal: 18,
    paddingBottom: 18,
  },
  billPillShadow: {
    backgroundColor: '#0F172A',
    borderRadius: 999,
    shadowColor: 'rgba(15,23,42,0.35)',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 1,
    shadowRadius: 15,
    elevation: 10,
  },
  billPillPulseRing: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: 'rgba(5,150,105,0.75)',
  },
  billPill: {
    height: 62,
    borderRadius: 999,
    paddingHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    overflow: 'visible',
  },
  billPillIconWrap: { position: 'relative' },
  billPillIcon: { fontSize: 25, lineHeight: 30 },
  billPillBadgePos: {
    position: 'absolute',
    top: -12,
    right: -15,
  },
  billPillBadge: {
    backgroundColor: NB.emerald,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 5,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: NB.emerald,
    shadowOpacity: 0.5,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 3 },
    elevation: 5,
  },
  billPillBadgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800', lineHeight: 15 },
  billPillLabel: { fontSize: 15.5, fontWeight: '700', color: '#FFFFFF', lineHeight: 19 },
  chargeBtn: {
    flex: 1.5,
    height: 62,
    borderRadius: 999,
    backgroundColor: NB.emerald,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    shadowColor: '#0F172A',
    shadowOpacity: 0.22,
    shadowRadius: 13,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  chargeBtnDisabled: { backgroundColor: NB.chargeDisabledBg, shadowOpacity: 0, elevation: 0 },
  chargeText: { fontSize: 20, fontWeight: '800', color: '#FFFFFF', lineHeight: 25 },
  chargeTextDisabled: { color: NB.chargeDisabledText },
  coachHint: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 92,
    zIndex: 19,
    borderWidth: 1.5,
    borderRadius: 16,
    paddingVertical: 13,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#0F172A',
    shadowOpacity: 0.25,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 16 },
    elevation: 12,
  },
  coachText: { flex: 1, minWidth: 0, fontSize: 14.5, fontWeight: '700', lineHeight: 20 },
  coachClose: { padding: 6 },
  coachCloseText: { fontSize: 17, fontWeight: '800' },
  snackbar: {
    position: 'absolute',
    left: 18,
    right: 18,
    zIndex: 20,
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    shadowColor: '#0F172A',
    shadowOpacity: 0.4,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 16 },
    elevation: 14,
  },
  snackbarText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600', lineHeight: 19 },
  snackbarUndo: { paddingVertical: 6, paddingHorizontal: 4 },
  snackbarUndoText: { color: '#6EE7B7', fontSize: 15, fontWeight: '800', lineHeight: 19 },
  flyOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 60,
  },
});
