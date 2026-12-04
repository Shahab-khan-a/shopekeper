import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useShop } from '@/context/ShopContext';
import { ActiveTab } from '@/types';
import { Colors } from '@/constants/theme';

/**
 * BottomNav — premium floating tab bar (Calm Ring language).
 * Warm floating card, a soft emerald pill that springs behind the active tab,
 * and the money action — New Bill — raised in the centre on an emerald disc.
 * Tabs: Home · Products (low-stock badge) · New Bill · Khata · History.
 * Hidden on Settings (it has its own header) and during onboarding.
 */

interface TabConfig {
  key: ActiveTab;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}

const BAR_H = 66;

const tapHaptic = () => {
  try {
    Haptics.selectionAsync().catch(() => {});
  } catch {
    /* web / unsupported — silent */
  }
};

export const BottomNav: React.FC = () => {
  const { activeTab, setActiveTab, t, settings, lowStockProducts } = useShop();
  const darkMode = settings.darkMode;
  const theme = darkMode ? Colors.dark : Colors.light;

  const emerald = darkMode ? '#34D399' : '#059669';
  const muted = darkMode ? '#94A3B8' : '#7A8A81';
  const barBg = darkMode ? '#1E293B' : '#FFFFFF';
  const pillBg = darkMode ? 'rgba(52,211,153,0.16)' : '#ECFDF5';

  const tabs: TabConfig[] = useMemo(
    () => [
      { key: 'dashboard', label: t('home'), icon: 'grid-outline', activeIcon: 'grid' },
      { key: 'products', label: t('products'), icon: 'layers-outline', activeIcon: 'layers' },
      { key: 'sale', label: settings.language === 'ur' ? 'نیا بل' : 'New Bill', icon: 'receipt-outline', activeIcon: 'receipt' },
      { key: 'khata', label: t('khata'), icon: 'book-outline', activeIcon: 'book' },
      { key: 'history', label: t('history'), icon: 'time-outline', activeIcon: 'time' },
    ],
    [t, settings.language]
  );

  const activeIndex = tabs.findIndex((tab) => tab.key === activeTab);
  const [barW, setBarW] = useState(0);
  const tabW = barW > 0 ? barW / tabs.length : 0;

  // Sliding active pill
  const pillX = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (tabW === 0) return;
    Animated.spring(pillX, {
      toValue: Math.max(0, activeIndex) * tabW,
      useNativeDriver: true,
      stiffness: 320,
      damping: 30,
      mass: 0.8,
    }).start();
  }, [activeIndex, tabW, pillX]);

  // Centre disc press + active pulse
  const discScale = useRef(new Animated.Value(1)).current;
  const pulseDisc = () => {
    Animated.sequence([
      Animated.timing(discScale, { toValue: 0.92, duration: 90, useNativeDriver: true }),
      Animated.spring(discScale, { toValue: 1, useNativeDriver: true, stiffness: 300, damping: 16 }),
    ]).start();
  };

  // Low-stock badge pop when the count changes
  const badgeScale = useRef(new Animated.Value(1)).current;
  const lowCount = lowStockProducts.length;
  useEffect(() => {
    if (lowCount === 0) return;
    badgeScale.setValue(0.4);
    Animated.spring(badgeScale, { toValue: 1, useNativeDriver: true, stiffness: 380, damping: 15 }).start();
  }, [lowCount, badgeScale]);

  if (activeTab === 'settings') return null;

  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w > 0 && w !== barW) setBarW(w);
  };

  return (
    <View style={[styles.wrapper, { backgroundColor: theme.background }]}>
      <View
        style={[
          styles.bar,
          {
            backgroundColor: barBg,
            borderColor: darkMode ? '#334155' : '#E9E5D6',
          },
        ]}
        onLayout={onLayout}
      >
        {/* Sliding active pill (not under the raised centre disc) */}
        {barW > 0 && activeIndex >= 0 && tabs[activeIndex].key !== 'sale' && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.pill,
              { width: tabW - 14, backgroundColor: pillBg, transform: [{ translateX: pillX }] },
            ]}
          />
        )}

        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;

          if (tab.key === 'sale') {
            return (
              <View key={tab.key} style={styles.tabSlot}>
                <Pressable
                  onPress={() => {
                    tapHaptic();
                    pulseDisc();
                    setActiveTab('sale');
                  }}
                  accessibilityLabel={tab.label}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isActive }}
                >
                  <Animated.View style={{ transform: [{ scale: discScale }] }}>
                    <LinearGradient
                      colors={darkMode ? ['#34D399', '#059669'] : ['#10B981', '#047857']}
                      style={[styles.disc, isActive && styles.discActive]}
                    >
                      <Ionicons name="receipt" size={25} color="#FFFFFF" />
                    </LinearGradient>
                  </Animated.View>
                </Pressable>
                <Text
                  numberOfLines={1}
                  style={[styles.centreLabel, { color: isActive ? emerald : muted }]}
                >
                  {tab.label}
                </Text>
              </View>
            );
          }

          return (
            <Pressable
              key={tab.key}
              style={styles.tabSlot}
              onPress={() => {
                tapHaptic();
                setActiveTab(tab.key);
              }}
              accessibilityLabel={tab.label}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
            >
              <View style={styles.iconWrap}>
                <Ionicons
                  name={isActive ? tab.activeIcon : tab.icon}
                  size={22}
                  color={isActive ? emerald : muted}
                />
                {tab.key === 'products' && lowCount > 0 && (
                  <Animated.View
                    style={[styles.badge, { transform: [{ scale: badgeScale }] }]}
                  >
                    <Text style={styles.badgeText}>{lowCount > 9 ? '9+' : lowCount}</Text>
                  </Animated.View>
                )}
              </View>
              <Text
                numberOfLines={1}
                style={[
                  styles.tabLabel,
                  { color: isActive ? emerald : muted, fontWeight: isActive ? '800' : '600' },
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 10,
  },
  bar: {
    width: '100%',
    maxWidth: 680,
    height: BAR_H,
    borderRadius: 26,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'stretch',
    position: 'relative',
    ...Platform.select({
      web: { boxShadow: '0 10px 28px rgba(20,32,27,0.13), 0 2px 6px rgba(20,32,27,0.08)' },
      default: {
        shadowColor: '#14201B',
        shadowOpacity: 0.14,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 8 },
        elevation: 10,
      },
    }),
  },
  pill: {
    position: 'absolute',
    top: 7,
    left: 7,
    height: BAR_H - 14,
    borderRadius: 18,
  },
  tabSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  iconWrap: { position: 'relative', alignItems: 'center', justifyContent: 'center' },
  tabLabel: { fontSize: 10.5, letterSpacing: 0.1 },
  badge: {
    position: 'absolute',
    top: -6,
    right: -11,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  badgeText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '800', fontVariant: ['tabular-nums'] },
  disc: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -24,
    borderWidth: 3,
    borderColor: 'transparent',
    ...Platform.select({
      web: { boxShadow: '0 8px 18px rgba(5,150,105,0.38)' },
      default: {
        shadowColor: '#059669',
        shadowOpacity: 0.38,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 6 },
        elevation: 8,
      },
    }),
  },
  discActive: { borderColor: '#F5C542' },
  centreLabel: { fontSize: 10.5, fontWeight: '800', marginTop: 3, letterSpacing: 0.1 },
});
