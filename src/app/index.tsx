import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, StatusBar, ActivityIndicator, Text, Image, Platform, BackHandler } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useShop } from '@/context/ShopContext';
import { ShopHeader } from '@/components/ShopHeader';
import { BottomNav } from '@/components/BottomNav';
import { ProductModal } from '@/components/ProductModal';
import { ReceiptModal } from '@/components/ReceiptModal';
import { AuthModal } from '@/components/AuthModal';
import { EditShopModal } from '@/components/EditShopModal';
import { DashboardScreen } from '@/screens/DashboardScreen';
import { SaleScreen } from '@/screens/SaleScreen';
import { ProductsScreen } from '@/screens/ProductsScreen';
import { HistoryScreen } from '@/screens/HistoryScreen';
import { KhataScreen } from '@/screens/KhataScreen';
import { SettingsScreen } from '@/screens/SettingsScreen';
import { OnboardingScreen } from '@/screens/OnboardingScreen';
import { ONBOARDING_FLAG } from '@/utils/onboardingGate';
import { Colors, Shadows } from '@/constants/theme';
import { AlertModal } from '@/components/ui';
import { trackEvent, trackScreenView } from '@/services/telemetryService';

const bucketCount = (n: number) =>
  n === 0 ? '0' : n <= 5 ? '1_5' : n <= 20 ? '6_20' : n <= 100 ? '21_100' : '100_plus';

export default function App() {
  const {
    activeTab,
    setActiveTab,
    settings,
    products,
    sales,
    khata,
    isAddProductOpen,
    setIsAddProductOpen,
    editingProduct,
    setEditingProduct,
    activeReceipt,
    setActiveReceipt,
    isAuthModalOpen,
    setIsAuthModalOpen,
    isEditShopOpen,
    setIsEditShopOpen,
    isLoaded,
    alertConfig,
    hideAlert,
    t,
  } = useShop();

  const theme = settings.darkMode ? Colors.dark : Colors.light;

  const [onboarded, setOnboarded] = useState<boolean | null>(null);
  const snapshotTrackedRef = useRef(false);

  // Restore first-run language/welcome screen while keeping in-app CoachMark tours disabled.
  useEffect(() => {
    AsyncStorage.getItem(ONBOARDING_FLAG)
      .then((v) => setOnboarded(v === '1'))
      .catch(() => setOnboarded(true));
  }, []);

  // Track tab screen views once store data and first-run flow are complete.
  useEffect(() => {
    if (!isLoaded || !onboarded) return;
    trackScreenView(activeTab);
  }, [activeTab, isLoaded, onboarded]);

  // Capture a once-per-session anonymized store readiness snapshot so churn
  // analysis separates empty-store bounces from active shopkeepers.
  useEffect(() => {
    if (!isLoaded || !onboarded || snapshotTrackedRef.current) return;
    snapshotTrackedRef.current = true;
    trackEvent('session_store_snapshot', {
      products_bucket: bucketCount(products.length),
      sales_bucket: bucketCount(sales.length),
      customers_bucket: bucketCount(khata.length),
      is_empty_store: products.length === 0 && sales.length === 0,
    });
  }, [isLoaded, onboarded, products.length, sales.length, khata.length]);

  // Global Android Hardware Back Button Stack Management
  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const onHardwareBack = () => {
      // 1. Dismiss topmost Alert dialog if active
      if (alertConfig) {
        hideAlert();
        return true;
      }
      // 2. Dismiss Receipt modal if active
      if (activeReceipt) {
        setActiveReceipt(null);
        return true;
      }
      // 3. Dismiss Product Add/Edit modal if active
      if (isAddProductOpen) {
        setIsAddProductOpen(false);
        setEditingProduct(null);
        return true;
      }
      // 4. Dismiss Auth modal if active
      if (isAuthModalOpen) {
        setIsAuthModalOpen(false);
        return true;
      }
      // 5. Dismiss Edit Shop profile modal if active
      if (isEditShopOpen) {
        setIsEditShopOpen(false);
        return true;
      }
      // 6. Navigation Stack: If in Sale, Products, History, or Khata, back navigates to Dashboard
      // (SettingsScreen has its own dedicated handler to prompt if store form is dirty)
      if (activeTab !== 'dashboard' && activeTab !== 'settings') {
        setActiveTab('dashboard');
        return true;
      }

      // If already on Dashboard with no modals open, allow default Android back action (exit)
      return false;
    };

    const sub = BackHandler.addEventListener('hardwareBackPress', onHardwareBack);
    return () => sub.remove();
  }, [
    alertConfig,
    activeReceipt,
    isAddProductOpen,
    isAuthModalOpen,
    isEditShopOpen,
    activeTab,
    hideAlert,
    setActiveReceipt,
    setIsAddProductOpen,
    setEditingProduct,
    setIsAuthModalOpen,
    setIsEditShopOpen,
    setActiveTab,
  ]);

  const renderActiveScreen = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardScreen />;
      case 'sale':
        return <SaleScreen />;
      case 'products':
        return <ProductsScreen />;
      case 'history':
        return <HistoryScreen />;
      case 'khata':
        return <KhataScreen />;
      case 'settings':
        return <SettingsScreen />;
      default:
        return <DashboardScreen />;
    }
  };

  const renderContent = () => {
    // 1. Initial Local Database Loading Splash (only waits for local SQLite/IndexedDB, <100ms)
    if (!isLoaded || onboarded === null) {
      return (
        <SafeAreaView style={[styles.loadingContainer, { backgroundColor: '#FFFFFF' }]}>
          <StatusBar
            barStyle="dark-content"
            backgroundColor="#FFFFFF"
          />
          <View style={styles.loadingLogoOuter}>
            <Image
              source={require('@/../assets/images/mainLogoImage.png')}
              style={styles.loadingLogoImg}
              resizeMode="cover"
            />
          </View>
          <Text style={[styles.loadingTitle, { color: '#0F172A' }]}>{t('appLoadingTitle')}</Text>
          <ActivityIndicator size="large" color="#059669" style={{ marginTop: 20 }} />
          <Text style={[styles.loadingSub, { color: '#64748B' }]}>
            {t('appLoadingStore')}
          </Text>
        </SafeAreaView>
      );
    }

    // 1b. First-run welcome / language screen
    if (!onboarded) {
      return (
        <View style={{ flex: 1, backgroundColor: '#F7F4EC' }}>
          <StatusBar barStyle="dark-content" backgroundColor="#F7F4EC" />
          <OnboardingScreen onDone={() => setOnboarded(true)} />
        </View>
      );
    }

    const isSettingsScreen = activeTab === 'settings';
    const topCanvasBg = isSettingsScreen ? theme.heroBg : theme.background;
    const statusBarStyle = isSettingsScreen
      ? 'light-content'
      : settings.darkMode
        ? 'light-content'
        : 'dark-content';

    // 2. Immediately open Main Store App (No startup auth barrier)
    return (
      <SafeAreaView
        edges={['top', 'bottom', 'left', 'right']}
        style={[styles.rootSafeArea, { backgroundColor: topCanvasBg }]}>
        <StatusBar barStyle={statusBarStyle} backgroundColor={topCanvasBg} />
        <View style={[styles.appContainer, { backgroundColor: theme.background }]}>
          {/* Home Hub top header — sub-screens provide their own explicit Back header */}
          {activeTab === 'dashboard' && <ShopHeader />}

          {/* Dynamic Screen Component */}
          <View style={styles.screenWrapper}>{renderActiveScreen()}</View>

          {/* Premium floating bottom tab bar (hidden on Settings) */}
          <BottomNav />

          {/* Global Product Add / Edit Modal */}
          <ProductModal
            visible={isAddProductOpen}
            productToEdit={editingProduct}
            onClose={() => {
              setIsAddProductOpen(false);
              setEditingProduct(null);
            }}
          />

          {/* Global Thermal Receipt Modal */}
          <ReceiptModal
            sale={activeReceipt}
            visible={!!activeReceipt}
            onClose={() => setActiveReceipt(null)}
          />

          {/* Global Google Authentication & Cloud Sync Modal */}
          <AuthModal
            visible={isAuthModalOpen}
            onClose={() => setIsAuthModalOpen(false)}
          />

          {/* Global Quick Edit Shop Name & Profile Modal */}
          <EditShopModal
            visible={isEditShopOpen}
            onClose={() => setIsEditShopOpen(false)}
          />
        </View>
      </SafeAreaView>
    );
  };

  return (
    <>
      {renderContent()}
      <AlertModal
        visible={!!alertConfig}
        type={alertConfig?.type}
        title={alertConfig?.title || ''}
        message={alertConfig?.message}
        buttons={alertConfig?.buttons}
        onClose={hideAlert}
      />
    </>
  );
}

const styles = StyleSheet.create({
  rootSafeArea: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingLogoOuter: {
    width: 92,
    height: 92,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.08)',
    ...Shadows.md,
  },
  loadingLogoImg: {
    width: 90,
    height: 90,
    borderRadius: 20,
  },
  loadingTitle: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginTop: 18,
  },
  loadingTitleUrdu: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 4,
    opacity: 0.7,
  },
  loadingSub: {
    fontSize: 13,
    marginTop: 6,
  },
  appContainer: {
    flex: 1,
    flexDirection: 'column',
    height: '100%',
    width: '100%',
  },
  screenWrapper: {
    flex: 1,
    overflow: 'hidden',
  },
});
