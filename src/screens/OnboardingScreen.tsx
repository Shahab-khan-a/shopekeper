import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Animated, BackHandler, Easing, KeyboardAvoidingView, Platform,
  ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useShop } from '@/context/ShopContext';
import { Parchi } from '@/components/Parchi';
import { ONBOARDING_FLAG } from '@/utils/onboardingGate';
import { setTelemetryUserProperties, trackEvent, trackScreenView } from '@/services/telemetryService';
import type { Language } from '@/constants/translations';

const HERO_WELCOME_IMAGE = require('../../assets/images/welcome-pos-hero.png');

/** Redesign palette (Emotional × Premium board, approved 2026-12-02). */
const C = {
  paper: '#F7F4EC', ink: '#12211B', muted: '#5C7268', emerald: '#059669',
  emeraldDark: '#065F46', deepInk: '#04362A', gold: '#F5B841', cardBorder: '#E7E2D4',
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
    greeting: 'Welcome!',
    tag: 'Your smart shop companion — billing,\nkhata book & stock, all in one place.',
    cta1: 'Get Started', fine1: 'Set up your shop first, add an account later.',
    trustOffline: '100% Offline', trustData: 'Data on device', trustSignup: 'No sign-up',
    s1Title: 'Your Shop',
    s1Sub: 'This name prints on every receipt — and Parchi will greet you with it.',
    shopName: 'Shop name', shopPh: 'e.g. Khan General Store',
    yourName: 'Your name', yourPh: 'e.g. Ahmed',
    shopType: 'Shop type',
    receiptLabel: 'Live receipt preview', receiptDefaultShop: 'Your Shop',
    billWord: 'Bill', thanks: 'Thank you', bhai: '', customer: 'Customer',
    cta2: 'Continue', skip: 'Skip — use defaults',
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
    greeting: 'السلام علیکم!',
    tag: 'آپ کی دکان، اب اسمارٹ — بلنگ،\nکھاتہ اور اسٹاک، ایک ہی جگہ۔',
    cta1: 'شروع کریں', fine1: 'پہلے دکان، اکاؤنٹ بعد میں۔',
    trustOffline: '100% آف لائن', trustData: 'ڈیٹا فون میں', trustSignup: 'کوئی سائن اپ نہیں',
    s1Title: 'آپ کی دکان',
    s1Sub: 'یہ نام ہر رسید پر چھپے گا — اور پارچی آپ کو اسی نام سے بلائے گا۔',
    shopName: 'دکان کا نام', shopPh: 'مثلاً خان جنرل اسٹور',
    yourName: 'آپ کا نام', yourPh: 'مثلاً احمد',
    shopType: 'دکان کی قسم',
    receiptLabel: 'آپ کی رسید ایسی دکھے گی', receiptDefaultShop: 'آپ کی دکان',
    billWord: 'بل', thanks: 'شکریہ', bhai: 'بھائی', customer: 'گاہک',
    cta2: 'آگے بڑھیں', skip: 'چھوڑ دیں — ڈیفالٹس ٹھیک ہیں',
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
    greeting: 'Assalam-o-Alaikum!',
    tag: 'Aapki dukaan, ab smart — billing,\nkhata aur stock, ek hi jagah.',
    cta1: 'Shuru Karein',
    fine1: 'Pehle dukaan, account baad mein.',
    trustOffline: '100% Offline',
    trustData: 'Data phone mein',
    trustSignup: 'Koi sign-up nahi',
    s1Title: 'Aapki Dukaan',
    s1Sub: 'Ye naam har receipt par chhapega — aur Parchi aapko isi naam se bulayega.',
    shopName: 'Dukaan ka naam',
    shopPh: 'masalan Khan General Store',
    yourName: 'Aapka naam',
    yourPh: 'masalan Ahmed',
    shopType: 'Dukaan ki qisam',
    receiptLabel: 'Aapki receipt aisi dikhegi',
    receiptDefaultShop: 'Aapki Dukaan',
    billWord: 'Bill',
    thanks: 'Shukriya',
    bhai: 'Bhai',
    customer: 'Customer',
    cta2: 'Aage Barhein',
    skip: 'Skip — defaults theek hain',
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

const BUSINESS_TYPES: { value: string; en: string; ur: string }[] = [
  { value: 'Kiryana', en: 'Kiryana', ur: 'کریانہ' },
  { value: 'General Store', en: 'General Store', ur: 'جنرل اسٹور' },
  { value: 'Super Market', en: 'Super Market', ur: 'سپر مارکیٹ' },
  { value: 'Bakery', en: 'Bakery', ur: 'بیکری' },
  { value: 'Pharmacy', en: 'Pharmacy', ur: 'فارمیسی' },
  { value: 'Other', en: 'Other', ur: 'دیگر' },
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
    setLang(l);
    setLanguage(l);
    trackEvent('onboarding_language', { language: l });
  };

  const finish = async () => {
    setBusy(true);
    try {
      if (choice === 'demo') {
        // Demo replaces the shop profile with the sample shop — by design and labelled as such.
        await loadDemoData();
        // Start the in-app First Bill Mission cleanly from step 1 ("Tap any item") instead of a pre-filled cart.
        await AsyncStorage.setItem('@shopkeeper_active_cart', '[]').catch(() => {});
      } else {
        await updateSettings({
          shopName: shopName.trim() || settings.shopName || 'My Store',
          ownerName: ownerName.trim(),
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
    <SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Animated.View style={{ flex: 1, opacity: fade }}>
          {step === 0 && (
            <ScrollView contentContainerStyle={styles.step0Scroll} showsVerticalScrollIndicator={false} bounces={false}>
              <View>
                <LinearGradient colors={[C.deepInk, C.emeraldDark, C.emerald]} style={styles.hero}>
                  <View style={[styles.heroRing, { width: 300, height: 300, borderRadius: 150, top: -120, right: -90 }]} />
                  <View style={[styles.heroRing, { width: 180, height: 180, borderRadius: 90, bottom: -60, left: -50 }]} />
                  <View style={[styles.heroCoin, { top: 54, left: 34 }]} />
                  <View style={[styles.heroCoin, { top: 120, right: 44, width: 9, height: 9 }]} />
                  <View style={[styles.heroCoin, { bottom: 130, left: 56, width: 8, height: 8 }]} />
                  <View style={styles.heroGlow} />
                  <Animated.Image
                    source={HERO_WELCOME_IMAGE}
                    resizeMode="contain"
                    style={[styles.heroAvatarImg, { transform: [{ translateY: heroFloat }] }]}
                  />
                  <Text style={styles.heroGreet}>{S.greeting}</Text>
                  <Text style={styles.heroTitle}>Shop Keeper</Text>
                  <Text style={styles.heroTag}>{S.tag}</Text>
                  <View style={styles.dotsHero}>
                    {[0, 1, 2].map((i) => <View key={i} style={[styles.dot, i === 0 && styles.dotActiveLight]} />)}
                  </View>
                </LinearGradient>
                <View style={styles.welcomeBody}>
                  <View style={styles.langCard}>
                    <TouchableOpacity style={[styles.langHalf, lang === 'en' && styles.langHalfActive]} onPress={() => pickLanguage('en')} activeOpacity={0.85}>
                      <Text style={[styles.langText, lang === 'en' && styles.langTextActive]}>English</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.langHalf, lang === 'ur' && styles.langHalfActive]} onPress={() => pickLanguage('ur')} activeOpacity={0.85}>
                      <Text style={[styles.langText, lang === 'ur' && styles.langTextActive]}>اردو</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.langHalf, lang === 'roman' && styles.langHalfActive]} onPress={() => pickLanguage('roman')} activeOpacity={0.85}>
                      <Text style={[styles.langText, { fontSize: 13 }, lang === 'roman' && styles.langTextActive]}>Roman Urdu</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={styles.trustRow}>
                    <View style={styles.trustItem}>
                      <Ionicons name="cloud-offline-outline" size={19} color={C.emeraldDark} />
                      <Text style={styles.trustText}>{S.trustOffline}</Text>
                    </View>
                    <View style={styles.trustItem}>
                      <Ionicons name="lock-closed-outline" size={19} color={C.emeraldDark} />
                      <Text style={styles.trustText}>{S.trustData}</Text>
                    </View>
                    <View style={styles.trustItem}>
                      <Ionicons name="person-add-outline" size={19} color={C.emeraldDark} />
                      <Text style={styles.trustText}>{S.trustSignup}</Text>
                    </View>
                  </View>
                </View>
              </View>
              <View style={styles.bottomBar}>
                <TouchableOpacity style={styles.cta} onPress={() => setStep(1)} activeOpacity={0.85}>
                  <Text style={styles.ctaText}>{S.cta1}</Text>
                  <Ionicons name={ur ? 'arrow-back' : 'arrow-forward'} size={20} color={C.white} />
                </TouchableOpacity>
                <Text style={styles.finePrint}>{S.fine1}</Text>
              </View>
            </ScrollView>
          )}

          {step === 1 && (
            <View style={{ flex: 1 }}>
              <ScrollView contentContainerStyle={styles.stepScroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <View style={styles.stepHead}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.stepTitle, right]}>{S.s1Title}</Text>
                    <Text style={[styles.stepSub, right]}>{S.s1Sub}</Text>
                  </View>
                  <Parchi mood="happy" size={86} animated />
                </View>

                <Text style={[styles.label, right]}>{S.shopName}</Text>
                <View style={[styles.inputWrap, focus === 'shop' && styles.inputWrapFocus]}>
                  <Ionicons name="storefront-outline" size={20} color={C.muted} />
                  <TextInput
                    style={[styles.input, right]} value={shopName} onChangeText={setShopName}
                    placeholder={S.shopPh} placeholderTextColor={C.muted} maxLength={48}
                    onFocus={() => setFocus('shop')} onBlur={() => setFocus(null)} />
                </View>

                <Text style={[styles.label, right]}>{S.yourName}</Text>
                <View style={[styles.inputWrap, focus === 'owner' && styles.inputWrapFocus]}>
                  <Ionicons name="person-outline" size={20} color={C.muted} />
                  <TextInput
                    style={[styles.input, right]} value={ownerName} onChangeText={setOwnerName}
                    placeholder={S.yourPh} placeholderTextColor={C.muted} maxLength={32}
                    onFocus={() => setFocus('owner')} onBlur={() => setFocus(null)} />
                </View>

                <Text style={[styles.label, right]}>{S.shopType}</Text>
                <View style={[styles.chips, ur && { flexDirection: 'row-reverse' }]}>
                  {BUSINESS_TYPES.map((bt) => (
                    <TouchableOpacity key={bt.value} style={[styles.chip, businessType === bt.value && styles.chipActive]} onPress={() => setBusinessType(bt.value)} activeOpacity={0.8}>
                      <Text style={[styles.chipText, businessType === bt.value && styles.chipTextActive]}>{ur ? bt.ur : bt.en}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* live receipt preview — your name, on a bill, right now */}
                <Text style={[styles.label, right]}>{S.receiptLabel}</Text>
                <View style={styles.receipt}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.receiptShop, right]} numberOfLines={1}>{shopName.trim() || S.receiptDefaultShop}</Text>
                    <Text style={[styles.receiptLine, right]}>{typeLabel(businessType)} · {S.billWord} #001</Text>
                    <Text style={[styles.receiptLine, right]}>
                      {S.thanks}, {ownerName.trim() ? (S.bhai ? `${ownerName.trim()} ${S.bhai}` : ownerName.trim()) : S.customer}!
                    </Text>
                  </View>
                  <Parchi mood="present" size={52} />
                </View>
              </ScrollView>
              <View style={styles.bottomBar}>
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
              <ScrollView contentContainerStyle={styles.stepScroll} showsVerticalScrollIndicator={false}>
                <View style={styles.stepHead}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.stepTitle, right]}>{S.s2Title}</Text>
                    <Text style={[styles.stepSub, right]}>{S.s2Sub}</Text>
                  </View>
                  <Parchi mood="present" size={86} animated />
                </View>

                <ChoiceCard
                  selected={choice === 'fresh'} onPress={() => setChoice('fresh')}
                  icon="storefront-outline" iconBg="#ECFDF5" iconColor={C.emeraldDark}
                  title={S.cardFreshTitle} ribbon={S.ribbon} body={S.cardFreshBody}
                  footer={S.cardFreshFooter} ur={ur}
                />
                <ChoiceCard
                  selected={choice === 'demo'} onPress={() => setChoice('demo')}
                  icon="flask-outline" iconBg="#EDE9FE" iconColor="#6D28D9"
                  title={S.cardDemoTitle} body={S.cardDemoBody} footer={S.cardDemoFooter} ur={ur}
                />
              </ScrollView>
              <View style={styles.bottomBar}>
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

function ChoiceCard(props: {
  selected: boolean; onPress: () => void;
  icon: React.ComponentProps<typeof Ionicons>['name']; iconBg: string; iconColor: string;
  title: string; ribbon?: string; body: string; footer: readonly string[]; ur?: boolean;
}) {
  const right = props.ur ? ({ textAlign: 'right' } as const) : null;
  return (
    <TouchableOpacity style={[styles.card, props.selected && styles.cardActive]} onPress={props.onPress} activeOpacity={0.85}>
      {props.selected && (
        <View style={styles.checkBadge}>
          <Ionicons name="checkmark" size={15} color={C.white} />
        </View>
      )}
      <View style={[styles.cardRow, props.ur && { flexDirection: 'row-reverse' }]}>
        <View style={[styles.iconBadge, { backgroundColor: props.iconBg }]}>
          <Ionicons name={props.icon} size={26} color={props.iconColor} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.cardTitleRow}>
            <Text style={[styles.cardTitle, right]}>{props.title}</Text>
            {props.ribbon && <View style={styles.recTag}><Text style={styles.recTagText}>{props.ribbon}</Text></View>}
          </View>
          <Text style={[styles.cardBody, right]}>{props.body}</Text>
        </View>
      </View>
      <View style={[styles.cardFooter, props.ur && { flexDirection: 'row-reverse' }]}>
        {props.footer.map((f) => (
          <View key={f} style={styles.miniPill}><Text style={styles.miniPillText}>{f}</Text></View>
        ))}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.paper },
  step0Scroll: { flexGrow: 1, justifyContent: 'space-between' },
  hero: { alignItems: 'center', paddingTop: 10, paddingBottom: 24, overflow: 'hidden' },
  heroRing: { position: 'absolute', borderWidth: 1.5, borderColor: 'rgba(167,243,208,0.25)' },
  heroCoin: { position: 'absolute', width: 12, height: 12, borderRadius: 6, backgroundColor: C.gold, opacity: 0.85 },
  heroGlow: { position: 'absolute', top: 44, width: 215, height: 225, borderRadius: 110, backgroundColor: 'rgba(255,255,255,0.10)' },
  heroAvatarImg: { width: 196, height: 196, marginTop: 12 },
  heroGreet: { fontSize: 19, fontWeight: '700', color: C.mint, marginTop: 4 },
  heroTitle: { fontSize: 42, fontWeight: '800', color: C.white, letterSpacing: -0.5, marginTop: 2 },
  heroTag: { fontSize: 15.5, color: C.heroDim, textAlign: 'center', lineHeight: 22, marginTop: 8, paddingHorizontal: 30 },
  dotsHero: { flexDirection: 'row', gap: 7, marginTop: 18 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.35)' },
  dotActiveLight: { backgroundColor: C.gold, width: 22 },
  welcomeBody: { paddingHorizontal: 24, paddingTop: 18, paddingBottom: 12 },
  langCard: { flexDirection: 'row', backgroundColor: C.white, borderRadius: 999, borderWidth: 1, borderColor: C.cardBorder, padding: 5 },
  langHalf: { flex: 1, paddingVertical: 11, borderRadius: 999, alignItems: 'center' },
  langHalfActive: { backgroundColor: C.emerald },
  langText: { fontSize: 16, fontWeight: '700', color: C.ink },
  langTextActive: { color: C.white },
  trustRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 20, paddingHorizontal: 2 },
  trustItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  trustText: { fontSize: 12.5, fontWeight: '600', color: C.muted },
  bottomBar: { paddingHorizontal: 24, paddingTop: 10, paddingBottom: 14, backgroundColor: C.paper },
  cta: {
    backgroundColor: C.emerald, borderRadius: 16, paddingVertical: 17, alignItems: 'center', justifyContent: 'center',
    flexDirection: 'row', gap: 9, shadowColor: C.emeraldDark, shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28, shadowRadius: 10, elevation: 6,
  },
  ctaBusy: { opacity: 0.75 },
  ctaText: { color: C.white, fontSize: 18, fontWeight: '800' },
  finePrint: { fontSize: 13, color: C.muted, textAlign: 'center', marginTop: 13 },
  skip: { fontSize: 15, fontWeight: '600', color: C.muted, textAlign: 'center', marginTop: 14 },
  stepScroll: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 20, paddingBottom: 16 },
  stepHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 4 },
  stepTitle: { fontSize: 27, fontWeight: '800', color: C.ink, letterSpacing: -0.3 },
  stepSub: { fontSize: 14.5, color: C.muted, lineHeight: 20.5, marginTop: 7 },
  label: { fontSize: 12.5, fontWeight: '700', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 20, marginBottom: 8 },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: C.white,
    borderWidth: 1.5, borderColor: C.cardBorder, borderRadius: 14, paddingHorizontal: 15,
  },
  inputWrapFocus: { borderColor: C.emerald },
  input: { flex: 1, paddingVertical: 14, fontSize: 16, color: C.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  chip: { paddingHorizontal: 15, paddingVertical: 9, borderRadius: 999, backgroundColor: C.white, borderWidth: 1, borderColor: C.cardBorder },
  chipActive: { backgroundColor: C.emerald, borderColor: C.emerald },
  chipText: { fontSize: 14, fontWeight: '600', color: C.ink },
  chipTextActive: { color: C.white },
  receipt: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.white, borderRadius: 14,
    borderWidth: 1, borderColor: C.cardBorder, padding: 16,
    shadowColor: '#12211B', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 2,
  },
  receiptShop: { fontSize: 17, fontWeight: '800', color: C.ink },
  receiptLine: { fontSize: 13, color: C.muted, marginTop: 3 },
  card: {
    backgroundColor: C.white, borderWidth: 1.5, borderColor: C.cardBorder, borderRadius: 18, padding: 17, marginTop: 14,
    shadowColor: '#12211B', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2,
  },
  cardActive: { borderColor: C.emerald, borderWidth: 2, backgroundColor: C.selTint },
  checkBadge: {
    position: 'absolute', top: -9, right: -7, width: 25, height: 25, borderRadius: 13,
    backgroundColor: C.emerald, alignItems: 'center', justifyContent: 'center', elevation: 3,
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
