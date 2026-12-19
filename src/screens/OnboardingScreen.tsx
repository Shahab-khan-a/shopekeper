import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Animated, BackHandler, Easing, Image, ImageSourcePropType,
  KeyboardAvoidingView, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import Reanimated, {
  Easing as REasing,
  interpolate,
  interpolateColor,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useShop } from '@/context/ShopContext';
import { Parchi } from '@/components/Parchi';
import { ONBOARDING_FLAG } from '@/utils/onboardingGate';
import { setTelemetryUserProperties, trackEvent, trackScreenView } from '@/services/telemetryService';
import { APP_CANVAS_LIGHT } from '@/constants/theme';
import type { Language } from '@/constants/translations';

const HERO_WELCOME_IMAGE = require('../../assets/images/welcome-pos-hero.png');
const ACTIVE_FRESH_IMAGE = require('../../assets/images/active-fresh-badge.png');
const ACTIVE_DEMO_IMAGE = require('../../assets/images/active-demo-badge.png');
const LANG_ICON_EN = require('../../assets/images/lang-en.png');
const LANG_ICON_UR = require('../../assets/images/lang-ur.png');
const LANG_ICON_ROMAN = require('../../assets/images/lang-roman.png');

/** Onboarding palette aligned with shared app canvas (cool clean mist, zero yellow tint). */
const C = {
  paper: APP_CANVAS_LIGHT, ink: '#0F172A', muted: '#64748B', emerald: '#059669',
  emeraldDark: '#065F46', deepInk: '#04362A', gold: '#F5B841', cardBorder: '#E2E8F0',
  white: '#FFFFFF', goldTint: '#FEF3C7', goldText: '#92400E', mint: '#A7F3D0',
  heroDim: '#D1FAE5', selTint: '#ECFDF5',
};

/**
 * Every onboarding string in BOTH app languages. Selecting اردو on the
 * Welcome page re-renders the whole flow in Urdu immediately — the toggle
 * must be visible, not just a saved setting.
 */
const STR = {
  en: {
    heroPill: 'OFFLINE POS • RECEIPT • CREDIT',
    greeting: 'Welcome!',
    tag: 'Your smart shop companion — billing,\ncredit book & stock, all in one place.',
    langLabel: 'Choose language',
    cta1: 'Get Started', fine1: 'Set up your shop first, add an account later.',
    trustOffline: '100% Offline', trustOfflineSub: 'Works smoothly without internet',
    trustData: 'Data on device', trustDataSub: 'Private and saved on your phone',
    trustSignup: 'No sign-up', trustSignupSub: 'Open the app and start billing',
    s1Eyebrow: 'SHOP PROFILE',
    s1Title: 'Set up your shop',
    s1Sub: 'Shown on every printed bill and WhatsApp receipt you share.',
    s1DetailsLabel: 'Business details',
    shopName: 'Shop name', shopPh: 'e.g. Khan General Store',
    yourName: 'Your name', yourPh: 'e.g. Ahmed',
    optionalTag: 'Optional',
    shopType: 'Shop type',
    receiptLabel: 'Live receipt preview', receiptDefaultShop: 'Your Shop Name',
    billWord: 'Bill', thanks: 'Thank you', thanksGuest: 'Thank you for visiting!', bhai: '', customer: 'Customer',
    cta2: 'Continue', skip: 'Skip for now',
    s2Title: 'Set up your shop, your way',
    s2Sub: 'Two ways to start — switch anytime in Settings.',
    ribbon: 'RECOMMENDED',
    cardFreshTitle: 'Start fresh',
    cardFreshBody: 'Begin with an empty shop and add your own items your way.',
    cardFreshFooter: ['Type items', 'Scan barcode', 'Add photos'],
    cardDemoTitle: 'Explore demo data',
    cardDemoBody: 'Try a ready-made demo shop first to explore the app. Switch to your real shop anytime.',
    cardDemoFooter: ['20+ bills', 'Credit book', 'Full stock'],
    ctaDemo: 'Open Demo Shop', ctaStart: 'Start My Shop',
    fine3: 'Setup finishes here — create your first bill at the counter whenever you are ready.',
  },
  ur: {
    heroPill: 'آف لائن پی او ایس • رسید • کھاتہ',
    greeting: 'السلام علیکم!',
    tag: 'آپ کی دکان، اب اسمارٹ — بلنگ،\nکھاتہ اور اسٹاک، ایک ہی جگہ۔',
    langLabel: 'زبان منتخب کریں',
    cta1: 'شروع کریں', fine1: 'پہلے دکان، اکاؤنٹ بعد میں۔',
    trustOffline: '100% آف لائن', trustOfflineSub: 'انٹرنیٹ کے بغیر بھی کام کرے',
    trustData: 'ڈیٹا فون میں', trustDataSub: 'محفوظ اور صرف آپ کے فون پر',
    trustSignup: 'کوئی سائن اپ نہیں', trustSignupSub: 'فوری بل بنانا شروع کریں',
    s1Eyebrow: 'دکان کی تفصیل',
    s1Title: 'اپنی دکان سیٹ کریں',
    s1Sub: 'یہ نام آپ کے ہر بل اور واٹس ایپ رسید پر نمایاں نظر آئے گا۔',
    s1DetailsLabel: 'کاروبار کی معلومات',
    shopName: 'دکان کا نام', shopPh: 'مثلاً خان جنرل اسٹور',
    yourName: 'آپ کا نام', yourPh: 'مثلاً احمد',
    optionalTag: 'اختیاری',
    shopType: 'دکان کی قسم',
    receiptLabel: 'رسید کا لائیو نمونہ', receiptDefaultShop: 'آپ کی دکان کا نام',
    billWord: 'بل', thanks: 'شکریہ', thanksGuest: 'تشریف آوری کا شکریہ!', bhai: 'بھائی', customer: 'گاہک',
    cta2: 'آگے بڑھیں', skip: 'ابھی چھوڑ دیں',
    s2Title: 'اپنی دکان، اپنے طریقے سے',
    s2Sub: 'دو راستے — دونوں بعد میں بھی بدلے جا سکتے ہیں، سیٹنگز میں کبھی بھی۔',
    ribbon: 'تجویز کردہ',
    cardFreshTitle: 'نئے سرے سے شروع کریں',
    cardFreshBody: 'خالی دکان سے شروع کریں — اپنے آئٹمز اپنے طریقے سے ڈالیں۔',
    cardFreshFooter: ['ٹائپ کریں', 'اسکین کریں', 'فوٹو لیں'],
    cardDemoTitle: 'ڈیمو ڈیٹا دیکھیں',
    cardDemoBody: 'ایک تیار ڈیمو دکان پہلے سیکھنے کے لیے۔ ایک ٹیپ میں اپنی اصلی دکان پر سوئچ کریں۔',
    cardDemoFooter: ['20 بل', 'کھاتہ بک', 'مکمل اسٹاک'],
    ctaDemo: 'ڈیمو دکان کھولیں', ctaStart: 'اپنی دکان شروع کریں',
    fine3: 'آن بورڈنگ یہیں ختم — پہلا بل کاؤنٹر پر بنے گا، جب آپ چاہیں۔',
  },
  roman: {
    heroPill: 'OFFLINE POS • RECEIPT • KHATA',
    greeting: 'Assalam-o-Alaikum!',
    tag: 'Aapki dukaan, ab smart — billing,\nkhata aur stock, ek hi jagah.',
    langLabel: 'Zabaan chunein',
    cta1: 'Shuru Karein',
    fine1: 'Pehle dukaan, account baad mein.',
    trustOffline: '100% Offline',
    trustOfflineSub: 'Bina internet bhi aasani se chale',
    trustData: 'Data phone mein',
    trustDataSub: 'Mehfooz aur sirf aapke phone par',
    trustSignup: 'Koi sign-up nahi',
    trustSignupSub: 'Foran pehla bill banayein',
    s1Eyebrow: 'DUKAAN PROFILE',
    s1Title: 'Apni dukaan set karein',
    s1Sub: 'Ye naam aapke har bill aur WhatsApp receipt ke upar likha aayega.',
    s1DetailsLabel: 'Karobar ki tafseel',
    shopName: 'Dukaan ka naam',
    shopPh: 'masalan Khan General Store',
    yourName: 'Aapka naam',
    yourPh: 'masalan Ahmed',
    optionalTag: 'Optional',
    shopType: 'Dukaan ki qisam',
    receiptLabel: 'Receipt ka live preview',
    receiptDefaultShop: 'Aapki Dukaan',
    billWord: 'Bill',
    thanks: 'Shukriya',
    thanksGuest: 'Khush aamdeed! Shukriya',
    bhai: 'Bhai',
    customer: 'Customer',
    cta2: 'Aage Barhein',
    skip: 'Abhi skip karein',
    s2Title: 'Apni dukaan, apne tareeqe se',
    s2Sub: 'Do raaste — dono changeable hain, Settings mein kabhi bhi.',
    ribbon: 'RECOMMENDED',
    cardFreshTitle: 'Fresh shuru karein',
    cardFreshBody: 'Khali dukaan se shuru karein — apne items apne tareeqe se daalein.',
    cardFreshFooter: ['Type karein', 'Scan karein', 'Photo lein'],
    cardDemoTitle: 'Demo data dekhein',
    cardDemoBody: 'Ek tayyar demo dukaan pehle seekhne ke liye. Ek tap mein apni asli dukaan par switch karein.',
    cardDemoFooter: ['20 bills', 'Khata book', 'Full stock'],
    ctaDemo: 'Demo Dukaan Kholein',
    ctaStart: 'Apni Dukaan Shuru Karein',
    fine3: 'Onboarding yahin khatam — pehla bill counter par bane ga, jab aap chahein.',
  },
} as const;

const BUSINESS_TYPES: {
  value: string;
  en: string;
  ur: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
}[] = [
  { value: 'Kiryana', en: 'Kiryana', ur: 'کریانہ', icon: 'basket-outline' },
  { value: 'General Store', en: 'General Store', ur: 'جنرل اسٹور', icon: 'storefront-outline' },
  { value: 'Super Market', en: 'Super Market', ur: 'سپر مارکیٹ', icon: 'cart-outline' },
  { value: 'Bakery', en: 'Bakery', ur: 'بیکری', icon: 'cafe-outline' },
  { value: 'Pharmacy', en: 'Pharmacy', ur: 'فارمیسی', icon: 'medkit-outline' },
  { value: 'Other', en: 'Other', ur: 'دیگر', icon: 'apps-outline' },
];
type EntryChoice = 'fresh' | 'demo';
type Field = 'shop' | 'owner' | null;

interface OnboardingScreenProps {
  onDone: () => void;
}

export function OnboardingScreen({ onDone }: OnboardingScreenProps) {
  const { settings, products, updateSettings, setLanguage, loadDemoData, resetTeaching } = useShop();
  const [step, setStep] = useState(0);
  const [lang, setLang] = useState<Language>(settings.language ?? 'en');
  const [shopName, setShopName] = useState(settings.shopName && settings.shopName !== 'My Store' ? settings.shopName : '');
  const [ownerName, setOwnerName] = useState(settings.ownerName ?? '');
  const [businessType, setBusinessType] = useState(
    BUSINESS_TYPES.some((b) => b.value === settings.businessType) ? (settings.businessType as string) : 'General Store'
  );
  const [choice, setChoice] = useState<EntryChoice>('fresh');
  const [busy, setBusy] = useState(false);
  const [focus, setFocus] = useState<Field>(null);
  const fade = useRef(new Animated.Value(0)).current;
  const heroFloat = useRef(new Animated.Value(0)).current;
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const langReveal = useSharedValue(1);
  const ctaPress = useSharedValue(1);

  const textSwapStyle = useAnimatedStyle(() => {
    const t = langReveal.get();
    return {
      opacity: interpolate(t, [0, 1], [0.25, 1]),
      transform: reducedMotion ? [] : [{ translateY: interpolate(t, [0, 1], [6, 0]) }],
    };
  });

  const ctaAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: reducedMotion ? 1 : ctaPress.get() }],
  }));

  const S = STR[lang];
  const ur = lang === 'ur';
  const right = ur ? ({ textAlign: 'right' } as const) : null;
  const typeLabel = (v: string) => {
    const bt = BUSINESS_TYPES.find((b) => b.value === v);
    return bt ? (ur ? bt.ur : bt.en) : v;
  };

  useEffect(() => {
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 250, useNativeDriver: true }).start();
    const screenName =
      step === 0 ? 'onboarding_welcome' : step === 1 ? 'onboarding_shop' : 'onboarding_setup';
    trackScreenView(screenName);
    trackEvent('onboarding_step', { step });
  }, [step, fade]);

  useEffect(() => {
    if (step !== 0) return;
    heroFloat.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(heroFloat, { toValue: -7, duration: 1500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(heroFloat, { toValue: 0, duration: 1500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [step, heroFloat]);

  const goBackStep = useCallback(() => {
    if (busy) return true;
    if (step > 0) { setStep(step - 1); return true; }
    return false;
  }, [step, busy]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', goBackStep);
    return () => sub.remove();
  }, [goBackStep]);

  const pickLanguage = (l: Language) => {
    if (l === lang) return;
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
    setLang(l);
    setLanguage(l);
    if (!reducedMotion) {
      langReveal.set(0);
      langReveal.set(
        withTiming(1, {
          duration: 210,
          easing: CATEGORY_EASE_OUT,
          reduceMotion: ReduceMotion.System,
        })
      );
    }
    trackEvent('onboarding_language', { language: l });
  };

  const finish = async () => {
    setBusy(true);
    try {
      const trimmedShop = shopName.trim();
      const trimmedOwner = ownerName.trim();
      const isUrduShopText = /[\u0600-\u06FF]/.test(trimmedShop);
      const profilePatch: Record<string, string> = {};

      if (trimmedShop) {
        profilePatch.shopName = trimmedShop;
        profilePatch.shopNameUrdu =
          isUrduShopText || lang === 'ur'
            ? trimmedShop
            : settings.shopNameUrdu === 'میری دکان'
              ? ''
              : settings.shopNameUrdu;
      }
      if (trimmedOwner) {
        profilePatch.ownerName = trimmedOwner;
      }

      if (choice === 'demo') {
        await loadDemoData();
        // Start the in-app First Bill Mission cleanly from step 1 ("Tap any item") instead of a pre-filled cart.
        await AsyncStorage.setItem('@shopkeeper_active_cart', '[]').catch(() => {});
        // Preserve any shop profile fields the user explicitly filled on Step 1 instead of overwriting them.
        if (businessType !== 'General Store' || trimmedShop) {
          profilePatch.businessType = businessType;
        }
        if (Object.keys(profilePatch).length > 0) {
          await updateSettings(profilePatch);
        }
      } else {
        await updateSettings({
          shopName: trimmedShop || settings.shopName || 'My Store',
          shopNameUrdu:
            trimmedShop
              ? profilePatch.shopNameUrdu
              : settings.shopNameUrdu,
          ownerName: trimmedOwner,
          businessType,
        });
        if (products.length === 0) {
          await AsyncStorage.removeItem('@shopkeeper_active_cart').catch(() => {});
          await AsyncStorage.removeItem('@shopkeeper_held_carts').catch(() => {});
        }
      }
      await resetTeaching();
      trackEvent('onboarding_complete', {
        choice,
        shop_type: businessType,
        language: lang,
      });
      setTelemetryUserProperties({ setup_mode: choice });
    } catch (e) {
      // Never trap a first-run user in onboarding because a seed failed.
      trackEvent('onboarding_error', { choice });
      console.warn('[Onboarding] setup step failed, continuing:', e);
    } finally {
      await AsyncStorage.setItem(ONBOARDING_FLAG, '1').catch(() => {});
      setBusy(false);
      onDone();
    }
  };

  return (
    <SafeAreaView
      style={styles.root}
      edges={step === 0 ? ['bottom', 'left', 'right'] : ['top', 'bottom', 'left', 'right']}>
      <StatusBar
        barStyle={step === 0 ? 'light-content' : 'dark-content'}
        backgroundColor={step === 0 ? C.deepInk : C.paper}
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Animated.View style={{ flex: 1, opacity: fade }}>
          {step === 0 && (
            <ScrollView contentContainerStyle={styles.step0Scroll} showsVerticalScrollIndicator={false} bounces={false}>
              <LinearGradient
                colors={[C.deepInk, C.emeraldDark, C.emerald]}
                style={[styles.hero, { paddingTop: insets.top + 10 }]}>
                <View style={[styles.heroGlow, { top: insets.top + 16 }]} />
                <Animated.Image
                  source={HERO_WELCOME_IMAGE}
                  resizeMode="contain"
                  style={[styles.heroAvatarImg, { transform: [{ translateY: heroFloat }] }]}
                />
                <Reanimated.View style={[styles.heroCopyWrap, textSwapStyle]}>
                  <View style={styles.heroPill}>
                    <Text style={styles.heroPillText}>{S.heroPill}</Text>
                  </View>
                  <Text style={styles.heroTitle}>Shop Keeper</Text>
                  <Text style={styles.heroTag}>{S.tag}</Text>
                </Reanimated.View>
              </LinearGradient>

              <View style={styles.langFloatWrap}>
                <LanguageSlidingToggle value={lang} onSelect={pickLanguage} />
              </View>

              <View style={styles.step0Lower}>
                <Reanimated.View style={[styles.trustSheet, textSwapStyle]}>
                  {[
                    { icon: 'cloud-offline-outline' as const, title: S.trustOffline, sub: S.trustOfflineSub },
                    { icon: 'lock-closed-outline' as const, title: S.trustData, sub: S.trustDataSub },
                    { icon: 'flash-outline' as const, title: S.trustSignup, sub: S.trustSignupSub },
                  ].map((item, idx) => (
                    <View
                      key={item.icon}
                      style={[
                        styles.trustListRow,
                        ur && { flexDirection: 'row-reverse' },
                        idx > 0 && styles.trustListRowBorder,
                      ]}>
                      <View style={styles.trustIconCircle}>
                        <Ionicons name={item.icon} size={18} color={C.emeraldDark} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.trustRowTitle, right]}>{item.title}</Text>
                        <Text style={[styles.trustRowSub, right]}>{item.sub}</Text>
                      </View>
                    </View>
                  ))}
                </Reanimated.View>

                <View style={styles.step0CtaWrap}>
                  <Pressable
                    onPress={() => setStep(1)}
                    onPressIn={() => {
                      if (!reducedMotion) {
                        ctaPress.set(withTiming(0.97, { duration: 100, easing: CATEGORY_EASE_OUT }));
                      }
                    }}
                    onPressOut={() => {
                      if (!reducedMotion) {
                        ctaPress.set(withSpring(1, { duration: 340, dampingRatio: 0.78, reduceMotion: ReduceMotion.System }));
                      }
                    }}
                    pressRetentionOffset={16}>
                    <Reanimated.View style={[styles.cta, ctaAnimStyle]}>
                      <Reanimated.View style={[styles.ctaInner, ur && { flexDirection: 'row-reverse' }, textSwapStyle]}>
                        <Text style={styles.ctaText}>{S.cta1}</Text>
                        <Ionicons name={ur ? 'arrow-back' : 'arrow-forward'} size={20} color={C.white} />
                      </Reanimated.View>
                    </Reanimated.View>
                  </Pressable>
                  <Reanimated.Text style={[styles.finePrint, textSwapStyle]}>{S.fine1}</Reanimated.Text>
                </View>
              </View>
            </ScrollView>
          )}

          {step === 1 && (
            <View style={{ flex: 1 }}>
              {/* Tier 1: Clean Top Nav + Progress Segments */}
              <View style={styles.s1TopBar}>
                <TouchableOpacity
                  style={styles.s1BackBtn}
                  onPress={() => setStep(0)}
                  activeOpacity={0.75}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Ionicons name={ur ? 'arrow-forward' : 'arrow-back'} size={19} color={C.ink} />
                </TouchableOpacity>
                <View style={styles.s1ProgressTrack}>
                  {[0, 1, 2].map((i) => (
                    <View
                      key={i}
                      style={[
                        styles.s1ProgressSeg,
                        i <= 1 && styles.s1ProgressSegActive,
                      ]}
                    />
                  ))}
                </View>
                <Text style={styles.s1StepCounter}>2 / 3</Text>
              </View>

              <ScrollView contentContainerStyle={styles.s1Scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                {/* Tier 2: Clear Top-to-Bottom Text Hierarchy */}
                <View style={styles.s1HeaderBlock}>
                  <Text style={[styles.s1Eyebrow, right]}>{S.s1Eyebrow}</Text>
                  <Text style={[styles.s1Title, right]}>{S.s1Title}</Text>
                  <Text style={[styles.s1Sub, right]}>{S.s1Sub}</Text>
                </View>

                {/* Tier 3: Grouped Business Identity Card */}
                <View style={styles.s1Section}>
                  <Text style={[styles.s1SectionTitle, right]}>{S.s1DetailsLabel}</Text>
                  <View style={styles.s1FormCard}>
                    <View style={styles.s1FieldBlock}>
                      <View style={[styles.s1FieldLabelRow, ur && { flexDirection: 'row-reverse' }]}>
                        <Text style={[styles.s1FieldLabel, right]}>{S.shopName}</Text>
                      </View>
                      <View style={[styles.s1InputBox, focus === 'shop' && styles.s1InputBoxFocus]}>
                        <Ionicons name="storefront-outline" size={18} color={focus === 'shop' ? C.emerald : C.muted} />
                        <TextInput
                          style={[styles.s1Input, right]}
                          value={shopName}
                          onChangeText={setShopName}
                          placeholder={S.shopPh}
                          placeholderTextColor={C.muted}
                          maxLength={48}
                          onFocus={() => setFocus('shop')}
                          onBlur={() => setFocus(null)}
                        />
                      </View>
                    </View>

                    <View style={styles.s1FieldBlock}>
                      <View style={[styles.s1FieldLabelRow, ur && { flexDirection: 'row-reverse' }]}>
                        <Text style={[styles.s1FieldLabel, right]}>{S.yourName}</Text>
                        <Text style={styles.s1OptionalPill}>{S.optionalTag}</Text>
                      </View>
                      <View style={[styles.s1InputBox, focus === 'owner' && styles.s1InputBoxFocus]}>
                        <Ionicons name="person-outline" size={18} color={focus === 'owner' ? C.emerald : C.muted} />
                        <TextInput
                          style={[styles.s1Input, right]}
                          value={ownerName}
                          onChangeText={setOwnerName}
                          placeholder={S.yourPh}
                          placeholderTextColor={C.muted}
                          maxLength={32}
                          onFocus={() => setFocus('owner')}
                          onBlur={() => setFocus(null)}
                        />
                      </View>
                    </View>
                  </View>
                </View>

                {/* Tier 4: Structured 3x2 Shop Category Grid */}
                <View style={styles.s1Section}>
                  <Text style={[styles.s1SectionTitle, right]}>{S.shopType}</Text>
                  <View style={[styles.s1CatGrid, ur && { flexDirection: 'row-reverse' }]}>
                    {BUSINESS_TYPES.map((bt) => (
                      <ShopTypeTile
                        key={bt.value}
                        icon={bt.icon}
                        label={ur ? bt.ur : bt.en}
                        active={businessType === bt.value}
                        onPress={() => {
                          if (businessType !== bt.value) {
                            if (Platform.OS !== 'web') {
                              Haptics.selectionAsync().catch(() => {});
                            }
                            setBusinessType(bt.value);
                          }
                        }}
                      />
                    ))}
                  </View>
                </View>

                {/* Tier 5: Authentic Live POS Receipt Preview */}
                <View style={styles.s1Section}>
                  <Text style={[styles.s1SectionTitle, right]}>{S.receiptLabel}</Text>
                  <View style={styles.s1ReceiptCard}>
                    <View style={styles.s1ReceiptBadge}>
                      <Ionicons name="receipt-outline" size={16} color={C.emeraldDark} />
                    </View>
                    <Text style={styles.s1ReceiptShop} numberOfLines={1}>
                      {shopName.trim() || S.receiptDefaultShop}
                    </Text>
                    <Text style={styles.s1ReceiptMeta}>
                      {typeLabel(businessType)}  ·  {S.billWord} #001
                    </Text>
                    <View style={styles.s1ReceiptDivider} />
                    <Text style={styles.s1ReceiptFooter}>
                      {ownerName.trim()
                        ? `${S.thanks}, ${S.bhai ? `${ownerName.trim()} ${S.bhai}` : ownerName.trim()}!`
                        : S.thanksGuest}
                    </Text>
                  </View>
                </View>
              </ScrollView>

              <View style={styles.s1BottomBar}>
                <TouchableOpacity style={styles.cta} onPress={() => setStep(2)} activeOpacity={0.85}>
                  <Text style={styles.ctaText}>{S.cta2}</Text>
                  <Ionicons name={ur ? 'arrow-back' : 'arrow-forward'} size={20} color={C.white} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setStep(2)} activeOpacity={0.7}>
                  <Text style={styles.skip}>{S.skip}</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {step === 2 && (
            <View style={{ flex: 1 }}>
              <View style={styles.s1TopBar}>
                <TouchableOpacity
                  style={styles.s1BackBtn}
                  onPress={() => setStep(1)}
                  activeOpacity={0.75}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Ionicons name={ur ? 'arrow-forward' : 'arrow-back'} size={19} color={C.ink} />
                </TouchableOpacity>
                <View style={styles.s1ProgressTrack}>
                  {[0, 1, 2].map((i) => (
                    <View key={i} style={[styles.s1ProgressSeg, styles.s1ProgressSegActive]} />
                  ))}
                </View>
                <Text style={styles.s1StepCounter}>3 / 3</Text>
              </View>

              <ScrollView contentContainerStyle={styles.stepScroll} showsVerticalScrollIndicator={false}>
                <View style={styles.stepHead}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.stepTitle, right]}>{S.s2Title}</Text>
                    <Text style={[styles.stepSub, right]}>{S.s2Sub}</Text>
                  </View>
                  <Parchi mood="present" size={86} animated />
                </View>

                <ChoiceCard
                  selected={choice === 'fresh'}
                  onPress={() => {
                    if (choice !== 'fresh') {
                      if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                      setChoice('fresh');
                    }
                  }}
                  icon="storefront-outline"
                  iconBg="#ECFDF5"
                  iconColor={C.emeraldDark}
                  accentColor={C.emerald}
                  activeBg={C.white}
                  activeImage={ACTIVE_FRESH_IMAGE}
                  title={S.cardFreshTitle}
                  ribbon={S.ribbon}
                  body={S.cardFreshBody}
                  footer={S.cardFreshFooter}
                  ur={ur}
                />
                <ChoiceCard
                  selected={choice === 'demo'}
                  onPress={() => {
                    if (choice !== 'demo') {
                      if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                      setChoice('demo');
                    }
                  }}
                  icon="flask-outline"
                  iconBg="#EDE9FE"
                  iconColor="#6D28D9"
                  accentColor="#6D28D9"
                  activeBg={C.white}
                  activeImage={ACTIVE_DEMO_IMAGE}
                  title={S.cardDemoTitle}
                  body={S.cardDemoBody}
                  footer={S.cardDemoFooter}
                  ur={ur}
                />
              </ScrollView>
              <View style={styles.s1BottomBar}>
                <TouchableOpacity style={[styles.cta, busy && styles.ctaBusy]} onPress={finish} disabled={busy} activeOpacity={0.85}>
                  {busy
                    ? <ActivityIndicator color={C.white} />
                    : <>
                        <Text style={styles.ctaText}>{choice === 'demo' ? S.ctaDemo : S.ctaStart}</Text>
                        <Ionicons name={ur ? 'arrow-back' : 'arrow-forward'} size={20} color={C.white} />
                      </>}
                </TouchableOpacity>
                <Text style={styles.finePrint}>{S.fine3}</Text>
              </View>
            </View>
          )}
        </Animated.View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const CATEGORY_EASE_OUT = REasing.bezier(0.23, 1, 0.32, 1);

const LANG_OPTIONS: {
  key: Language;
  color: string;
  image: ImageSourcePropType;
  label: string;
}[] = [
  { key: 'en', color: '#047857', image: LANG_ICON_EN, label: 'English' },
  { key: 'ur', color: '#0369A1', image: LANG_ICON_UR, label: 'اردو' },
  { key: 'roman', color: '#5B21B6', image: LANG_ICON_ROMAN, label: 'Roman Urdu' },
];

const LANG_COLORS = LANG_OPTIONS.map((o) => o.color);
const LANG_TRACK_PAD = 4;

/** Single segment inside the sliding language toggle; shows its transparent 3D badge only when active. */
function LangToggleButton(props: {
  opt: (typeof LANG_OPTIONS)[number];
  active: boolean;
  onPress: () => void;
}) {
  const { opt, active, onPress } = props;
  const reducedMotion = useReducedMotion();
  const revealSv = useSharedValue(active ? 1 : 0);

  useEffect(() => {
    if (!active) {
      revealSv.set(0);
      return;
    }
    if (reducedMotion) {
      revealSv.set(1);
    } else {
      revealSv.set(0);
      revealSv.set(
        withTiming(1, {
          duration: 190,
          easing: CATEGORY_EASE_OUT,
          reduceMotion: ReduceMotion.System,
        })
      );
    }
  }, [active, reducedMotion, revealSv]);

  const iconAnimStyle = useAnimatedStyle(() => {
    const t = revealSv.get();
    return {
      opacity: t,
      transform: [{ scale: interpolate(t, [0, 1], [0.85, 1]) }],
    };
  });

  return (
    <Pressable
      onPress={onPress}
      pressRetentionOffset={10}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.langSegBtn,
        pressed && !active && { opacity: 0.72 },
      ]}>
      {active && (
        <Reanimated.View style={[styles.langIconWrap, iconAnimStyle]}>
          <Image source={opt.image} resizeMode="contain" style={styles.langBadgeImg} />
        </Reanimated.View>
      )}
      <Text
        style={[
          styles.langSegLabel,
          opt.key === 'roman' && { fontSize: active ? 11.5 : 12.5 },
          active && styles.langSegLabelActive,
        ]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.85}>
        {opt.label}
      </Text>
    </Pressable>
  );
}

function LanguageSlidingToggle(props: { value: Language; onSelect: (l: Language) => void }) {
  const { value, onSelect } = props;
  const reducedMotion = useReducedMotion();
  const [trackW, setTrackW] = useState(0);
  const idx = Math.max(0, LANG_OPTIONS.findIndex((o) => o.key === value));
  const indexSv = useSharedValue(idx);
  const segW = trackW > LANG_TRACK_PAD * 2 ? (trackW - LANG_TRACK_PAD * 2) / LANG_OPTIONS.length : 0;

  useEffect(() => {
    if (reducedMotion) {
      indexSv.set(idx);
    } else {
      indexSv.set(
        withSpring(idx, {
          duration: 340,
          dampingRatio: 0.84,
          reduceMotion: ReduceMotion.System,
        })
      );
    }
  }, [idx, indexSv, reducedMotion]);

  const pillAnimStyle = useAnimatedStyle(() => {
    const pos = indexSv.get();
    return {
      width: segW,
      backgroundColor: interpolateColor(pos, [0, 1, 2], LANG_COLORS),
      transform: [{ translateX: pos * segW }],
    };
  });

  return (
    <View
      style={styles.langTrack}
      onLayout={(e) => setTrackW(e.nativeEvent.layout.width)}>
      {segW > 0 && (
        <Reanimated.View pointerEvents="none" style={[styles.langSliderPill, pillAnimStyle]} />
      )}
      {LANG_OPTIONS.map((opt) => (
        <LangToggleButton
          key={opt.key}
          opt={opt}
          active={value === opt.key}
          onPress={() => onSelect(opt.key)}
        />
      ))}
    </View>
  );
}

function ShopTypeTile(props: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const { icon, label, active, onPress } = props;
  const reducedMotion = useReducedMotion();
  const activeSv = useSharedValue(active ? 1 : 0);
  const pressScale = useSharedValue(1);

  useEffect(() => {
    activeSv.set(
      withTiming(active ? 1 : 0, {
        duration: 210,
        easing: CATEGORY_EASE_OUT,
        reduceMotion: ReduceMotion.System,
      })
    );
  }, [active, activeSv]);

  const tileAnimatedStyle = useAnimatedStyle(() => {
    const t = activeSv.get();
    return {
      backgroundColor: interpolateColor(t, [0, 1], [C.white, C.selTint]),
      borderColor: interpolateColor(t, [0, 1], [C.cardBorder, C.emerald]),
      transform: [{ scale: reducedMotion ? 1 : pressScale.get() }],
    };
  });

  const iconBoxAnimatedStyle = useAnimatedStyle(() => {
    const t = activeSv.get();
    return {
      backgroundColor: interpolateColor(t, [0, 1], [C.paper, C.emerald]),
      transform: [{ scale: reducedMotion ? 1 : interpolate(t, [0, 1], [1, 1.08]) }],
    };
  });

  const badgeAnimatedStyle = useAnimatedStyle(() => {
    const t = activeSv.get();
    return {
      opacity: t,
      transform: [{ scale: reducedMotion ? 1 : interpolate(t, [0, 1], [0.85, 1]) }],
    };
  });

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => {
        if (!reducedMotion) {
          pressScale.set(
            withTiming(0.94, { duration: 100, easing: CATEGORY_EASE_OUT })
          );
        }
      }}
      onPressOut={() => {
        if (!reducedMotion) {
          pressScale.set(
            withSpring(1, {
              duration: 360,
              dampingRatio: 0.72,
              reduceMotion: ReduceMotion.System,
            })
          );
        }
      }}
      pressRetentionOffset={14}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={styles.s1CatPressable}>
      <Reanimated.View style={[styles.s1CatTile, tileAnimatedStyle]}>
        <Reanimated.View style={[styles.s1CatCheckDot, badgeAnimatedStyle]}>
          <Ionicons name="checkmark" size={10} color={C.white} />
        </Reanimated.View>
        <Reanimated.View style={[styles.s1CatIconBox, iconBoxAnimatedStyle]}>
          <Ionicons name={icon} size={18} color={active ? C.white : C.muted} />
        </Reanimated.View>
        <Text style={[styles.s1CatText, active && styles.s1CatTextActive]} numberOfLines={1}>
          {label}
        </Text>
      </Reanimated.View>
    </Pressable>
  );
}

function ChoiceCard(props: {
  selected: boolean;
  onPress: () => void;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  iconBg: string;
  iconColor: string;
  accentColor: string;
  activeBg: string;
  activeImage: ImageSourcePropType;
  title: string;
  ribbon?: string;
  body: string;
  footer: readonly string[];
  ur?: boolean;
}) {
  const { selected, onPress, icon, iconBg, iconColor, accentColor, activeBg, activeImage, title, ribbon, body, footer, ur } = props;
  const right = ur ? ({ textAlign: 'right' } as const) : null;
  const reducedMotion = useReducedMotion();
  const activeSv = useSharedValue(selected ? 1 : 0);
  const pressScale = useSharedValue(1);

  useEffect(() => {
    activeSv.set(
      withTiming(selected ? 1 : 0, {
        duration: 220,
        easing: CATEGORY_EASE_OUT,
        reduceMotion: ReduceMotion.System,
      })
    );
  }, [selected, activeSv]);

  const cardAnimStyle = useAnimatedStyle(() => {
    const t = activeSv.get();
    return {
      backgroundColor: activeBg,
      borderColor: interpolateColor(t, [0, 1], [C.cardBorder, accentColor]),
      transform: [
        {
          scale: reducedMotion
            ? 1
            : pressScale.get() * interpolate(t, [0, 1], [0.99, 1]),
        },
      ],
    };
  });

  const iconAnimStyle = useAnimatedStyle(() => {
    const t = activeSv.get();
    return {
      backgroundColor: interpolateColor(t, [0, 1], [iconBg, accentColor]),
      transform: [{ scale: reducedMotion ? 1 : interpolate(t, [0, 1], [1, 1.07]) }],
    };
  });

  const badgeArtAnimStyle = useAnimatedStyle(() => {
    const t = activeSv.get();
    return {
      opacity: t,
      transform: reducedMotion
        ? []
        : [
            { translateY: interpolate(t, [0, 1], [6, 0]) },
            { scale: interpolate(t, [0, 1], [0.85, 1]) },
          ],
    };
  });

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => {
        if (!reducedMotion) {
          pressScale.set(withTiming(0.97, { duration: 110, easing: CATEGORY_EASE_OUT }));
        }
      }}
      onPressOut={() => {
        if (!reducedMotion) {
          pressScale.set(
            withSpring(1, {
              duration: 360,
              dampingRatio: 0.74,
              reduceMotion: ReduceMotion.System,
            })
          );
        }
      }}
      pressRetentionOffset={16}
      accessibilityRole="button"
      accessibilityState={{ selected }}>
      <Reanimated.View style={[styles.card, cardAnimStyle]}>
        <Reanimated.View
          pointerEvents="none"
          style={[
            styles.activeArtBadge,
            ur ? { left: 10, right: undefined } : null,
            badgeArtAnimStyle,
          ]}>
          <Image source={activeImage} resizeMode="contain" style={styles.activeArtImg} />
        </Reanimated.View>
        <View style={[styles.cardRow, ur && { flexDirection: 'row-reverse' }]}>
          <Reanimated.View style={[styles.iconBadge, iconAnimStyle]}>
            <Ionicons name={icon} size={25} color={selected ? C.white : iconColor} />
          </Reanimated.View>
          <View style={{ flex: 1 }}>
            <View style={[styles.cardTitleRow, ur ? { flexDirection: 'row-reverse', paddingLeft: 76 } : { paddingRight: 76 }]}>
              <Text style={[styles.cardTitle, right]}>{title}</Text>
              {ribbon && <View style={styles.recTag}><Text style={styles.recTagText}>{ribbon}</Text></View>}
            </View>
            <Text style={[styles.cardBody, right]}>{body}</Text>
          </View>
        </View>
        <View style={[styles.cardFooter, ur && { flexDirection: 'row-reverse' }]}>
          {footer.map((f) => (
            <View key={f} style={styles.miniPill}><Text style={styles.miniPillText}>{f}</Text></View>
          ))}
        </View>
      </Reanimated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.paper },
  step0Scroll: { flexGrow: 1 },
  hero: {
    alignItems: 'center',
    paddingBottom: 46,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    overflow: 'hidden',
  },
  heroGlow: { position: 'absolute', width: 205, height: 205, borderRadius: 105, backgroundColor: 'rgba(255,255,255,0.09)' },
  heroAvatarImg: { width: 184, height: 184, marginTop: 4 },
  heroCopyWrap: { alignItems: 'center', width: '100%' },
  heroPill: {
    marginTop: 6,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(167,243,208,0.35)',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  heroPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: C.mint,
  },
  heroTitle: { fontSize: 38, fontWeight: '800', color: C.white, letterSpacing: -0.6, marginTop: 8 },
  heroTag: { fontSize: 14.5, color: C.heroDim, textAlign: 'center', lineHeight: 20.5, marginTop: 5, paddingHorizontal: 28 },
  langFloatWrap: {
    marginTop: -28,
    marginHorizontal: 20,
    backgroundColor: C.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.cardBorder,
    padding: 6,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
  },
  langTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.paper,
    borderRadius: 13,
    padding: LANG_TRACK_PAD,
    position: 'relative',
  },
  langSliderPill: {
    position: 'absolute',
    top: LANG_TRACK_PAD,
    bottom: LANG_TRACK_PAD,
    left: LANG_TRACK_PAD,
    borderRadius: 10,
    backgroundColor: C.emerald,
  },
  langSegBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    paddingHorizontal: 5,
    borderRadius: 10,
    zIndex: 1,
  },
  langIconWrap: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langBadgeImg: {
    width: 20,
    height: 20,
  },
  langSegLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: C.ink,
  },
  langSegLabelActive: {
    color: C.white,
  },
  step0Lower: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 14,
    gap: 14,
  },
  trustSheet: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.cardBorder,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  trustListRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
  },
  trustListRowBorder: {
    borderTopWidth: 1,
    borderTopColor: C.cardBorder,
  },
  trustIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: C.selTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trustRowTitle: { fontSize: 14, fontWeight: '700', color: C.ink },
  trustRowSub: { fontSize: 12.5, color: C.muted, marginTop: 1 },
  step0CtaWrap: { gap: 2 },
  bottomBar: { paddingHorizontal: 24, paddingTop: 10, paddingBottom: 14, backgroundColor: C.paper },
  cta: {
    backgroundColor: C.emerald, borderRadius: 16, paddingVertical: 17, alignItems: 'center', justifyContent: 'center',
    flexDirection: 'row', gap: 9, shadowColor: C.emeraldDark, shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28, shadowRadius: 10, elevation: 6,
  },
  ctaInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  ctaBusy: { opacity: 0.75 },
  ctaText: { color: C.white, fontSize: 18, fontWeight: '800' },
  finePrint: { fontSize: 13, color: C.muted, textAlign: 'center', marginTop: 10 },
  skip: { fontSize: 15, fontWeight: '600', color: C.muted, textAlign: 'center', marginTop: 14 },
  stepScroll: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 20, paddingBottom: 16 },
  stepHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 4 },
  stepTitle: { fontSize: 27, fontWeight: '800', color: C.ink, letterSpacing: -0.3 },
  stepSub: { fontSize: 14.5, color: C.muted, lineHeight: 20.5, marginTop: 7 },
  label: { fontSize: 12.5, fontWeight: '700', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 20, marginBottom: 8 },
  s1TopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 6,
  },
  s1BackBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  s1ProgressTrack: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
  },
  s1ProgressSeg: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: C.cardBorder,
  },
  s1ProgressSegActive: {
    backgroundColor: C.emerald,
  },
  s1StepCounter: {
    fontSize: 12.5,
    fontWeight: '700',
    color: C.muted,
    fontVariant: ['tabular-nums'],
  },
  s1Scroll: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 20,
    gap: 18,
  },
  s1HeaderBlock: { gap: 4 },
  s1Eyebrow: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 1.1,
    color: C.emeraldDark,
    textTransform: 'uppercase',
  },
  s1Title: {
    fontSize: 28,
    fontWeight: '800',
    color: C.ink,
    letterSpacing: -0.6,
  },
  s1Sub: {
    fontSize: 14.5,
    color: C.muted,
    lineHeight: 20.5,
    marginTop: 2,
  },
  s1Section: { gap: 8 },
  s1SectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: C.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    paddingHorizontal: 2,
  },
  s1FormCard: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.cardBorder,
    borderRadius: 18,
    padding: 14,
    gap: 14,
  },
  s1FieldBlock: { gap: 6 },
  s1FieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  s1FieldLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: C.ink,
  },
  s1OptionalPill: {
    fontSize: 11.5,
    fontWeight: '600',
    color: C.muted,
  },
  s1InputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: C.paper,
    borderWidth: 1.5,
    borderColor: C.cardBorder,
    borderRadius: 12,
    paddingHorizontal: 13,
  },
  s1InputBoxFocus: {
    borderColor: C.emerald,
    backgroundColor: C.white,
  },
  s1Input: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 15.5,
    fontWeight: '600',
    color: C.ink,
  },
  s1CatGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  s1CatPressable: {
    width: '31.5%',
    flexGrow: 1,
  },
  s1CatTile: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.white,
    borderWidth: 1.5,
    borderColor: C.cardBorder,
    borderRadius: 14,
    paddingVertical: 11,
    paddingHorizontal: 6,
    gap: 6,
    position: 'relative',
  },
  s1CatCheckDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: C.emerald,
    alignItems: 'center',
    justifyContent: 'center',
  },
  s1CatIconBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: C.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  s1CatText: {
    fontSize: 12,
    fontWeight: '600',
    color: C.ink,
    textAlign: 'center',
  },
  s1CatTextActive: {
    color: C.emeraldDark,
    fontWeight: '700',
  },
  s1ReceiptCard: {
    alignItems: 'center',
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.cardBorder,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 18,
  },
  s1ReceiptBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: C.selTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  s1ReceiptShop: {
    fontSize: 18,
    fontWeight: '800',
    color: C.ink,
    textAlign: 'center',
  },
  s1ReceiptMeta: {
    fontSize: 12.5,
    fontWeight: '600',
    color: C.muted,
    marginTop: 3,
    textAlign: 'center',
  },
  s1ReceiptDivider: {
    width: '100%',
    height: 1,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: C.cardBorder,
    marginVertical: 11,
  },
  s1ReceiptFooter: {
    fontSize: 13,
    fontWeight: '600',
    color: C.emeraldDark,
    textAlign: 'center',
  },
  s1BottomBar: {
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 14,
    backgroundColor: C.paper,
    borderTopWidth: 1,
    borderTopColor: C.cardBorder,
  },
  card: {
    backgroundColor: C.white, borderWidth: 1.75, borderColor: C.cardBorder, borderRadius: 18, padding: 17, marginTop: 30,
  },
  activeArtBadge: {
    position: 'absolute',
    top: -32,
    right: 10,
    width: 86,
    height: 86,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeArtImg: {
    width: 86,
    height: 86,
  },
  cardRow: { flexDirection: 'row', gap: 13 },
  iconBadge: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  cardTitle: { fontSize: 17, fontWeight: '800', color: C.ink },
  cardBody: { fontSize: 14, color: C.muted, lineHeight: 20, marginTop: 5 },
  recTag: { backgroundColor: C.goldTint, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  recTagText: { fontSize: 11.5, fontWeight: '800', color: C.goldText, letterSpacing: 0.5 },
  cardFooter: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 13 },
  miniPill: { backgroundColor: C.paper, borderWidth: 1, borderColor: C.cardBorder, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  miniPillText: { fontSize: 12.5, fontWeight: '600', color: C.muted },
});
