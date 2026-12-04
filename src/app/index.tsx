import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, StatusBar, ActivityIndicator, Text, Image, Platform, BackHandler, Animated } from 'react-native';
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
import { ONBOARDING_FLAG, subscribeOnboardingRestart } from '@/utils/onboardingGate';
import { Colors, Shadows } from '@/constants/theme';
import { AlertModal } from '@/components/ui';

export default function App() {
  const {
    activeTab,
    setActiveTab,
    settings,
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
  } = useShop();

  const theme = settings.darkMode ? Colors.dark : Colors.light;

  // First-run onboarding (redesign): null = still checking the flag.
  const [onboarded, setOnboarded] = useState<boolean | null>(null);
  const [justOnboarded, setJustOnboarded] = useState(false);
  const toastOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    AsyncStorage.getItem(ONBOARDING_FLAG)
      .then((v) => setOnboarded(v === '1'))
      .catch(() => setOnboarded(true)); // never trap a user behind a storage error
  }, []);

  // Home screen's "Restart Setup" button reopens onboarding through the gate.
  useEffect(() => {
    return subscribeOnboardingRestart(() => {
      setJustOnboarded(false);
      setOnboarded(false);
    });
  }, []);

  // "Setup complete" toast on the first Home landing after onboarding.
  useEffect(() => {
    if (!justOnboarded) return;
    Animated.timing(toastOpacity, { toValue: 1, duration: 250, useNativeDriver: true }).start();
    const timer = setTimeout(() => {
      Animated.timing(toastOpacity, { toValue: 0, duration: 350, useNativeDriver: true }).start(() =>
        setJustOnboarded(false)
      );
    }, 4000);
    return () => clearTimeout(timer);
  }, [justOnboarded, toastOpacity]);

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
              resizeMode="contain"
            />
          </View>
          <Text style={[styles.loadingTitle, { color: '#0F172A' }]}>Offline POS Cash Register</Text>
          <ActivityIndicator size="large" color="#059669" style={{ marginTop: 20 }} />
          <Text style={[styles.loadingSub, { color: '#64748B' }]}>
            Loading your store...
          </Text>
        </SafeAreaView>
      );
    }

    // 1b. First run: onboarding (Welcome → Your Shop → Your Way In) ends at Home.
    if (!onboarded) {
      return (
        <View style={{ flex: 1, backgroundColor: '#F7F4EC' }}>
          <StatusBar barStyle="dark-content" backgroundColor="#F7F4EC" />
          <OnboardingScreen
            onDone={() => {
              setOnboarded(true);
              setJustOnboarded(true);
            }}
          />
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

          {/* One-time toast: onboarding finished, landed on Home */}
          {justOnboarded && (
            <Animated.View pointerEvents="none" style={[styles.setupToast, { opacity: toastOpacity }]}>
              <Text style={styles.setupToastText}>
                {settings.language === 'ur' ? '✓  سیٹ اپ مکمل — دکان تیار ہے' : '✓  Setup complete — dukaan tayyar hai'}
              </Text>
            </Animated.View>
          )}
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
  setupToast: {
    position: 'absolute',
    top: 14,
    alignSelf: 'center',
    backgroundColor: '#065F46',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 11,
    ...Shadows.md,
    zIndex: 50,
  },
  setupToastText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
