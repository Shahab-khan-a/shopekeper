import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Animated, BackHandler, KeyboardAvoidingView, Platform,
  ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useShop } from '@/context/ShopContext';
import { Parchi } from '@/components/Parchi';
import { STAPLE_ITEMS } from '@/constants/staples';
import type { Language } from '@/constants/translations';

export const ONBOARDING_FLAG = '@shopkeeper_onboarding_v1';

/** Redesign palette (Emotional × Premium board, approved 2026-12-02). */
const C = {
  paper: '#F7F4EC', ink: '#12211B', muted: '#5C7268', emerald: '#059669',
  emeraldDark: '#065F46', deepInk: '#04362A', gold: '#F5B841', cardBorder: '#E7E2D4',
  white: '#FFFFFF', goldTint: '#FEF3C7', goldText: '#92400E', mint: '#A7F3D0',
  heroDim: '#D1FAE5', selTint: '#ECFDF5',
};

const BUSINESS_TYPES = ['Kiryana', 'General Store', 'Super Market', 'Bakery', 'Pharmacy', 'Other'];
type EntryChoice = 'sample' | 'own' | 'demo';
type Field = 'shop' | 'owner' | null;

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
  const [focus, setFocus] = useState<Field>(null);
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
        <Animated.View style={{ flex: 1, opacity: fade }}>
          {step === 0 && (
            <View style={{ flex: 1 }}>
              <LinearGradient colors={[C.deepInk, C.emeraldDark, C.emerald]} style={styles.hero}>
                <View style={[styles.heroRing, { width: 300, height: 300, borderRadius: 150, top: -120, right: -90 }]} />
                <View style={[styles.heroRing, { width: 180, height: 180, borderRadius: 90, bottom: -60, left: -50 }]} />
                <View style={[styles.heroCoin, { top: 54, left: 34 }]} />
                <View style={[styles.heroCoin, { top: 120, right: 44, width: 9, height: 9 }]} />
                <View style={[styles.heroCoin, { bottom: 130, left: 56, width: 8, height: 8 }]} />
                <View style={styles.heroGlow} />
                <Parchi mood="greeting" size={188} animated style={{ marginTop: 26 }} />
                <Text style={styles.heroGreet}>Assalam-o-Alaikum!</Text>
                <Text style={styles.heroTitle}>Shop Keeper</Text>
                <Text style={styles.heroTag}>Aapki dukaan, ab smart — billing,{'\n'}khata aur stock, ek hi jagah.</Text>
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
                </View>
                <View style={styles.trustRow}>
                  <View style={styles.trustItem}>
                    <Ionicons name="cloud-offline-outline" size={19} color={C.emeraldDark} />
                    <Text style={styles.trustText}>100% Offline</Text>
                  </View>
                  <View style={styles.trustItem}>
                    <Ionicons name="lock-closed-outline" size={19} color={C.emeraldDark} />
                    <Text style={styles.trustText}>Data phone mein</Text>
                  </View>
                  <View style={styles.trustItem}>
                    <Ionicons name="person-add-outline" size={19} color={C.emeraldDark} />
                    <Text style={styles.trustText}>No sign-up</Text>
                  </View>
                </View>
              </View>
              <View style={styles.bottomBar}>
                <TouchableOpacity style={styles.cta} onPress={() => setStep(1)} activeOpacity={0.85}>
                  <Text style={styles.ctaText}>Shuru Karein</Text>
                  <Ionicons name="arrow-forward" size={20} color={C.white} />
                </TouchableOpacity>
                <Text style={styles.finePrint}>Pehle dukaan, account baad mein.</Text>
              </View>
            </View>
          )}

          {step === 1 && (
            <View style={{ flex: 1 }}>
              <ScrollView contentContainerStyle={styles.stepScroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <View style={styles.stepHead}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.stepTitle}>Your Shop</Text>
                    <Text style={styles.stepSub}>Ye naam har receipt par chhapega — aur Parchi aapko isi naam se bulayega.</Text>
                  </View>
                  <Parchi mood="happy" size={86} animated />
                </View>

                <Text style={styles.label}>Shop name</Text>
                <View style={[styles.inputWrap, focus === 'shop' && styles.inputWrapFocus]}>
                  <Ionicons name="storefront-outline" size={20} color={C.muted} />
                  <TextInput
                    style={styles.input} value={shopName} onChangeText={setShopName}
                    placeholder="e.g. Khan General Store" placeholderTextColor={C.muted} maxLength={48}
                    onFocus={() => setFocus('shop')} onBlur={() => setFocus(null)} />
                </View>

                <Text style={styles.label}>Your name</Text>
                <View style={[styles.inputWrap, focus === 'owner' && styles.inputWrapFocus]}>
                  <Ionicons name="person-outline" size={20} color={C.muted} />
                  <TextInput
                    style={styles.input} value={ownerName} onChangeText={setOwnerName}
                    placeholder="e.g. Ahmed" placeholderTextColor={C.muted} maxLength={32}
                    onFocus={() => setFocus('owner')} onBlur={() => setFocus(null)} />
                </View>

                <Text style={styles.label}>Shop type</Text>
                <View style={styles.chips}>
                  {BUSINESS_TYPES.map((bt) => (
                    <TouchableOpacity key={bt} style={[styles.chip, businessType === bt && styles.chipActive]} onPress={() => setBusinessType(bt)} activeOpacity={0.8}>
                      <Text style={[styles.chipText, businessType === bt && styles.chipTextActive]}>{bt}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* live receipt preview — your name, on a bill, right now */}
                <Text style={styles.label}>Aapki receipt aisi dikhegi</Text>
                <View style={styles.receipt}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.receiptShop} numberOfLines={1}>{shopName.trim() || 'Aapki Dukaan'}</Text>
                    <Text style={styles.receiptLine}>{businessType} · Bill #001</Text>
                    <Text style={styles.receiptLine}>Shukriya, {ownerName.trim() ? `${ownerName.trim()} Bhai` : 'Customer'}!</Text>
                  </View>
                  <Parchi mood="present" size={52} />
                </View>
              </ScrollView>
              <View style={styles.bottomBar}>
                <TouchableOpacity style={styles.cta} onPress={() => setStep(2)} activeOpacity={0.85}>
                  <Text style={styles.ctaText}>Aage Barhein</Text>
                  <Ionicons name="arrow-forward" size={20} color={C.white} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setStep(2)} activeOpacity={0.7}>
                  <Text style={styles.skip}>Skip — defaults theek hain</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {step === 2 && (
            <View style={{ flex: 1 }}>
              <ScrollView contentContainerStyle={styles.stepScroll} showsVerticalScrollIndicator={false}>
                <View style={styles.stepHead}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.stepTitle}>Set up your stock, your way</Text>
                    <Text style={styles.stepSub}>Teen raaste — teeno changeable hain, Settings mein kabhi bhi.</Text>
                  </View>
                  <Parchi mood="present" size={86} animated />
                </View>

                <ChoiceCard
                  selected={choice === 'sample'} onPress={() => setChoice('sample')}
                  icon="cube-outline" iconBg="#FEF3C7" iconColor={C.goldText}
                  title="Start with sample data" ribbon="RECOMMENDED"
                  body={`${STAPLE_ITEMS.length} ready kiryana staples with prices, already loaded. Pehla bill foran banega.`}
                  footer={['Aata', 'Sugar', 'Chai', 'Daal', `+${STAPLE_ITEMS.length - 4} more`]}
                />
                <ChoiceCard
                  selected={choice === 'own'} onPress={() => setChoice('own')}
                  icon="create-outline" iconBg="#E0F2FE" iconColor="#0369A1"
                  title="Create your own"
                  body="Khali dukaan se shuru karein — apne items apne tareeqe se daalein."
                  footer={['Type karein', 'Scan karein', 'Photo lein']}
                />
                <ChoiceCard
                  selected={choice === 'demo'} onPress={() => setChoice('demo')}
                  icon="flask-outline" iconBg="#EDE9FE" iconColor="#6D28D9"
                  title="Explore the demo first"
                  body="Ek tayyar demo dukaan pehle seekhne ke liye. Ek tap mein apni asli dukaan par switch karein."
                  footer={['20 bills', 'Khata book', 'Full stock']}
                />
              </ScrollView>
              <View style={styles.bottomBar}>
                <TouchableOpacity style={[styles.cta, busy && styles.ctaBusy]} onPress={finish} disabled={busy} activeOpacity={0.85}>
                  {busy
                    ? <ActivityIndicator color={C.white} />
                    : <>
                        <Text style={styles.ctaText}>{choice === 'demo' ? 'Demo Dukaan Kholein' : 'Apni Dukaan Shuru Karein'}</Text>
                        <Ionicons name="arrow-forward" size={20} color={C.white} />
                      </>}
                </TouchableOpacity>
                <Text style={styles.finePrint}>Onboarding yahin khatam — pehla bill counter par bane ga, jab aap chahein.</Text>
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
  title: string; ribbon?: string; body: string; footer: string[];
}) {
  return (
    <TouchableOpacity style={[styles.card, props.selected && styles.cardActive]} onPress={props.onPress} activeOpacity={0.85}>
      {props.selected && (
        <View style={styles.checkBadge}>
          <Ionicons name="checkmark" size={15} color={C.white} />
        </View>
      )}
      <View style={styles.cardRow}>
        <View style={[styles.iconBadge, { backgroundColor: props.iconBg }]}>
          <Ionicons name={props.icon} size={26} color={props.iconColor} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.cardTitleRow}>
            <Text style={styles.cardTitle}>{props.title}</Text>
            {props.ribbon && <View style={styles.recTag}><Text style={styles.recTagText}>{props.ribbon}</Text></View>}
          </View>
          <Text style={styles.cardBody}>{props.body}</Text>
        </View>
      </View>
      <View style={styles.cardFooter}>
        {props.footer.map((f) => (
          <View key={f} style={styles.miniPill}><Text style={styles.miniPillText}>{f}</Text></View>
        ))}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.paper },
  // Welcome hero
  hero: { alignItems: 'center', paddingBottom: 26, overflow: 'hidden' },
  heroRing: { position: 'absolute', borderWidth: 1.5, borderColor: 'rgba(167,243,208,0.25)' },
  heroCoin: { position: 'absolute', width: 12, height: 12, borderRadius: 6, backgroundColor: C.gold, opacity: 0.85 },
  heroGlow: { position: 'absolute', top: 66, width: 230, height: 250, borderRadius: 115, backgroundColor: 'rgba(255,255,255,0.10)' },
  heroGreet: { fontSize: 19, fontWeight: '700', color: C.mint, marginTop: 12 },
  heroTitle: { fontSize: 42, fontWeight: '800', color: C.white, letterSpacing: -0.5, marginTop: 2 },
  heroTag: { fontSize: 15.5, color: C.heroDim, textAlign: 'center', lineHeight: 22, marginTop: 8, paddingHorizontal: 30 },
  dotsHero: { flexDirection: 'row', gap: 7, marginTop: 18 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.35)' },
  dotActiveLight: { backgroundColor: C.gold, width: 22 },
  welcomeBody: { paddingHorizontal: 24, paddingTop: 20 },
  langCard: { flexDirection: 'row', backgroundColor: C.white, borderRadius: 999, borderWidth: 1, borderColor: C.cardBorder, padding: 5 },
  langHalf: { flex: 1, paddingVertical: 11, borderRadius: 999, alignItems: 'center' },
  langHalfActive: { backgroundColor: C.emerald },
  langText: { fontSize: 16, fontWeight: '700', color: C.ink },
  langTextActive: { color: C.white },
  trustRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 20, paddingHorizontal: 2 },
  trustItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  trustText: { fontSize: 12.5, fontWeight: '600', color: C.muted },
  // Shared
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
  // Choice cards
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
  recTagText: { fontSize: 10, fontWeight: '800', color: C.goldText, letterSpacing: 0.5 },
  cardFooter: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 13 },
  miniPill: { backgroundColor: C.paper, borderWidth: 1, borderColor: C.cardBorder, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  miniPillText: { fontSize: 12, fontWeight: '600', color: C.muted },
});
