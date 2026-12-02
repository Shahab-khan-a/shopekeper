import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Animated, BackHandler, KeyboardAvoidingView, Platform,
  ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useShop } from '@/context/ShopContext';
import { Parchi } from '@/components/Parchi';
import { STAPLE_ITEMS } from '@/constants/staples';
import type { Language } from '@/constants/translations';

export const ONBOARDING_FLAG = '@shopkeeper_onboarding_v1';

/** Redesign palette (Emotional × Premium board, approved 2026-12-02). */
const C = {
  paper: '#F7F4EC', ink: '#12211B', muted: '#5C7268', emerald: '#059669',
  emeraldDark: '#065F46', gold: '#F5B841', cardBorder: '#E7E2D4', white: '#FFFFFF',
  goldTint: '#FEF3C7', goldText: '#92400E',
};

const BUSINESS_TYPES = ['Kiryana', 'General Store', 'Super Market', 'Bakery', 'Pharmacy', 'Other'];
type EntryChoice = 'sample' | 'own' | 'demo';

interface OnboardingScreenProps {
  onDone: () => void;
}

export function OnboardingScreen({ onDone }: OnboardingScreenProps) {
  const { settings, updateSettings, setLanguage, loadStapleProducts, loadDemoData } = useShop();
  const [step, setStep] = useState(0);
  const [lang, setLang] = useState<Language>(settings.language ?? 'en');
  const [shopName, setShopName] = useState(settings.shopName && settings.shopName !== 'My Store' ? settings.shopName : '');
  const [ownerName, setOwnerName] = useState(settings.ownerName ?? '');
  const [businessType, setBusinessType] = useState(
    BUSINESS_TYPES.includes(settings.businessType ?? '') ? (settings.businessType as string) : 'General Store'
  );
  const [choice, setChoice] = useState<EntryChoice>('sample');
  const [busy, setBusy] = useState(false);
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 250, useNativeDriver: true }).start();
  }, [step, fade]);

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

  const pickLanguage = (l: Language) => { setLang(l); setLanguage(l); };

  const finish = async () => {
    setBusy(true);
    try {
      if (choice === 'demo') {
        // Demo replaces the shop profile with the sample shop — by design and labelled as such.
        await loadDemoData();
      } else {
        await updateSettings({
          shopName: shopName.trim() || settings.shopName || 'My Store',
          ownerName: ownerName.trim(),
          businessType,
        });
        if (choice === 'sample') {
          await loadStapleProducts(STAPLE_ITEMS.length);
        }
      }
    } catch (e) {
      // Never trap a first-run user in onboarding because a seed failed.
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
        {/* progress dots */}
        <View style={styles.dots}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[styles.dot, i === step && styles.dotActive, i < step && styles.dotDone]} />
          ))}
        </View>
        <Animated.View style={{ flex: 1, opacity: fade }}>
          {step === 0 && (
            <ScrollView contentContainerStyle={styles.stepScroll} showsVerticalScrollIndicator={false}>
              <View style={styles.parchiWrap}>
                <Parchi mood="greeting" size={190} animated />
              </View>
              <Text style={styles.greeting}>Assalam-o-Alaikum!</Text>
              <Text style={styles.title}>Shop Keeper</Text>
              <Text style={styles.tagline}>Aapki dukaan, ab smart — billing,{'\n'}khata aur stock, ek hi jagah.</Text>
              <View style={styles.langRow}>
                <TouchableOpacity
                  style={[styles.langPill, lang === 'en' && styles.langPillActive]}
                  onPress={() => pickLanguage('en')} activeOpacity={0.8}>
                  <Text style={[styles.langText, lang === 'en' && styles.langTextActive]}>English</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.langPill, lang === 'ur' && styles.langPillActive]}
                  onPress={() => pickLanguage('ur')} activeOpacity={0.8}>
                  <Text style={[styles.langText, lang === 'ur' && styles.langTextActive]}>اردو</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity style={styles.cta} onPress={() => setStep(1)} activeOpacity={0.85}>
                <Text style={styles.ctaText}>Shuru Karein</Text>
              </TouchableOpacity>
              <Text style={styles.finePrint}>No sign-up. Pehle dukaan, account baad mein.</Text>
              <Text style={styles.footNote}>100% offline · aapka data aapke phone mein</Text>
            </ScrollView>
          )}

          {step === 1 && (
            <ScrollView contentContainerStyle={styles.stepScrollLeft} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={styles.stepTitle}>Your Shop</Text>
              <Text style={styles.stepSub}>Ye naam har receipt par chhapega — aur Parchi aapko isi naam se bulayega.</Text>
              <Text style={styles.label}>Shop name</Text>
              <TextInput
                style={styles.input} value={shopName} onChangeText={setShopName}
                placeholder="e.g. Khan General Store" placeholderTextColor={C.muted} maxLength={48} />
              <Text style={styles.label}>Your name</Text>
              <TextInput
                style={styles.input} value={ownerName} onChangeText={setOwnerName}
                placeholder="e.g. Ahmed" placeholderTextColor={C.muted} maxLength={32} />
              <Text style={styles.label}>Shop type</Text>
              <View style={styles.chips}>
                {BUSINESS_TYPES.map((bt) => (
                  <TouchableOpacity
                    key={bt}
                    style={[styles.chip, businessType === bt && styles.chipActive]}
                    onPress={() => setBusinessType(bt)} activeOpacity={0.8}>
                    <Text style={[styles.chipText, businessType === bt && styles.chipTextActive]}>{bt}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TouchableOpacity style={styles.cta} onPress={() => setStep(2)} activeOpacity={0.85}>
                <Text style={styles.ctaText}>Aage Barhein</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setStep(2)} activeOpacity={0.7}>
                <Text style={styles.skip}>Skip — defaults theek hain</Text>
              </TouchableOpacity>
            </ScrollView>
          )}

          {step === 2 && (
            <ScrollView contentContainerStyle={styles.stepScrollLeft} showsVerticalScrollIndicator={false}>
              <Text style={styles.stepTitle}>Set up your stock, your way</Text>
              <Text style={styles.stepSub}>Teen raaste — teeno changeable hain. Settings mein kabhi bhi badal sakte hain.</Text>

              <TouchableOpacity
                style={[styles.card, choice === 'sample' && styles.cardActive]}
                onPress={() => setChoice('sample')} activeOpacity={0.85}>
                <View style={styles.cardHead}>
                  <Text style={styles.cardTitle}>Start with sample data</Text>
                  <View style={styles.recTag}><Text style={styles.recTagText}>RECOMMENDED</Text></View>
                </View>
                <Text style={styles.cardBody}>
                  {STAPLE_ITEMS.length} ready kiryana staples with prices, already loaded. Edit or delete anytime — pehla bill foran banega.
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.card, choice === 'own' && styles.cardActive]}
                onPress={() => setChoice('own')} activeOpacity={0.85}>
                <Text style={styles.cardTitle}>Create your own</Text>
                <Text style={styles.cardBody}>
                  Khali dukaan se shuru karein — items khud type karein, barcode scan karein, ya photo lein.
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.card, choice === 'demo' && styles.cardActive]}
                onPress={() => setChoice('demo')} activeOpacity={0.85}>
                <Text style={styles.cardTitle}>Explore the demo first</Text>
                <Text style={styles.cardBody}>
                  Ek tayyar demo dukaan — bills, khata aur stock ke saath. Pehle seekhein, phir ek tap mein apni asli dukaan par switch karein.
                </Text>
              </TouchableOpacity>

              <TouchableOpacity style={[styles.cta, busy && styles.ctaBusy]} onPress={finish} disabled={busy} activeOpacity={0.85}>
                {busy
                  ? <ActivityIndicator color={C.white} />
                  : <Text style={styles.ctaText}>{choice === 'demo' ? 'Demo Dukaan Kholein' : 'Apni Dukaan Shuru Karein'}</Text>}
              </TouchableOpacity>
              <Text style={styles.finePrint}>Onboarding yahin khatam — pehla bill counter par bane ga, jab aap chahein.</Text>
            </ScrollView>
          )}
        </Animated.View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.paper },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, paddingTop: 14, paddingBottom: 4 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.cardBorder },
  dotActive: { backgroundColor: C.emerald, width: 22 },
  dotDone: { backgroundColor: C.emerald },
  stepScroll: { flexGrow: 1, alignItems: 'center', paddingHorizontal: 28, paddingTop: 18, paddingBottom: 28 },
  stepScrollLeft: { flexGrow: 1, paddingHorizontal: 28, paddingTop: 18, paddingBottom: 28 },
  parchiWrap: { marginTop: 8, marginBottom: 6 },
  greeting: { fontSize: 19, fontWeight: '700', color: C.emeraldDark, marginTop: 10 },
  title: { fontSize: 40, fontWeight: '800', color: C.ink, letterSpacing: -0.5, marginTop: 4 },
  tagline: { fontSize: 16, color: C.muted, textAlign: 'center', lineHeight: 23, marginTop: 10 },
  langRow: { flexDirection: 'row', gap: 12, marginTop: 26 },
  langPill: { paddingHorizontal: 26, paddingVertical: 12, borderRadius: 999, backgroundColor: C.white, borderWidth: 1, borderColor: C.cardBorder },
  langPillActive: { backgroundColor: C.emerald, borderColor: C.emerald },
  langText: { fontSize: 16, fontWeight: '700', color: C.ink },
  langTextActive: { color: C.white },
  cta: { backgroundColor: C.emerald, borderRadius: 16, paddingVertical: 17, paddingHorizontal: 28, alignItems: 'center', marginTop: 30, alignSelf: 'stretch' },
  ctaBusy: { opacity: 0.75 },
  ctaText: { color: C.white, fontSize: 18, fontWeight: '800' },
  finePrint: { fontSize: 13.5, color: C.muted, textAlign: 'center', marginTop: 16 },
  footNote: { fontSize: 12.5, color: C.muted, textAlign: 'center', marginTop: 26 },
  stepTitle: { fontSize: 28, fontWeight: '800', color: C.ink, letterSpacing: -0.3 },
  stepSub: { fontSize: 15, color: C.muted, lineHeight: 21, marginTop: 8, marginBottom: 8 },
  label: { fontSize: 13, fontWeight: '700', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 18, marginBottom: 8 },
  input: { backgroundColor: C.white, borderWidth: 1, borderColor: C.cardBorder, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 16, color: C.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, backgroundColor: C.white, borderWidth: 1, borderColor: C.cardBorder },
  chipActive: { backgroundColor: C.emerald, borderColor: C.emerald },
  chipText: { fontSize: 14.5, fontWeight: '600', color: C.ink },
  chipTextActive: { color: C.white },
  skip: { fontSize: 15, fontWeight: '600', color: C.muted, textAlign: 'center', marginTop: 18 },
  card: { backgroundColor: C.white, borderWidth: 1.5, borderColor: C.cardBorder, borderRadius: 16, padding: 18, marginTop: 14 },
  cardActive: { borderColor: C.emerald, borderWidth: 2 },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  cardTitle: { fontSize: 17.5, fontWeight: '800', color: C.ink, flexShrink: 1 },
  cardBody: { fontSize: 14.5, color: C.muted, lineHeight: 20.5, marginTop: 7 },
  recTag: { backgroundColor: C.goldTint, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  recTagText: { fontSize: 10.5, fontWeight: '800', color: C.goldText, letterSpacing: 0.5 },
});
