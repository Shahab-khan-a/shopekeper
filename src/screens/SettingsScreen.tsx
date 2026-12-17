import { CameraModal } from '@/components/CameraModal';
import { CurrencyPickerModal } from '@/components/CurrencyPickerModal';
import { ProductImage } from '@/components/ProductImage';
import { findCurrency } from '@/constants/currencies';
import { LEGAL_CONFIG, openLegalUrl } from '@/constants/legal';
import { BorderRadius, Colors, Shadows, Spacing, ThemeColors, Typography } from '@/constants/theme';
import { useShop } from '@/context/ShopContext';
import { GoogleDriveAuth, googleDriveService } from '@/services/googleDriveService';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import * as Linking from 'expo-linking';
import * as Sharing from 'expo-sharing';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  BackHandler,
  Dimensions,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  LayoutChangeEvent,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import type { Language } from '@/constants/translations';


// ─── Types ────────────────────────────────────────────────────────────────────
type Segment = 'profile' | 'settings';

// ─── Sub-components ───────────────────────────────────────────────────────────

/** A simple labeled row with optional right-side content */
const RowItem: React.FC<{
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  iconBg: string;
  label: string;
  sublabel?: string;
  children?: React.ReactNode;
  onPress?: () => void;
  theme: ThemeColors;
  last?: boolean;
}> = ({ icon, iconColor, iconBg, label, sublabel, children, onPress, theme, last }) => (
  <Pressable
    onPress={onPress}
    disabled={!onPress}
    style={({ pressed }) => [
      styles.rowItem,
      !last && { borderBottomWidth: 1, borderBottomColor: theme.border },
      pressed && onPress && { backgroundColor: theme.surfaceSubtle },
    ]}
  >
    <View style={[styles.rowIcon, { backgroundColor: iconBg }]}>
      <Ionicons name={icon} size={18} color={iconColor} />
    </View>
    <View style={styles.rowLabelWrap}>
      <Text style={[styles.rowLabel, { color: theme.text }]}>{label}</Text>
      {sublabel ? <Text style={[styles.rowSub, { color: theme.textMuted }]}>{sublabel}</Text> : null}
    </View>
    {children ? (
      <View style={styles.rowRight}>{children}</View>
    ) : onPress ? (
      <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
    ) : null}
  </Pressable>
);

/** Inline editable field inside a RowItem (kept for legacy/non-text rows) */
const InlineField: React.FC<{
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'phone-pad' | 'email-address' | 'numeric';
  onSubmitEditing?: () => void;
  onFocus?: () => void;
  theme: ThemeColors;
}> = ({ value, onChangeText, placeholder, keyboardType = 'default', onSubmitEditing, onFocus, theme }) => (
  <TextInput
    value={value}
    onChangeText={onChangeText}
    placeholder={placeholder}
    placeholderTextColor={theme.textMuted}
    keyboardType={keyboardType}
    onSubmitEditing={onSubmitEditing}
    onFocus={onFocus}
    style={[styles.inlineInput, { color: theme.text }]}
    textAlign="right"
  />
);

/**
 * StackedField — label on top row (icon + text), full-width input below.
 * Best-practice pattern for mobile settings forms.
 */
const StackedField: React.FC<{
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  iconBg: string;
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'phone-pad' | 'email-address' | 'numeric';
  multiline?: boolean;
  theme: ThemeColors;
  last?: boolean;
  onFocus?: () => void;
}> = ({ icon, iconColor, iconBg, label, value, onChangeText, placeholder, keyboardType = 'default', multiline = false, theme, last, onFocus }) => (
  <View
    style={[
      stackedStyles.fieldWrap,
      !last && { borderBottomWidth: 1, borderBottomColor: theme.border },
    ]}
  >
    {/* Label row */}
    <View style={stackedStyles.labelRow}>
      <View style={[stackedStyles.fieldIcon, { backgroundColor: iconBg }]}>
        <Ionicons name={icon} size={14} color={iconColor} />
      </View>
      <Text style={[stackedStyles.fieldLabel, { color: theme.textSecondary }]}>{label}</Text>
    </View>
    {/* Full-width input */}
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={theme.textMuted}
      keyboardType={keyboardType}
      multiline={multiline}
      onFocus={onFocus}
      style={[
        stackedStyles.fieldInput,
        {
          color: theme.text,
          backgroundColor: theme.background,
          borderColor: theme.border,
        },
        multiline && { minHeight: 70, textAlignVertical: 'top' },
      ]}
    />
  </View>
);

const stackedStyles = StyleSheet.create({
  fieldWrap: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fieldIcon: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.2,
    textTransform: 'uppercase',
  },
  fieldInput: {
    width: '100%',
    fontSize: 15,
    fontWeight: '500',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
  },
});

/** Section card wrapper */
const Section: React.FC<{ title: string; theme: ThemeColors; children: React.ReactNode }> = ({
  title,
  theme,
  children,
}) => (
  <View style={styles.sectionWrap}>
    <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>{title.toUpperCase()}</Text>
    <View style={[styles.sectionCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      {children}
    </View>
  </View>
);

// ─── Language Toggle ─────────────────────────────────────────────────────────
// 2-option (WhatsApp reminder language: en/ur) or 3-option (app language:
// en/ur/roman) segmented toggle — width and pill follow the option count.
const TOGGLE_H = 36;
const TOGGLE_PAD = 3;
const SEG_W = 80;

const LANG_LABELS: Record<Language, string> = { en: 'English', ur: 'اردو', roman: 'Roman Urdu' };

const LangDropdown: React.FC<{
  value: Language;
  onChange: (l: Language) => void;
  theme: ThemeColors;
  langs?: Language[];
}> = ({ value, onChange, theme, langs = ['en', 'ur', 'roman'] }) => {
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState({ top: 180, left: Spacing.md });
  const triggerRef = useRef<View>(null);

  const openMenu = () => {
    const MENU_W = 175;
    if (triggerRef.current) {
      const { width: winW, height: winH } = Dimensions.get('window');
      triggerRef.current.measureInWindow((px, py, pw, ph) => {
        const menuHeight = langs.length * 46 + 12;
        const openBelow = py + ph + 6 + menuHeight < winH - 24;
        const top = openBelow ? py + ph + 6 : Math.max(24, py - menuHeight - 6);
        const preferredLeft = px + pw - MENU_W;
        const left = Math.max(Spacing.md, Math.min(preferredLeft, winW - MENU_W - Spacing.md));
        setAnchor({ top, left });
        setOpen(true);
      });
    } else {
      setOpen(true);
    }
  };

  return (
    <>
      <View ref={triggerRef} collapsable={false}>
        <Pressable
          onPress={openMenu}
          accessibilityRole="button"
          style={({ pressed }) => [
            dropdownStyles.trigger,
            { backgroundColor: theme.surfaceSubtle, borderColor: theme.border },
            pressed && { opacity: 0.78 },
          ]}
        >
          <Text style={[dropdownStyles.triggerText, { color: theme.text }]} numberOfLines={1}>
            {LANG_LABELS[value]}
          </Text>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={14} color={theme.textMuted} />
        </Pressable>
      </View>

      <Modal transparent visible={open} animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={dropdownStyles.backdropWrap}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />
          <View
            style={[
              dropdownStyles.menu,
              {
                top: anchor.top,
                left: anchor.left,
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            {langs.map((lang, idx) => {
              const active = lang === value;
              return (
                <React.Fragment key={lang}>
                  {idx > 0 && <View style={[dropdownStyles.divider, { backgroundColor: theme.border }]} />}
                  <Pressable
                    onPress={() => {
                      setOpen(false);
                      if (lang !== value) onChange(lang);
                    }}
                    style={({ pressed }) => [
                      dropdownStyles.option,
                      active && { backgroundColor: theme.primaryLight },
                      pressed && { opacity: 0.8 },
                    ]}
                  >
                    <Text
                      style={[
                        dropdownStyles.optionText,
                        { color: active ? theme.primary : theme.text },
                        active && { fontWeight: '700' },
                      ]}
                    >
                      {LANG_LABELS[lang]}
                    </Text>
                    {active && <Ionicons name="checkmark" size={16} color={theme.primary} />}
                  </Pressable>
                </React.Fragment>
              );
            })}
          </View>
        </View>
      </Modal>
    </>
  );
};

const dropdownStyles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    height: 36,
    minWidth: 120,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  triggerText: {
    fontSize: 13,
    fontWeight: '600',
  },
  backdropWrap: {
    flex: 1,
  },
  menu: {
    position: 'absolute',
    minWidth: 175,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 4,
    paddingHorizontal: 4,
    ...Shadows.md,
    elevation: 8,
  },
  divider: {
    height: 1,
    marginHorizontal: 8,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
  },
  optionText: {
    fontSize: 14,
    fontWeight: '500',
  },
});

const LangToggle: React.FC<{
  value: Language;
  onChange: (l: Language) => void;
  theme: ThemeColors;
  langs?: Language[];
}> = ({ value, onChange, theme, langs = ['en', 'ur', 'roman'] }) => {
  const count = langs.length;
  const toggleW = SEG_W * count;
  const pillW = (toggleW - TOGGLE_PAD * 2) / count;
  const indexOf = (l: Language) => Math.max(0, langs.indexOf(l));
  const anim = useRef(new Animated.Value(indexOf(value))).current;
  const animateTo = (l: Language) =>
    Animated.spring(anim, { toValue: indexOf(l), damping: 18, stiffness: 220, mass: 0.6, useNativeDriver: false }).start();
  const handlePress = (lang: Language) => {
    if (lang === value) return;
    onChange(lang);
    animateTo(lang);
  };
  useEffect(() => {
    animateTo(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  const pillX = anim.interpolate({
    inputRange: langs.map((_, i) => i),
    outputRange: langs.map((_, i) => i * pillW),
  });
  return (
    <View style={[toggleStyles.track, { backgroundColor: theme.surfaceSubtle, borderColor: theme.border, width: toggleW }]}>
      <Animated.View pointerEvents="none" style={[toggleStyles.pill, { backgroundColor: theme.primary, width: pillW, height: TOGGLE_H - TOGGLE_PAD * 2, transform: [{ translateX: pillX }] }]} />
      {langs.map((lang) => (
        <Pressable key={lang} onPress={() => handlePress(lang)} style={toggleStyles.option}>
          <Text style={[toggleStyles.optionText, { color: value === lang ? '#fff' : theme.textMuted, fontSize: count === 3 ? 11 : 12.5 }]}>
            {LANG_LABELS[lang]}
          </Text>
        </Pressable>
      ))}
    </View>
  );
};

// ─── Dark Mode Toggle ─────────────────────────────────────────────────────────
const DM_W = 160;
const DM_H = 36;
const DM_PAD = 3;
const DM_PILL_W = (DM_W - DM_PAD * 2) / 2;

const DarkToggle: React.FC<{ value: boolean; onChange: (v: boolean) => void; theme: ThemeColors }> = ({ value, onChange, theme }) => {
  const { t } = useShop();
  const anim = useRef(new Animated.Value(value ? 1 : 0)).current;
  const handlePress = (dark: boolean) => {
    if (dark === value) return;
    onChange(dark);
    Animated.spring(anim, { toValue: dark ? 1 : 0, damping: 18, stiffness: 220, mass: 0.6, useNativeDriver: false }).start();
  };
  useEffect(() => {
    Animated.spring(anim, { toValue: value ? 1 : 0, damping: 18, stiffness: 220, mass: 0.6, useNativeDriver: false }).start();
  }, [value]);
  const pillX = anim.interpolate({ inputRange: [0, 1], outputRange: [0, DM_PILL_W] });
  const lightActive = !value;
  const darkActive = value;
  return (
    <View style={[toggleStyles.track, { backgroundColor: theme.surfaceSubtle, borderColor: theme.border, width: DM_W }]}>
      <Animated.View pointerEvents="none" style={[toggleStyles.pill, { backgroundColor: darkActive ? '#6366F1' : theme.primary, width: DM_PILL_W, height: DM_H - DM_PAD * 2, transform: [{ translateX: pillX }] }]} />
      <Pressable onPress={() => handlePress(false)} style={toggleStyles.option}>
        <Ionicons name="sunny" size={13} color={lightActive ? '#fff' : theme.textMuted} />
        <Text style={[toggleStyles.optionText, { color: lightActive ? '#fff' : theme.textMuted }]}>{t('setLightMode')}</Text>
      </Pressable>
      <Pressable onPress={() => handlePress(true)} style={toggleStyles.option}>
        <Ionicons name="moon" size={13} color={darkActive ? '#fff' : theme.textMuted} />
        <Text style={[toggleStyles.optionText, { color: darkActive ? '#fff' : theme.textMuted }]}>{t('setDarkMode')}</Text>
      </Pressable>
    </View>
  );
};

const toggleStyles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    borderRadius: 999,
    borderWidth: 1,
    padding: TOGGLE_PAD,
    position: 'relative',
    overflow: 'hidden',
    alignItems: 'center',
  },
  pill: {
    position: 'absolute',
    top: TOGGLE_PAD,
    left: TOGGLE_PAD,
    borderRadius: 999,
  },
  option: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    zIndex: 1,
    height: TOGGLE_H - TOGGLE_PAD * 2,
  },
  optionText: {
    fontSize: 12,
    fontWeight: '700',
  },
});

// ─── Main Screen ──────────────────────────────────────────────────────────────
export const SettingsScreen: React.FC = () => {
  const {
    settings,
    updateSettings,
    clearStoreData,
    loadDemoData,
    switchToRealShop,
    isDemoMode,
    exportDataJSON,
    importDataJSON,
    language,
    setLanguage,
    t,
    setActiveTab,
    products,
    todaySalesTotal,
    khata,
    user,
    authLoading,
    syncStatus,
    signInWithGoogle,
    logout,
    deleteAccount,
    syncNow,
    showAlert,
    requestDayEnd,
  } = useShop();

  const theme = settings.darkMode ? Colors.dark : Colors.light;

  const [activeSegment, setActiveSegment] = useState<Segment>('profile');
  const [segContainerWidth, setSegContainerWidth] = useState(0);
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const forceSyncSettingsRef = useRef(false);
  const segAnim = useRef(new Animated.Value(0)).current;

  const handleSegmentPress = (seg: Segment) => {
    if (seg === activeSegment) return;
    setActiveSegment(seg);
    const toValue = seg === 'profile' ? 0 : 1;
    Animated.spring(segAnim, {
      toValue,
      damping: 18,
      stiffness: 200,
      mass: 0.7,
      useNativeDriver: false,
    }).start();
  };
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isCurrencyPickerOpen, setIsCurrencyPickerOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const [showImportBox, setShowImportBox] = useState(false);
  // Status List A (Settings cycle): daily-goal inline editor + U9 PIN gate
  const [goalEditing, setGoalEditing] = useState(false);
  const [goalDraft, setGoalDraft] = useState('');
  const [pinGate, setPinGate] = useState<'set' | 'verify' | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);

  // Google Drive Backup
  const [driveAuth, setDriveAuth] = useState<GoogleDriveAuth | null>(null);
  const [driveLoading, setDriveLoading] = useState(false);
  const [driveBackupLoading, setDriveBackupLoading] = useState(false);
  const [driveBackupSuccess, setDriveBackupSuccess] = useState<string | null>(null);

  useEffect(() => {
    googleDriveService.getSavedAuth().then(setDriveAuth);
  }, []);

  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const scrollViewRef = useRef<ScrollView>(null);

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

  // Profile fields (shop logo & store identity)
  const isGoogleAvatar = (url?: string | null) => !!url && url.includes('googleusercontent.com/a/');
  const cleanInitialPhoto = settings.profileImage && !isGoogleAvatar(settings.profileImage) ? settings.profileImage : '';
  const [profileImage, setProfileImage] = useState(cleanInitialPhoto);
  const [shopName, setShopName] = useState(settings.shopName);
  const [shopNameUrdu, setShopNameUrdu] = useState(settings.shopNameUrdu);
  const [ownerName, setOwnerName] = useState(settings.ownerName || user?.displayName || '');
  const [businessType, setBusinessType] = useState(settings.businessType || 'Kiryana & General Store');
  const [phone, setPhone] = useState(settings.phone);
  const [alternatePhone, setAlternatePhone] = useState(settings.alternatePhone || '');
  const [email, setEmail] = useState(settings.email || user?.email || '');
  const [address, setAddress] = useState(settings.address);
  const [city, setCity] = useState(settings.city || '');
  const [taxNumber, setTaxNumber] = useState(settings.taxNumber || '');
  const [paymentDetails, setPaymentDetails] = useState(settings.paymentDetails || '');
  const [businessHours, setBusinessHours] = useState(settings.businessHours || '');

  // Preferences fields (currency is saved straight from the picker)
  const selectedCurrency = findCurrency(settings.currencyCode, settings.currencySymbol);
  const [footerNote, setFooterNote] = useState(settings.footerNote);
  const [footerNoteUrdu, setFooterNoteUrdu] = useState(settings.footerNoteUrdu);
  const [lowStockThreshold, setLowStockThreshold] = useState(settings.lowStockThreshold.toString());

  // Detect whether user has modified any form field compared to current saved settings
  const isFormDirty =
    shopName.trim() !== (settings.shopName || '').trim() ||
    shopNameUrdu.trim() !== (settings.shopNameUrdu || '').trim() ||
    ownerName.trim() !== (settings.ownerName || user?.displayName || '').trim() ||
    businessType.trim() !== (settings.businessType || 'Kiryana & General Store').trim() ||
    phone.trim() !== (settings.phone || '').trim() ||
    alternatePhone.trim() !== (settings.alternatePhone || '').trim() ||
    email.trim() !== (settings.email || user?.email || '').trim() ||
    address.trim() !== (settings.address || '').trim() ||
    city.trim() !== (settings.city || '').trim() ||
    taxNumber.trim() !== (settings.taxNumber || '').trim() ||
    paymentDetails.trim() !== (settings.paymentDetails || '').trim() ||
    businessHours.trim() !== (settings.businessHours || '').trim() ||
    footerNote.trim() !== (settings.footerNote || '').trim() ||
    footerNoteUrdu.trim() !== (settings.footerNoteUrdu || '').trim() ||
    lowStockThreshold.trim() !== (settings.lowStockThreshold || 5).toString().trim() ||
    profileImage.trim() !== (settings.profileImage && !isGoogleAvatar(settings.profileImage) ? settings.profileImage : '').trim();

  // Synchronize form fields whenever settings or user updates (e.g. from Firebase sync), protecting active user edits
  useEffect(() => {
    if (isFormDirty && !forceSyncSettingsRef.current) return;
    forceSyncSettingsRef.current = false;
    setProfileImage(settings.profileImage && !isGoogleAvatar(settings.profileImage) ? settings.profileImage : '');
    setShopName(settings.shopName);
    setShopNameUrdu(settings.shopNameUrdu);
    setOwnerName(settings.ownerName || user?.displayName || '');
    setBusinessType(settings.businessType || 'Kiryana & General Store');
    setPhone(settings.phone);
    setAlternatePhone(settings.alternatePhone || '');
    setEmail(settings.email || user?.email || '');
    setAddress(settings.address);
    setCity(settings.city || '');
    setTaxNumber(settings.taxNumber || '');
    setPaymentDetails(settings.paymentDetails || '');
    setBusinessHours(settings.businessHours || '');
    setFooterNote(settings.footerNote);
    setFooterNoteUrdu(settings.footerNoteUrdu);
    setLowStockThreshold(settings.lowStockThreshold.toString());
  }, [settings, user, isFormDirty]);

  // Prompt unsaved changes warning using reusable AlertModal
  const promptUnsavedChanges = () => {
    showAlert({
      type: 'warning',
      title: t('setUnsavedTitle'),
      message: t('setUnsavedMsg'),
      buttons: [
        {
          text: t('setSaveExit'),
          style: 'primary',
          icon: 'checkmark-circle',
          onPress: async () => {
            await handleSave();
            setActiveTab('dashboard');
          },
        },
        {
          text: t('setDiscardChanges'),
          style: 'destructive',
          icon: 'trash-outline',
          onPress: () => {
            setActiveTab('dashboard');
          },
        },
        {
          text: t('setKeepEditing'),
          style: 'cancel',
        },
      ],
    });
  };

  // Handle back button press with dirty check
  const handleBackPress = () => {
    if (isFormDirty) {
      promptUnsavedChanges();
    } else {
      setActiveTab('dashboard');
    }
  };

  // Intercept hardware back button on Android
  useEffect(() => {
    const onHardwareBack = () => {
      if (isCameraOpen) {
        setIsCameraOpen(false);
        return true;
      }
      if (isCurrencyPickerOpen) {
        setIsCurrencyPickerOpen(false);
        return true;
      }
      if (showImportBox) {
        setShowImportBox(false);
        return true;
      }
      if (isFormDirty) {
        promptUnsavedChanges();
      } else {
        setActiveTab('dashboard');
      }
      return true;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onHardwareBack);
    return () => sub.remove();
  }, [isCameraOpen, isCurrencyPickerOpen, showImportBox, isFormDirty, setActiveTab]);

  // ── Handlers ────────────────────────────────────────────────────────────────
  const pickImage = async () => {
    try {
      if (Platform.OS !== 'web') {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          showAlert({
            type: 'warning',
            title: t('warningAlert'),
            message: t('setGalleryPermission'),
          });
          return;
        }
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      if (!result.canceled && result.assets?.[0]?.uri) {
        handleLogoSelected(result.assets[0].uri);
      }
    } catch (e) {
      console.warn('Image picker error:', e);
    }
  };

  const toPersistentDataUrl = async (uri: string): Promise<string> => {
    if (!uri || uri.startsWith('data:')) return uri;
    try {
      const res = await fetch(uri);
      const blob = await res.blob();
      return new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve((reader.result as string) || uri);
        reader.onerror = () => resolve(uri);
        reader.readAsDataURL(blob);
      });
    } catch {
      return uri;
    }
  };

  const handleLogoSelected = async (localUri: string) => {
    try {
      const persistentUri = await toPersistentDataUrl(localUri);
      setProfileImage(persistentUri);
      await updateSettings({ profileImage: persistentUri });

      // Upload directly to Google Drive if connected
      const auth = await googleDriveService.getSavedAuth();
      if (auth) {
        googleDriveService
          .uploadProfileLogo(persistentUri)
          .then(async (driveUrl) => {
            if (driveUrl) {
              setProfileImage(driveUrl);
              await updateSettings({ profileImage: driveUrl });
            }
          })
          .catch((e) => console.warn('[SettingsScreen] Drive logo upload error:', e));
      }
    } catch (e) {
      console.warn('[SettingsScreen] Logo select error:', e);
    }
  };

  const reminderLang = settings.whatsappReminderLanguage || 'en';
  const isUrduReminder = reminderLang === 'ur';

  const defaultReminderUrdu = useMemo(() => {
    const shopUr = settings.shopNameUrdu || settings.shopName || 'دکان کا نام';
    const phoneUr = settings.phone || '0300-1234567';
    return `السلام علیکم احمد صاحب!\nامید ہے آپ بخیریت ہوں گے۔\n\nیہ ایک شائستہ یاد دہانی ہے کہ *${shopUr}* پر آپ کا کل واجب الادا بقایا ادھار:\n👉 *${settings.currencySymbol} 2,500* ہے۔\n\nبرائے مہربانی سہولت کے مطابق تشریف لا کر رقم ادا فرما دیں۔\n\nشکریہ و جزاک اللہ!\n*${settings.shopName}*\n📞 ${phoneUr}`;
  }, [settings.shopName, settings.shopNameUrdu, settings.phone, settings.currencySymbol]);

  const defaultReminderEnglish = useMemo(() => {
    const shopEn = settings.shopName || 'Shop Name';
    const phoneEn = settings.phone || '0300-1234567';
    return `Dear Ahmed,\n\nHope you are doing well.\n\nThis is a gentle reminder from *${shopEn}* regarding your pending balance:\n👉 *${settings.currencySymbol} 2,500*\n\nKindly arrange for the payment at your earliest convenience.\n\nThank you!\n*${shopEn}*\n📞 ${phoneEn}`;
  }, [settings.shopName, settings.phone, settings.currencySymbol]);

  const customUr = settings.whatsappReminderCustomUr?.trim() ? settings.whatsappReminderCustomUr : undefined;
  const customEn = settings.whatsappReminderCustomEn?.trim() ? settings.whatsappReminderCustomEn : undefined;

  const defaultTemplate = isUrduReminder ? defaultReminderUrdu : defaultReminderEnglish;

  const activeReminderText = isUrduReminder
    ? (customUr ?? defaultReminderUrdu)
    : (customEn ?? defaultReminderEnglish);

  const [reminderDraft, setReminderDraft] = useState(activeReminderText);
  const isReminderFocusedRef = useRef(false);

  // Synchronize draft when active template/language changes, but NEVER while the user is actively typing/focused
  useEffect(() => {
    if (!isReminderFocusedRef.current) {
      setReminderDraft(activeReminderText);
    }
  }, [activeReminderText]);

  // Live customization indicator: matches either the active draft or saved setting compared against default
  const isReminderCustomized = Boolean(
    (reminderDraft.trim() && reminderDraft.trim() !== defaultTemplate.trim()) ||
    (isUrduReminder
      ? (customUr && customUr.trim() !== defaultTemplate.trim())
      : (customEn && customEn.trim() !== defaultTemplate.trim()))
  );

  const commitReminderText = useCallback(() => {
    const trimmed = reminderDraft.trim();
    const isDefault = !trimmed || trimmed === defaultTemplate.trim();
    if (isUrduReminder) {
      updateSettings({ whatsappReminderCustomUr: isDefault ? undefined : reminderDraft });
    } else {
      updateSettings({ whatsappReminderCustomEn: isDefault ? undefined : reminderDraft });
    }
  }, [reminderDraft, defaultTemplate, isUrduReminder, updateSettings]);

  const handleReminderLangChange = (newLang: 'en' | 'ur') => {
    // Before switching language, commit current draft to its current language so edits aren't lost
    commitReminderText();
    isReminderFocusedRef.current = false;
    updateSettings({ whatsappReminderLanguage: newLang });
  };

  const handleResetReminderText = () => {
    isReminderFocusedRef.current = false;
    if (isUrduReminder) {
      updateSettings({ whatsappReminderCustomUr: undefined });
      setReminderDraft(defaultReminderUrdu);
    } else {
      updateSettings({ whatsappReminderCustomEn: undefined });
      setReminderDraft(defaultReminderEnglish);
    }
    showAlert({
      type: 'info',
      title: t('setResetDefaultTitle'),
      message: t('setResetDefaultMsg'),
    });
  };

  const handleSyncGoogleProfile = () => {
    if (!user) return;
    if (user.displayName) {
      setOwnerName(user.displayName);
      if (!shopName || shopName === 'My Store' || shopName === 'Madina Super Store') {
        setShopName(`${user.displayName}'s Store`);
      }
      if (!shopNameUrdu || shopNameUrdu === 'میری دکان' || shopNameUrdu === 'مدینہ سپر اسٹور اینڈ کریانہ') {
        setShopNameUrdu(`${user.displayName} اسٹور`);
      }
    }
    if (user.email) setEmail(user.email);
    showAlert({
      type: 'success',
      title: t('setGoogleSyncedTitle'),
      message: t('setGoogleSyncedMsg'),
    });
  };

  const handleRemovePhoto = async () => {
    setProfileImage('');
    await updateSettings({ profileImage: undefined });
  };

  const handleSave = async () => {
    commitReminderText();
    setIsSaving(true);
    try {
      await updateSettings({
        profileImage: profileImage.trim() || undefined,
        shopName: shopName.trim(),
        shopNameUrdu: shopNameUrdu.trim(),
        ownerName: ownerName.trim(),
        businessType: businessType.trim(),
        phone: phone.trim(),
        alternatePhone: alternatePhone.trim(),
        email: email.trim(),
        address: address.trim(),
        city: city.trim(),
        taxNumber: taxNumber.trim(),
        paymentDetails: paymentDetails.trim(),
        businessHours: businessHours.trim(),
        footerNote: footerNote.trim(),
        footerNoteUrdu: footerNoteUrdu.trim(),
        lowStockThreshold: parseInt(lowStockThreshold, 10) || 5,
      });
      showAlert({
        type: 'success',
        title: t('success'),
        message: t('settingsSaved'),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleExport = async () => {
    const jsonStr = exportDataJSON();
    const fileName = `shopkeeper_backup_${new Date().toISOString().slice(0, 10)}.json`;
    if (Platform.OS === 'web') {
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
    } else {
      try {
        const path = `${FileSystem.cacheDirectory}${fileName}`;
        await FileSystem.writeAsStringAsync(path, jsonStr, { encoding: FileSystem.EncodingType.UTF8 });
        await Sharing.shareAsync(path, { mimeType: 'application/json', dialogTitle: t('setSaveBackupFile') });
        showAlert({
          type: 'success',
          title: t('setBackupReady'),
          message: t('setBackupReadyMsg'),
        });
      } catch {
        showAlert({
          type: 'error',
          title: t('error'),
          message: t('setExportFailMsg'),
        });
      }
    }
  };

  const handleImportFromFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: Platform.OS === 'web' ? 'application/json' : '*/*',
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      let jsonStr: string;
      if (Platform.OS === 'web') {
        const res = await fetch(asset.uri);
        jsonStr = await res.text();
      } else {
        jsonStr = await FileSystem.readAsStringAsync(asset.uri, { encoding: FileSystem.EncodingType.UTF8 });
      }
      const success = await importDataJSON(jsonStr);
      if (success) {
        showAlert({
          type: 'success',
          title: t('success'),
          message: t('setDataRestored'),
        });
        setShowImportBox(false);
      } else {
        showAlert({
          type: 'error',
          title: t('error'),
          message: t('setInvalidBackup'),
        });
      }
    } catch {
      showAlert({
        type: 'error',
        title: t('error'),
        message: t('setImportReadFail'),
      });
    }
  };


  // U9: reset is guarded by a keeper-set PIN. Only the SHA-256 hash is
  // stored (AsyncStorage), never the PIN itself. First use sets the PIN.
  const RESET_PIN_KEY = '@shopkeeper_reset_pin_hash';
  const openResetGate = async () => {
    try {
      const stored = await AsyncStorage.getItem(RESET_PIN_KEY);
      setPinInput('');
      setPinGate(stored ? 'verify' : 'set');
    } catch {
      setPinGate('set');
    }
  };
  const submitPinGate = async () => {
    const pin = pinInput.trim();
    if (!/^\d{4,6}$/.test(pin)) {
      showAlert({ type: 'warning', title: t('warningAlert'), message: t('setPinInvalid') });
      return;
    }
    try {
      const hash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, pin);
      if (pinGate === 'set') {
        await AsyncStorage.setItem(RESET_PIN_KEY, hash);
        setPinGate(null);
        handleReset();
      } else {
        const stored = await AsyncStorage.getItem(RESET_PIN_KEY);
        if (stored === hash) {
          setPinGate(null);
          handleReset();
        } else {
          showAlert({ type: 'error', title: t('error'), message: t('setPinWrong') });
        }
      }
    } catch {
      showAlert({ type: 'error', title: t('error'), message: t('setPinWrong') });
    }
  };

  const handleReset = () => {
    const confirmMsg = t('resetConfirm');
    showAlert({
      type: 'danger',
      title: t('warningAlert'),
      message: confirmMsg,
      buttons: [
        {
          text: t('confirm'),
          style: 'destructive',
          icon: 'trash-outline',
          onPress: async () => {
            forceSyncSettingsRef.current = true;
            await clearStoreData();
            showAlert({
              type: 'success',
              title: t('success'),
              message: t('setDataCleared'),
            });
          },
        },
        { text: t('cancel'), style: 'cancel' },
      ],
    });
  };

  const handleLoadDemoData = () => {
    showAlert({
      type: 'info',
      title: t('setDemoTitle'),
      message: t('setDemoMsg'),
      buttons: [
        {
          text: t('setDemoLoadBtn'),
          icon: 'sparkles-outline',
          onPress: async () => {
            forceSyncSettingsRef.current = true;
            await loadDemoData();
            showAlert({
              type: 'success',
              title: t('success'),
              message: t('setDemoLoadedMsg'),
            });
          },
        },
        { text: t('cancel'), style: 'cancel' },
      ],
    });
  };

  const handleSwitchToRealShop = () => {
    showAlert({
      type: 'info',
      title: t('setStartFreshConfirmTitle'),
      message: t('setStartFreshConfirmMsg'),
      buttons: [
        {
          text: t('setStartFreshConfirmBtn'),
          icon: 'storefront-outline',
          onPress: async () => {
            forceSyncSettingsRef.current = true;
            await switchToRealShop();
            showAlert({
              type: 'success',
              title: t('success'),
              message: t('setStartFreshDoneMsg'),
            });
          },
        },
        { text: t('cancel'), style: 'cancel' },
      ],
    });
  };

  const handleGoogleSignIn = async () => {
    try {
      setGoogleLoading(true);
      const res = await signInWithGoogle();
      if (!res.success) {
        showAlert({
          type: 'error',
          title: t('error'),
          message: res.error || t('setGoogleSignInFail'),
        });
      } else {
        showAlert({
          type: 'success',
          title: t('success'),
          message: t('setGoogleConnectedMsg'),
        });
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleLogout = () => {
    showAlert({
      type: 'warning',
      title: t('confirm'),
      message: t('setSignOutConfirmMsg'),
      buttons: [
        {
          text: t('signOut'),
          style: 'destructive',
          icon: 'log-out-outline',
          onPress: async () => {
            try {
              setIsLoggingOut(true);
              await logout();
            } catch (err: any) {
              showAlert({
                type: 'error',
                title: t('error'),
                message: err?.message || t('setSignOutFail'),
              });
            } finally {
              setIsLoggingOut(false);
            }
          },
        },
        { text: t('cancel'), style: 'cancel' },
      ],
    });
  };

  const handleDeleteAccount = () => {
    const confirmMsg = t('deleteAccountConfirm');
    showAlert({
      type: 'danger',
      title: t('warningAlert'),
      message: confirmMsg,
      buttons: [
        {
          text: t('deleteAccount'),
          style: 'destructive',
          icon: 'trash-outline',
          onPress: async () => {
            try {
              setIsDeletingAccount(true);
              const res = await deleteAccount();
              if (!res.success) {
                showAlert({
                  type: 'error',
                  title: t('error'),
                  message: res.error || t('setDeleteAccountFail'),
                });
              } else {
                showAlert({
                  type: 'success',
                  title: t('success'),
                  message: t('deleteAccountSuccess'),
                });
              }
            } catch (err: any) {
              showAlert({
                type: 'error',
                title: t('error'),
                message: err?.message || t('setDeleteAccountFail'),
              });
            } finally {
              setIsDeletingAccount(false);
            }
          },
        },
        { text: t('cancel'), style: 'cancel' },
      ],
    });
  };

    const handleSyncNow = async () => {
    const res = await syncNow();
    const isSuccess = res ? res.success : true;
    showAlert({
      type: isSuccess ? 'success' : 'error',
      title: isSuccess ? t('success') : t('error'),
      message: isSuccess
        ? t('setSyncSuccessMsg')
        : `${t('setSyncErrorPre')}${res?.error || t('setSyncFailedWord')}`,
    });
  };

  const handleConnectDrive = async () => {
    setDriveLoading(true);
    try {
      const res = await googleDriveService.connect();
      if (res.success && res.user) {
        setDriveAuth(res.user);
        showAlert({
          type: 'success',
          title: t('success'),
          message: t('setDriveConnectedMsg'),
        });
      } else {
        showAlert({
          type: 'error',
          title: t('error'),
          message: res.error || t('setDriveConnectFail'),
        });
      }
    } catch (e: any) {
      console.error('[SettingsScreen] Drive connect error:', e);
    } finally {
      setDriveLoading(false);
    }
  };

  const handleDisconnectDrive = async () => {
    const confirmMsg = t('setDriveDisconnectConfirm');
    showAlert({
      type: 'warning',
      title: t('confirm'),
      message: confirmMsg,
      buttons: [
        {
          text: t('yes'),
          style: 'destructive',
          onPress: async () => {
            await googleDriveService.disconnect();
            setDriveAuth(null);
            showAlert({
              type: 'info',
              title: t('setDisconnectedTitle'),
              message: t('setDriveDisconnectedMsg'),
            });
          },
        },
        { text: t('no'), style: 'cancel' },
      ],
    });
  };

  const handleBackupToDrive = async () => {
    if (!driveAuth) {
      await handleConnectDrive();
      return;
    }
    setDriveBackupLoading(true);
    setDriveBackupSuccess(null);
    try {
      const jsonStr = exportDataJSON();
      const res = await googleDriveService.uploadStoreBackup(jsonStr);
      setDriveBackupSuccess(res.name);
      showAlert({
        type: 'success',
        title: t('success'),
        message: `${t('setDriveBackupPre')}${res.name}`,
      });
    } catch (e: any) {
      console.error('[SettingsScreen] Drive backup error:', e);
      const err = e?.message || t('setDriveBackupFail');
      if (err.includes('Google Drive API has not been used') || err.includes('disabled')) {
        showAlert({
          type: 'warning',
          title: t('setDriveUnavailableTitle'),
          message: t('setDriveUnavailableMsg'),
          buttons: [
            {
              text: t('setContactSupport'),
              style: 'primary',
              icon: 'mail-outline',
              onPress: () => {
                Linking.openURL('mailto:techflow0500@gmail.com?subject=Google%20Drive%20Backup%20Issue').catch(() => {});
              },
            },
            { text: t('cancel'), style: 'cancel' },
          ],
        });
      } else {
        showAlert({
          type: 'error',
          title: t('error'),
          message: err,
        });
      }
    } finally {
      setDriveBackupLoading(false);
    }
  };

  const handleOpenDriveFolder = async () => {
    try {
      const rootId = await googleDriveService.getRootFolderId();
      const folderUrl = rootId
        ? `https://drive.google.com/drive/folders/${rootId}`
        : 'https://drive.google.com/drive/my-drive';
      if (Platform.OS === 'web') {
        window.open(folderUrl, '_blank');
      } else {
        Linking.openURL(folderUrl).catch((err) =>
          console.warn('Could not open drive URL:', err)
        );
      }
    } catch {
      const folderUrl = 'https://drive.google.com/drive/my-drive';
      if (Platform.OS === 'web') {
        window.open(folderUrl, '_blank');
      } else {
        Linking.openURL(folderUrl).catch(() => { });
      }
    }
  };

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* ── Top Emerald Canopy (Seamless continuation from ShopHeader) ── */}
      <View style={[styles.heroCanopy, { backgroundColor: theme.heroBg }]}>
        <View style={styles.heroInner}>
          <View style={styles.header}>
            <Pressable
              onPress={handleBackPress}
              style={({ pressed }) => [
                styles.backBtn,
                pressed && { opacity: 0.7, transform: [{ scale: 0.95 }] },
              ]}
              hitSlop={8}
              accessibilityLabel={t('setBackToHome')}
            >
              <Ionicons name={language === 'ur' ? 'arrow-forward' : 'arrow-back'} size={18} color="#FFFFFF" />
              <Text style={styles.backBtnText}>{t('setBack')}</Text>
            </Pressable>

            <Text
              style={styles.headerTitle}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {t('settingsTitle')}
            </Text>

            {/* Spacer to keep title centred */}
            <View style={styles.headerSpacer} />
          </View>
        </View>
      </View>

      <ScrollView
        ref={scrollViewRef}
        style={[styles.container, { backgroundColor: theme.background }]}
        contentContainerStyle={[
          styles.content,
          { flexGrow: 1, paddingBottom: keyboardHeight > 0 ? keyboardHeight + 40 : 80 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        nestedScrollEnabled={true}
        scrollEventThrottle={16}
      >

        {/* ── Day-End tally — moved here from the Home grid (2026-12-06) ── */}
        <Pressable
          onPress={() => {
            requestDayEnd();
            setActiveTab('dashboard');
          }}
          style={({ pressed }) => [
            styles.dayEndRow,
            { backgroundColor: theme.surface, borderColor: theme.border },
            pressed && { opacity: 0.85 },
          ]}
        >
          <View
            style={[
              styles.dayEndIcon,
              { backgroundColor: settings.darkMode ? 'rgba(217, 119, 6, 0.18)' : '#FBF0D9' },
            ]}
          >
            <Ionicons name="moon" size={19} color="#D97706" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.dayEndTitle, { color: theme.text }]}>{t('dashDayEnd')}</Text>
            <Text style={[styles.dayEndSub, { color: theme.textSecondary }]}>
              {t('dayendTitle')}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={theme.textSecondary} />
        </Pressable>

        {/* ── Account / Guest status ───────────────────────────────────────── */}
        {user ? (
          <View
            style={[
              styles.cloudTopBanner,
              {
                backgroundColor: settings.darkMode ? '#064E3B22' : '#F0FDF4',
                borderColor: '#86EFAC',
              },
            ]}
          >
            <View style={styles.cloudTopBannerLeft}>
              <View style={[styles.cloudTopIcon, { backgroundColor: '#DCFCE7' }]}>
                <Ionicons name="cloud-done" size={18} color="#15803D" />
              </View>
              <View style={styles.cloudTopTextWrap}>
                <Text style={[styles.cloudTopTitle, { color: theme.text }]} numberOfLines={1}>
                  {user.displayName || user.email}
                </Text>
                <Text style={[styles.cloudTopSub, { color: '#16A34A' }]} numberOfLines={1}>
                  {syncStatus === 'syncing'
                    ? t('setSyncingCloud')
                    : syncStatus === 'synced'
                      ? t('setConnectedBackedUp')
                      : t('setConnectedPending')}
                </Text>
              </View>
            </View>
            <View style={styles.cloudTopBannerRight}>
              <Ionicons name="checkmark-circle" size={18} color="#16A34A" />
            </View>
          </View>
        ) : (
          <View
            style={[
              styles.guestAccountCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <View style={styles.guestAccountHeader}>
              <View style={[styles.guestModeBadge, { backgroundColor: theme.surfaceSubtle, borderColor: theme.border }]}>
                <Ionicons name="person-outline" size={14} color={theme.textSecondary} />
                <Text style={[styles.guestModeBadgeText, { color: theme.textSecondary }]}>
                  {t('setGuestMode')}
                </Text>
              </View>
            </View>

            <Text style={[styles.guestAccountTitle, { color: theme.text }]}>
              {t('setGuestTitle')}
            </Text>
            <Text style={[styles.guestAccountSub, { color: theme.textMuted }]}>
              {t('setGuestSub')}
            </Text>

            <View style={styles.guestBenefitsRow}>
              {[
                { icon: 'shield-checkmark-outline' as const, label: t('setBenefitBackup') },
                { icon: 'sync-outline' as const, label: t('setBenefitSync') },
                { icon: 'phone-portrait-outline' as const, label: t('setBenefitMultiDevice') },
              ].map((b) => (
                <View key={b.label} style={[styles.guestBenefitChip, { backgroundColor: theme.surfaceSubtle, borderColor: theme.border }]}>
                  <Ionicons name={b.icon} size={13} color={theme.primary} />
                  <Text style={[styles.guestBenefitChipText, { color: theme.textSecondary }]}>{b.label}</Text>
                </View>
              ))}
            </View>

            <Pressable
              onPress={handleGoogleSignIn}
              disabled={googleLoading || authLoading}
              style={({ pressed }) => [
                styles.guestSignInBtn,
                (pressed || googleLoading || authLoading) && { opacity: 0.88 },
              ]}
            >
              {googleLoading || authLoading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <View style={styles.guestGoogleIconBox}>
                    <Ionicons name="logo-google" size={16} color="#EA4335" />
                  </View>
                  <Text style={styles.guestSignInBtnText}>
                    {t('setGuestGoogleBtn')}
                  </Text>
                </>
              )}
            </Pressable>

            <View style={styles.guestLegalRow}>
              <Text style={[styles.guestLegalText, { color: theme.textMuted }]}>
                {t('setAgreePre')}
              </Text>
              <Pressable onPress={() => openLegalUrl(LEGAL_CONFIG.privacyPolicyUrl)} hitSlop={6}>
                <Text style={[styles.guestLegalLink, { color: '#0284C7' }]}>
                  {t('privacyPolicy')}
                </Text>
              </Pressable>
              <Text style={[styles.guestLegalText, { color: theme.textMuted }]}>
                {t('setAgreeAnd')}
              </Text>
              <Pressable onPress={() => openLegalUrl(LEGAL_CONFIG.termsOfServiceUrl)} hitSlop={6}>
                <Text style={[styles.guestLegalLink, { color: '#0284C7' }]}>
                  {t('termsOfService')}
                </Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* ── Segment Switcher ─────────────────────────────────────────────── */}
        <View
          style={[styles.segmentWrap, { backgroundColor: theme.surfaceSubtle, borderColor: theme.border }]}
          onLayout={(e: LayoutChangeEvent) => {
            const w = Math.round(e.nativeEvent.layout.width);
            if (w > 0 && Math.abs(w - segContainerWidth) > 1) {
              setSegContainerWidth(w);
            }
          }}
        >
          {/* Animated sliding pill */}
          {segContainerWidth > 0 && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.segPill,
                {
                  backgroundColor: theme.primary,
                  width: (segContainerWidth - 10) / 2,
                  transform: [{
                    translateX: segAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, (segContainerWidth - 10) / 2],
                    }),
                  }],
                },
              ]}
            />
          )}
          {([
            { key: 'profile', icon: 'storefront' as const, label: t('profileTab'), activeAt: 0 },
            { key: 'settings', icon: 'options' as const, label: t('preferencesTab'), activeAt: 1 },
          ] as const).map((seg) => {
            const isActive = activeSegment === seg.key;
            return (
              <Pressable
                key={seg.key}
                onPress={() => handleSegmentPress(seg.key)}
                style={styles.segBtn}
              >
                <Ionicons name={seg.icon} size={15} color={isActive ? '#FFFFFF' : theme.textMuted} />
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}
                  style={[
                    styles.segBtnText,
                    { color: isActive ? '#FFFFFF' : theme.textMuted },
                    language === 'ur' && { fontFamily: Typography.urduFontFamily },
                  ]}
                >
                  {seg.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* ════════════════════════ PROFILE TAB ════════════════════════════════ */}
        {activeSegment === 'profile' && (
          <>
            {/* Avatar Card */}
            <View style={[styles.avatarCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              {/* Avatar & Store Info */}
              <View style={styles.avatarRow}>
                <Pressable
                  onPress={pickImage}
                  accessibilityRole="button"
                  accessibilityLabel={t('chooseGallery')}
                  style={styles.avatarTapArea}>
                  {profileImage && !isGoogleAvatar(profileImage) ? (
                    <ProductImage
                      uri={profileImage}
                      style={[styles.avatar, { borderColor: theme.primary }]}
                      fallbackIcon={
                        <View style={[styles.avatarFallback, { backgroundColor: '#FFFFFF', borderColor: theme.border }]}>
                          <Image
                            source={require('@/../assets/images/mainLogoImage.png')}
                            style={styles.avatarLogoImg}
                            resizeMode="cover"
                          />
                        </View>
                      }
                    />
                  ) : (
                    <View style={[styles.avatarFallback, { backgroundColor: '#FFFFFF', borderColor: theme.border }]}>
                      <Image
                        source={require('@/../assets/images/mainLogoImage.png')}
                        style={styles.avatarLogoImg}
                        resizeMode="cover"
                      />
                    </View>
                  )}
                  <View style={[styles.cameraBadge, { backgroundColor: theme.primary }]}>
                    <Ionicons name="camera" size={12} color="#fff" />
                  </View>
                </Pressable>

                <View style={styles.avatarInfo}>
                  <Text style={[styles.avatarShop, { color: theme.text }]} numberOfLines={1}>
                    {(language === 'ur' && shopNameUrdu) ? shopNameUrdu : shopName || t('setMyStore')}
                  </Text>
                  <Text style={[styles.avatarName, { color: theme.textSecondary }]} numberOfLines={1}>
                    {ownerName || user?.displayName || t('setProprietor')}
                    {businessType ? ` · ${businessType}` : ''}
                  </Text>

                  <View style={[styles.accountPill, { backgroundColor: user ? (settings.darkMode ? 'rgba(2,132,199,0.15)' : '#E0F2FE') : (settings.darkMode ? 'rgba(255,255,255,0.06)' : '#F1F5F9') }]}>
                    <Ionicons
                      name={user ? 'logo-google' : 'storefront-outline'}
                      size={11}
                      color={user ? '#0284C7' : theme.textMuted}
                    />
                    <Text style={[styles.accountPillText, { color: user ? '#0284C7' : theme.textMuted }]} numberOfLines={1}>
                      {user ? (user.displayName ? `${user.displayName} • ${user.email}` : user.email) : t('setLocalStore')}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Minimalist Action Buttons */}
              <View style={styles.photoActions}>
                <Pressable
                  onPress={() => setIsCameraOpen(true)}
                  style={({ pressed }) => [
                    styles.photoBtn,
                    { backgroundColor: theme.surfaceSubtle, borderColor: theme.border },
                    pressed && { opacity: 0.7 },
                  ]}>
                  <Ionicons name="camera-outline" size={14} color={theme.text} />
                  <Text style={[styles.photoBtnText, { color: theme.text }]}>
                    {t('setCamera')}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={pickImage}
                  style={({ pressed }) => [
                    styles.photoBtn,
                    { backgroundColor: theme.surfaceSubtle, borderColor: theme.border },
                    pressed && { opacity: 0.7 },
                  ]}>
                  <Ionicons name="images-outline" size={14} color={theme.text} />
                  <Text style={[styles.photoBtnText, { color: theme.text }]}>
                    {t('setGallery')}
                  </Text>
                </Pressable>

                {user && (
                  <Pressable
                    onPress={handleSyncGoogleProfile}
                    style={({ pressed }) => [
                      styles.photoBtn,
                      { backgroundColor: settings.darkMode ? 'rgba(2,132,199,0.18)' : '#E0F2FE', borderColor: '#7DD3FC' },
                      pressed && { opacity: 0.7 },
                    ]}>
                    <Ionicons name="logo-google" size={13} color="#0284C7" />
                    <Text style={[styles.photoBtnText, { color: '#0284C7', fontWeight: '700' }]}>
                      {t('setSyncGoogle')}
                    </Text>
                  </Pressable>
                )}

                {profileImage && !isGoogleAvatar(profileImage) ? (
                  <Pressable
                    onPress={handleRemovePhoto}
                    accessibilityLabel={t('setRemovePhotoLabel')}
                    style={({ pressed }) => [
                      styles.photoRemoveBtn,
                      { backgroundColor: theme.dangerLight, borderColor: theme.border },
                      pressed && { opacity: 0.7 },
                    ]}>
                    <Ionicons name="trash-outline" size={14} color={theme.danger} />
                  </Pressable>
                ) : null}
              </View>
            </View>

            {/* Store Info */}
            <View style={styles.sectionWrap}>
              <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>{t('identitySection').toUpperCase()}</Text>
              <View style={[styles.sectionCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <StackedField
                  icon="storefront-outline" iconColor={theme.primary} iconBg={theme.primaryLight}
                  label={t('ownerNameLabel')}
                  value={ownerName} onChangeText={setOwnerName}
                  placeholder={user?.displayName || 'e.g. Shop Owner'}
                  theme={theme}
                />
                <StackedField
                  icon="business-outline" iconColor={theme.primary} iconBg={theme.primaryLight}
                  label={t('shopNameLabel')}
                  value={shopName} onChangeText={setShopName}
                  placeholder={user?.displayName ? `${user.displayName}'s Store` : 'e.g. My Store'}
                  theme={theme}
                />
                <StackedField
                  icon="text-outline" iconColor={theme.primary} iconBg={theme.primaryLight}
                  label={t('shopNameUrduLabel')}
                  value={shopNameUrdu} onChangeText={setShopNameUrdu}
                  placeholder={user?.displayName ? `${user.displayName} اسٹور` : 'مثلاً: میری دکان'}
                  theme={theme}
                />
                <StackedField
                  icon="pricetag-outline" iconColor={theme.primary} iconBg={theme.primaryLight}
                  label={t('businessTypeLabel')}
                  value={businessType} onChangeText={setBusinessType}
                  placeholder="e.g. General Store"
                  theme={theme}
                  last
                />
              </View>
            </View>

            {/* Contact */}
            <View style={styles.sectionWrap}>
              <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>{t('contactSection').toUpperCase()}</Text>
              <View style={[styles.sectionCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <StackedField
                  icon="call-outline" iconColor="#0284C7" iconBg="#E0F2FE"
                  label={t('phoneLabel')}
                  value={phone} onChangeText={setPhone}
                  placeholder="0300-1234567" keyboardType="phone-pad"
                  theme={theme}
                />
                <Pressable onPress={() => setShowMoreDetails((v) => !v)} style={styles.moreToggle}>
                  <Text style={[styles.moreToggleText, { color: theme.primary }]}>
                    {t('setMoreDetails')}
                  </Text>
                  <Ionicons name={showMoreDetails ? 'chevron-up' : 'chevron-down'} size={16} color={theme.primary} />
                </Pressable>
                {showMoreDetails && (
                  <>
                    <StackedField
                      icon="phone-portrait-outline" iconColor="#0284C7" iconBg="#E0F2FE"
                      label={t('altPhoneLabel')}
                      value={alternatePhone} onChangeText={setAlternatePhone}
                      placeholder="0321-9876543" keyboardType="phone-pad"
                      theme={theme}
                    />
                    <StackedField
                      icon="mail-outline" iconColor="#7C3AED" iconBg="#EDE9FE"
                      label={t('emailLabel')}
                      value={email} onChangeText={setEmail}
                      placeholder="store@gmail.com" keyboardType="email-address"
                      theme={theme}
                    />
                    <StackedField
                      icon="location-outline" iconColor="#D97706" iconBg="#FEF3C7"
                      label={t('cityLabel')}
                      value={city} onChangeText={setCity}
                      placeholder="e.g. Lahore"
                      theme={theme}
                    />
                    <StackedField
                      icon="map-outline" iconColor="#D97706" iconBg="#FEF3C7"
                      label={t('addressLabel')}
                      value={address} onChangeText={setAddress}
                      placeholder="Shop #14, Main Market"
                      multiline
                      theme={theme}
                      last
                    />
                  </>
                )}
              </View>
            </View>


            {/* ── Save Profile Button ── */}
            <Pressable
              onPress={handleSave}
              disabled={isSaving}
              style={({ pressed }) => [
                styles.fullSaveBtn,
                { backgroundColor: theme.primary },
                (pressed || isSaving) && { opacity: 0.85, transform: [{ scale: 0.99 }] },
              ]}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={22} color="#fff" />
                  <Text style={styles.fullSaveBtnText}>{t('saveSettings')}</Text>
                </>
              )}
            </Pressable>
          </>
        )}

        {/* ════════════════════════ SETTINGS TAB ═══════════════════════════════ */}
        {activeSegment === 'settings' && (
          <>
            {/* Shop & Language — Status List A first group (Settings cycle).
                Language lives HERE now (U8): first group, labelled in all
                three scripts so it can be found without reading the current
                UI language. Every row carries its current value (U7). */}
            <Section title={t('setShopLangSection')} theme={theme}>
              <RowItem icon="language-outline" iconColor="#0284C7" iconBg="#E0F2FE" label="Language · اردو · Roman Urdu" theme={theme}>
                <LangDropdown value={language} onChange={setLanguage} theme={theme} />
              </RowItem>
              <RowItem
                icon="flag-outline"
                iconColor="#D97706"
                iconBg="#FEF3C7"
                label={t('setDailyGoalRow')}
                onPress={() => {
                  setGoalDraft(String(settings.dailyGoal ?? 12000));
                  setGoalEditing(!goalEditing);
                }}
                theme={theme}>
                <Text style={[styles.statusValue, { color: theme.textSecondary }]}>
                  {settings.currencySymbol} {(settings.dailyGoal ?? 12000).toLocaleString()}
                </Text>
              </RowItem>
              {goalEditing && (
                <View style={[styles.goalEditor, { borderTopColor: theme.border }]}>
                  <TextInput
                    value={goalDraft}
                    onChangeText={setGoalDraft}
                    keyboardType="numeric"
                    placeholder="12000"
                    placeholderTextColor={theme.textMuted}
                    style={[styles.goalInput, { color: theme.text, borderColor: theme.border }]}
                  />
                  <Pressable
                    onPress={() => {
                      const v = parseInt(goalDraft.replace(/[^0-9]/g, ''), 10);
                      if (v > 0) updateSettings({ dailyGoal: v });
                      setGoalEditing(false);
                    }}
                    style={[styles.goalSaveBtn, { backgroundColor: theme.primary }]}>
                    <Text style={styles.goalSaveText}>{t('save')}</Text>
                  </Pressable>
                  <Pressable onPress={() => setGoalEditing(false)} style={styles.goalCancelBtn}>
                    <Text style={[styles.goalCancelText, { color: theme.textSecondary }]}>{t('cancel')}</Text>
                  </Pressable>
                </View>
              )}
              <RowItem
                icon="happy-outline"
                iconColor="#059669"
                iconBg="#D1FAE5"
                label={t('setParchiRow')}
                onPress={() => {
                  const order: ('animated' | 'still' | 'hidden')[] = ['animated', 'still', 'hidden'];
                  const cur = settings.parchiMode ?? 'animated';
                  updateSettings({ parchiMode: order[(order.indexOf(cur) + 1) % order.length] });
                }}
                theme={theme}>
                <Text style={[styles.statusValue, { color: theme.textSecondary }]}>
                  {(settings.parchiMode ?? 'animated') === 'animated'
                    ? t('setParchiAnimated')
                    : (settings.parchiMode ?? 'animated') === 'still'
                      ? t('setParchiStill')
                      : t('setParchiHidden')}
                </Text>
              </RowItem>
              <RowItem icon="volume-high-outline" iconColor="#D97706" iconBg="#FEF3C7" label={t('setSoundRow')} theme={theme} last>
                <Switch
                  value={settings.enableSound}
                  onValueChange={(v) => updateSettings({ enableSound: v })}
                  trackColor={{ false: theme.border, true: theme.primary }}
                />
              </RowItem>
            </Section>

            {/* Appearance */}
            <Section title={t('appearanceSection')} theme={theme}>

              {/* Dark Mode */}
              <RowItem icon="moon-outline" iconColor="#6366F1" iconBg="#E0E7FF" label={t('darkModeLabel')} theme={theme} last>
                <DarkToggle value={settings.darkMode} onChange={(val) => updateSettings({ darkMode: val })} theme={theme} />
              </RowItem>
            </Section>

            {/* WhatsApp Udhaar Reminders */}
            <Section title={t('whatsappReminderSection')} theme={theme}>
              <RowItem
                icon="logo-whatsapp"
                iconColor="#25D366"
                iconBg="#DCFCE7"
                label={t('whatsappReminderLangLabel')}
                sublabel={t('whatsappReminderLangSublabel')}
                theme={theme}
                last={false}
              >
                <LangToggle
                  value={settings.whatsappReminderLanguage || 'en'}
                  onChange={(l) => handleReminderLangChange(l === 'roman' ? 'en' : l)}
                  langs={['en', 'ur']}
                  theme={theme}
                />
              </RowItem>

              {/* Live Message Preview & Custom Template Card */}
              <View style={[styles.waPreviewContainer, { backgroundColor: theme.surfaceSubtle, borderColor: theme.border }]}>
                <View style={styles.waPreviewHeader}>
                  <View style={styles.waPreviewHeaderLeft}>
                    <Ionicons name="chatbubble-ellipses-outline" size={16} color="#25D366" />
                    <Text style={[styles.waPreviewTitle, { color: theme.textSecondary }]}>
                      {t('whatsappReminderPreview')}
                    </Text>
                    {isReminderCustomized && (
                      <View style={[styles.customBadge, { backgroundColor: settings.darkMode ? 'rgba(37,211,102,0.18)' : '#DCFCE7' }]}>
                        <Text style={[styles.customBadgeText, { color: '#16A34A' }]}>
                          {t('setCustomBadge')}
                        </Text>
                      </View>
                    )}
                  </View>

                  {isReminderCustomized && (
                    <Pressable
                      onPress={handleResetReminderText}
                      hitSlop={8}
                      style={({ pressed }) => [
                        styles.waResetBtn,
                        { backgroundColor: theme.surface, borderColor: theme.border },
                        pressed && { opacity: 0.7 },
                      ]}>
                      <Ionicons name="refresh-outline" size={13} color={theme.textMuted} />
                      <Text style={[styles.waResetBtnText, { color: theme.textMuted }]}>
                        {t('setResetBtn')}
                      </Text>
                    </Pressable>
                  )}
                </View>

                {/* Editable Message Box */}
                <View style={[styles.waInputWrap, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                  <TextInput
                    value={reminderDraft}
                    onChangeText={setReminderDraft}
                    onFocus={() => {
                      isReminderFocusedRef.current = true;
                    }}
                    onBlur={() => {
                      isReminderFocusedRef.current = false;
                      commitReminderText();
                    }}
                    multiline
                    placeholder={t('setReminderPlaceholder')}
                    placeholderTextColor={theme.textMuted}
                    textAlign={isUrduReminder ? 'right' : 'left'}
                    style={[
                      styles.waTextInput,
                      {
                        color: theme.text,
                        fontFamily: isUrduReminder ? Typography.urduFontFamily : undefined,
                      },
                    ]}
                  />
                </View>

                <View style={styles.waPreviewFooter}>
                  <Ionicons name="information-circle-outline" size={13} color={theme.textMuted} />
                  <Text style={[styles.waPreviewHint, { color: theme.textMuted }]}>
                    {t('setReminderHint')}
                  </Text>
                </View>
              </View>
            </Section>

            {/* Advanced toggle — billing + data tools live behind it */}
            <Pressable onPress={() => setShowAdvanced((v) => !v)} style={styles.moreToggle}>
              <Text style={[styles.moreToggleText, { color: theme.primary }]}>
                {t('setAdvancedSettings')}
              </Text>
              <Ionicons name={showAdvanced ? 'chevron-up' : 'chevron-down'} size={16} color={theme.primary} />
            </Pressable>

            {showAdvanced && (
              <>
                {/* Billing */}
                <View style={styles.sectionWrap}>
                  <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>{t('billingSection').toUpperCase()}</Text>
                  <View style={[styles.sectionCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                    {/* Currency — keep as RowItem (opens picker, not a text input) */}
                    <RowItem
                      icon="cash-outline"
                      iconColor="#059669"
                      iconBg="#D1FAE5"
                      label={t('currencyLabel')}
                      sublabel={
                        selectedCurrency
                          ? language === 'ur' ? selectedCurrency.nameUrdu : selectedCurrency.name
                          : undefined
                      }
                      onPress={() => setIsCurrencyPickerOpen(true)}
                      theme={theme}
                    >
                      <View style={styles.currencyValueRow}>
                        <Text style={[styles.currencyValueText, { color: theme.text }]} numberOfLines={1}>
                          {selectedCurrency
                            ? `${selectedCurrency.flag} ${selectedCurrency.code} · ${settings.currencySymbol}`
                            : settings.currencySymbol}
                        </Text>
                        <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
                      </View>
                    </RowItem>
                    <StackedField
                      icon="alert-circle-outline" iconColor="#D97706" iconBg="#FEF3C7"
                      label={t('lowStockThresholdLabel')}
                      value={lowStockThreshold} onChangeText={setLowStockThreshold}
                      keyboardType="numeric" placeholder="5"
                      theme={theme}
                    />
                    <StackedField
                      icon="receipt-outline" iconColor="#0284C7" iconBg="#E0F2FE"
                      label={t('billFooterLabel')}
                      value={footerNote} onChangeText={setFooterNote}
                      placeholder="Thank you for shopping!"
                      theme={theme}
                    />
                    <StackedField
                      icon="language-outline" iconColor="#0284C7" iconBg="#E0F2FE"
                      label={t('billFooterUrduLabel')}
                      value={footerNoteUrdu} onChangeText={setFooterNoteUrdu}
                      placeholder="خریداری کا شکریہ!"
                      theme={theme}
                      last
                    />
                  </View>
                </View>

              </>
            )}

            {/* ── Save Settings Button ── */}
            <Pressable
              onPress={handleSave}
              disabled={isSaving}
              style={({ pressed }) => [
                styles.fullSaveBtn,
                { backgroundColor: theme.primary },
                (pressed || isSaving) && { opacity: 0.85, transform: [{ scale: 0.99 }] },
              ]}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={22} color="#fff" />
                  <Text style={styles.fullSaveBtnText}>{t('saveSettings')}</Text>
                </>
              )}
            </Pressable>

            {/* Google Cloud Backup & Account Section */}
            <Section title={t('googleAccount')} theme={theme}>
              {!user ? (
                <View style={styles.googleAuthCard}>
                  <View style={styles.googleHeaderRow}>
                    <View style={styles.googleIconCircle}>
                      <Ionicons name="logo-google" size={22} color="#EA4335" />
                    </View>
                    <View style={styles.googleTextWrap}>
                      <Text style={[styles.googleTitle, { color: theme.text }]}>
                        {t('setAccountCloudTitle')}
                      </Text>
                      <Text style={[styles.googleDesc, { color: theme.textMuted }]}>
                        {t('setAccountCloudDesc')}
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    onPress={handleGoogleSignIn}
                    disabled={googleLoading || authLoading}
                    style={({ pressed }) => [
                      styles.googleSignInBtn,
                      (pressed || googleLoading || authLoading) && { opacity: 0.85 },
                    ]}
                  >
                    {googleLoading || authLoading ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Ionicons name="logo-google" size={18} color="#fff" />
                    )}
                    <Text style={styles.googleSignInBtnText}>
                      {googleLoading || authLoading
                        ? t('syncing')
                        : t('setCreateOrSignIn')}
                    </Text>
                  </Pressable>

                  <Text style={[styles.guestLocalNote, { color: theme.textMuted }]}>
                    {t('setGuestNote')}
                  </Text>
                </View>
              ) : (
                <View style={styles.googleProfileCard}>
                  <View style={styles.googleUserRow}>
                    {user.photoURL ? (
                      <Image source={{ uri: user.photoURL }} style={styles.googleAvatar} />
                    ) : (
                      <View style={[styles.googleAvatarFallback, { backgroundColor: theme.primaryLight }]}>
                        <Text style={[styles.googleAvatarText, { color: theme.primary }]}>
                          {(user.displayName || user.email || 'G')[0].toUpperCase()}
                        </Text>
                      </View>
                    )}
                    <View style={styles.googleUserInfo}>
                      <Text style={[styles.googleUserName, { color: theme.text }]} numberOfLines={1}>
                        {user.displayName || t('setGoogleUser')}
                      </Text>
                      <Text style={[styles.googleUserEmail, { color: theme.textMuted }]} numberOfLines={1}>
                        {user.email}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.syncBadge,
                        syncStatus === 'synced' && { backgroundColor: '#DCFCE7', borderColor: '#86EFAC' },
                        syncStatus === 'syncing' && { backgroundColor: '#E0F2FE', borderColor: '#7DD3FC' },
                        syncStatus === 'error' && { backgroundColor: '#FEE2E2', borderColor: '#FCA5A5' },
                        syncStatus === 'idle' && { backgroundColor: theme.surfaceSubtle, borderColor: theme.border },
                      ]}
                    >
                      <Ionicons
                        name={
                          syncStatus === 'synced'
                            ? 'cloud-done'
                            : syncStatus === 'syncing'
                              ? 'cloud-upload'
                              : syncStatus === 'error'
                                ? 'alert-circle'
                                : 'cloud-outline'
                        }
                        size={13}
                        color={
                          syncStatus === 'synced'
                            ? '#15803D'
                            : syncStatus === 'syncing'
                              ? '#0284C7'
                              : syncStatus === 'error'
                                ? '#B91C1C'
                                : theme.textMuted
                        }
                      />
                      <Text
                        style={[
                          styles.syncBadgeText,
                          {
                            color:
                              syncStatus === 'synced'
                                ? '#15803D'
                                : syncStatus === 'syncing'
                                  ? '#0284C7'
                                  : syncStatus === 'error'
                                    ? '#B91C1C'
                                    : theme.textMuted,
                          },
                        ]}
                      >
                        {syncStatus === 'synced'
                          ? t('synced')
                          : syncStatus === 'syncing'
                            ? t('syncing')
                            : syncStatus === 'error'
                              ? t('syncError')
                              : t('setSyncReady')}
                      </Text>
                    </View>
                  </View>

                  {/* Cloud Action Buttons */}
                  <View style={styles.googleActionsRow}>
                    <Pressable
                      onPress={handleSyncNow}
                      disabled={syncStatus === 'syncing'}
                      style={({ pressed }) => [
                        styles.syncActionBtn,
                        { backgroundColor: theme.primaryLight },
                        pressed && { opacity: 0.8 },
                      ]}
                    >
                      <Ionicons name="sync-outline" size={15} color={theme.primary} />
                      <Text style={[styles.syncActionBtnText, { color: theme.primary }]}>
                        {t('syncNow')}
                      </Text>
                    </Pressable>

                    {/* Sign Out */}
                    <Pressable
                      onPress={handleLogout}
                      disabled={isLoggingOut || isDeletingAccount}
                      style={({ pressed }) => [
                        styles.signOutActionBtn,
                        { backgroundColor: theme.surfaceSubtle, borderColor: theme.border, borderWidth: 1 },
                        (pressed || isLoggingOut) && { opacity: 0.8 },
                      ]}
                    >
                      {isLoggingOut ? (
                        <ActivityIndicator size="small" color={theme.text} />
                      ) : (
                        <Ionicons name="log-out-outline" size={15} color={theme.text} />
                      )}
                      <Text style={[styles.signOutActionBtnText, { color: theme.text }]}>
                        {isLoggingOut ? t('signingOut') : t('signOut')}
                      </Text>
                    </Pressable>
                  </View>

                  {/* Account & Data Deletion */}
                  <Pressable
                    onPress={handleDeleteAccount}
                    disabled={isLoggingOut || isDeletingAccount}
                    style={({ pressed }) => [
                      styles.deleteAccountBtn,
                      { backgroundColor: theme.dangerLight, borderColor: '#FCA5A5', borderWidth: 1 },
                      (pressed || isDeletingAccount) && { opacity: 0.8 },
                    ]}
                  >
                    {isDeletingAccount ? (
                      <ActivityIndicator size="small" color={theme.danger} />
                    ) : (
                      <Ionicons name="trash-outline" size={14} color={theme.danger} />
                    )}
                    <Text style={[styles.deleteAccountBtnText, { color: theme.danger }]}>
                      {isDeletingAccount ? t('deletingAccount') : t('deleteAccount')}
                    </Text>
                  </Pressable>

                </View>
              )}
            </Section>

            {/* Google Drive Backup Section */}
            <Section title={t('googleDriveTitle')} theme={theme}>
              <View style={styles.driveCard}>
                <View style={styles.driveHeaderRow}>
                  <View style={styles.driveIconCircle}>
                    <Ionicons name="logo-google" size={22} color="#0F9D58" />
                  </View>
                  <View style={styles.driveTextWrap}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={[styles.driveTitle, { color: theme.text }]}>
                        {t('googleDriveTitle')}
                      </Text>
                    </View>
                    <Text style={[styles.driveDesc, { color: theme.textMuted }]}>
                      {driveAuth
                        ? `${t('setDriveConnectedPre')}${driveAuth.email || 'Google Drive'}${t('setDriveConnectedPost')}`
                        : t('googleDriveDesc')}
                    </Text>
                  </View>
                </View>

                {driveAuth ? (
                  <View style={styles.driveConnectedContent}>
                    {/* Folder Row */}
                    <View style={[styles.driveFolderInfoRow, { backgroundColor: theme.surfaceSubtle, borderColor: theme.border }]}>
                      <Ionicons name="folder" size={16} color="#0F9D58" />
                      <Text style={[styles.driveFolderName, { color: theme.textSecondary }]} numberOfLines={1}>
                        {`${t('setFolderPre')}Shopkeeper_Store_Data`}
                      </Text>
                      <Pressable
                        onPress={handleOpenDriveFolder}
                        style={styles.driveOpenLinkBtn}
                      >
                        <Text style={styles.driveOpenLinkText}>
                          {t('setOpenInDrive')}
                        </Text>
                      </Pressable>
                    </View>

                    {/* Backup Success Notice */}
                    {driveBackupSuccess && (
                      <View style={styles.backupSuccessNotice}>
                        <Ionicons name="checkmark-circle" size={14} color="#15803D" />
                        <Text style={styles.backupSuccessNoticeText}>
                          {t('backupToDriveSuccess')} ({driveBackupSuccess})
                        </Text>
                      </View>
                    )}

                    {/* Actions Row */}
                    <View style={styles.driveActionButtonsRow}>
                      <Pressable
                        onPress={handleBackupToDrive}
                        disabled={driveBackupLoading}
                        style={({ pressed }) => [
                          styles.driveBackupBtn,
                          { backgroundColor: '#0F9D58' },
                          (pressed || driveBackupLoading) && { opacity: 0.85 },
                        ]}
                      >
                        {driveBackupLoading ? (
                          <ActivityIndicator size="small" color="#fff" />
                        ) : (
                          <Ionicons name="cloud-upload" size={16} color="#fff" />
                        )}
                        <Text style={styles.driveBackupBtnText}>
                          {driveBackupLoading ? t('backingUpToDrive') : t('backupToDrive')}
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={handleDisconnectDrive}
                        style={({ pressed }) => [
                          styles.driveDisconnectBtn,
                          { borderColor: theme.border },
                          pressed && { opacity: 0.8 },
                        ]}
                      >
                        <Text style={[styles.driveDisconnectText, { color: theme.danger }]}>
                          {t('disconnectDrive')}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <Pressable
                    onPress={handleConnectDrive}
                    disabled={driveLoading}
                    style={({ pressed }) => [
                      styles.driveConnectBtn,
                      { backgroundColor: '#0F9D58' },
                      (pressed || driveLoading) && { opacity: 0.85 },
                    ]}
                  >
                    {driveLoading ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Ionicons name="cloud-upload-outline" size={18} color="#fff" />
                    )}
                    <Text style={styles.driveConnectBtnText}>
                      {driveLoading ? t('setConnecting') : t('connectDrive')}
                    </Text>
                  </Pressable>
                )}
              </View>
            </Section>

            {/* Data Management */}
            {showAdvanced && (
              <>
                <Section title={t('dataManagement')} theme={theme}>
                  <RowItem
                    icon="download-outline"
                    iconColor="#059669"
                    iconBg="#D1FAE5"
                    label={t('backupBtn')}
                    sublabel={t('backupSublabel')}
                    onPress={handleExport}
                    theme={theme}
                  />
                  <RowItem
                    icon="cloud-upload-outline"
                    iconColor="#0284C7"
                    iconBg="#E0F2FE"
                    label={t('restoreBtn')}
                    sublabel={t('restoreSublabel')}
                    onPress={() => setShowImportBox(!showImportBox)}
                    theme={theme}
                  />
                  <RowItem
                    icon="trash-outline"
                    iconColor="#DC2626"
                    iconBg="#FEE2E2"
                    label={t('resetSampleBtn')}
                    sublabel={t('resetSublabel')}
                    onPress={openResetGate}
                    theme={theme}
                    last
                  />
                </Section>

                {/* Import Box */}
                {showImportBox && (
                  <View style={[styles.importBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                    <View style={styles.importBoxHeader}>
                      <Ionicons name="document-text-outline" size={20} color={theme.primary} />
                      <Text style={[styles.importBoxDesc, { color: theme.textMuted }]}>
                        {t('setImportBoxDesc')}
                      </Text>
                    </View>

                    <Pressable
                      onPress={handleImportFromFile}
                      style={({ pressed }) => [
                        styles.importFileBtn,
                        { backgroundColor: theme.primary },
                        pressed && { opacity: 0.85 },
                      ]}
                    >
                      <Ionicons name="folder-open-outline" size={18} color="#fff" />
                      <Text style={styles.importFileBtnText}>
                        {t('chooseBackupFile')}
                      </Text>
                    </Pressable>
                  </View>
                )}
              </>
            )}

            {/* Demo & Store Data Section */}
            <Section title={t('setDemoSectionTitle')} theme={theme}>
              {isDemoMode && (
                <RowItem
                  icon="storefront-outline"
                  iconColor="#059669"
                  iconBg="#D1FAE5"
                  label={t('setStartFreshLabel')}
                  sublabel={t('setStartFreshSublabel')}
                  onPress={handleSwitchToRealShop}
                  theme={theme}
                />
              )}
              <RowItem
                icon="flask-outline"
                iconColor="#7C3AED"
                iconBg="#EDE9FE"
                label={t('setDemoLoadLabel')}
                sublabel={t('setDemoSublabel')}
                onPress={handleLoadDemoData}
                theme={theme}
                last
              />
            </Section>

            {/* About & Legal Section */}
            <Section title={t('aboutLegal')} theme={theme}>
              <RowItem
                icon="shield-checkmark-outline"
                iconColor="#2563EB"
                iconBg="#DBEAFE"
                label={t('privacyPolicy')}
                sublabel={t('privacyPolicySublabel')}
                onPress={() => openLegalUrl(LEGAL_CONFIG.privacyPolicyUrl)}
                theme={theme}
              />
              <RowItem
                icon="document-text-outline"
                iconColor="#0D9488"
                iconBg="#CCFBF1"
                label={t('termsOfService')}
                sublabel={t('termsOfServiceSublabel')}
                onPress={() => openLegalUrl(LEGAL_CONFIG.termsOfServiceUrl)}
                theme={theme}
              />
              <RowItem
                icon="trash-bin-outline"
                iconColor="#DC2626"
                iconBg="#FEE2E2"
                label={t('accountDeletionTitle')}
                sublabel={t('accountDeletionSublabel')}
                onPress={() => openLegalUrl(LEGAL_CONFIG.accountDeletionUrl)}
                theme={theme}
              />
              <RowItem
                icon="information-circle-outline"
                iconColor="#64748B"
                iconBg="#F1F5F9"
                label={t('appVersionLabel')}
                sublabel={`v${LEGAL_CONFIG.appVersion} (${LEGAL_CONFIG.packageName})`}
                theme={theme}
                last
              />
            </Section>

          </>
        )}

        {/* Bottom padding */}
        <View style={{ height: 40 }} />

        {/* U9 PIN gate for destructive reset */}
        <Modal visible={pinGate !== null} transparent animationType="fade" onRequestClose={() => setPinGate(null)}>
          <View style={styles.pinOverlay}>
            <View style={[styles.pinCard, { backgroundColor: theme.surface }]}>
              <Text style={[styles.pinTitle, { color: theme.text }]}>{t('setPinTitle')}</Text>
              <Text style={[styles.pinMsg, { color: theme.textSecondary }]}>
                {pinGate === 'set' ? t('setPinSetPrompt') : t('setPinEnterPrompt')}
              </Text>
              <TextInput
                value={pinInput}
                onChangeText={setPinInput}
                keyboardType="numeric"
                secureTextEntry
                maxLength={6}
                placeholder="••••"
                placeholderTextColor={theme.textMuted}
                style={[styles.pinInput, { color: theme.text, borderColor: theme.border }]}
              />
              <View style={styles.pinBtnRow}>
                <Pressable onPress={() => setPinGate(null)} style={styles.goalCancelBtn}>
                  <Text style={[styles.goalCancelText, { color: theme.textSecondary }]}>{t('cancel')}</Text>
                </Pressable>
                <Pressable onPress={submitPinGate} style={[styles.goalSaveBtn, { backgroundColor: '#DC2626' }]}>
                  <Text style={styles.goalSaveText}>{pinGate === 'set' ? t('setPinSaveBtn') : t('confirm')}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
        <CurrencyPickerModal
          visible={isCurrencyPickerOpen}
          onClose={() => setIsCurrencyPickerOpen(false)}
          onSelect={({ code, symbol }) => updateSettings({ currencyCode: code, currencySymbol: symbol })}
        />

        {/* Camera Modal */}
        <CameraModal
          visible={isCameraOpen}
          onClose={() => setIsCameraOpen(false)}
          onCapture={(uri) => { handleLogoSelected(uri); setIsCameraOpen(false); }}
          title={t('takePhoto')}
        />

      </ScrollView>
    </KeyboardAvoidingView>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1 },
  heroCanopy: {
    width: '100%',
    paddingTop: 6,
    paddingBottom: 10,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
    borderWidth: 0,
    borderTopWidth: 0,
    elevation: 0,
    shadowColor: 'transparent',
    shadowOpacity: 0,
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 0,
  },
  heroInner: {
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: Spacing.lg,
  },
  content: {
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: 12,
    paddingBottom: 80,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  backBtn: {
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 12,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderColor: 'rgba(255, 255, 255, 0.28)',
    borderWidth: 1,
  },
  backBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  headerTitle: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: BorderRadius.full,
    ...Shadows.sm,
  },
  saveBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },

  // Spacer matching backBtn width to keep title centred
  dayEndRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 14,
  },
  dayEndIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayEndTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  dayEndSub: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 2,
  },
  headerSpacer: {
    width: 72,
  },

  // Segment
  segmentWrap: {
    flexDirection: 'row',
    borderRadius: BorderRadius.full,
    padding: 5,
    borderWidth: 1,
    marginBottom: Spacing.lg,
    position: 'relative',
  },
  segPill: {
    position: 'absolute',
    top: 5,
    left: 5,
    bottom: 5,
    borderRadius: BorderRadius.full,
    ...Shadows.sm,
  },
  segBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderRadius: BorderRadius.full,
    zIndex: 1,
  },
  segBtnText: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.1,
  },

  // Avatar Card
  avatarCard: {
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    marginBottom: Spacing.lg,
    overflow: 'hidden',
    paddingBottom: Spacing.md,
    ...Shadows.sm,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  avatarTapArea: {
    position: 'relative',
    width: 68,
    height: 68,
  },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2,
  },
  avatarFallback: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    overflow: 'hidden',
  },
  avatarLogoImg: {
    width: 64,
    height: 64,
    borderRadius: 32,
  },
  cameraBadge: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  avatarInfo: {
    flex: 1,
    gap: 3,
  },
  avatarShop: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  avatarName: {
    fontSize: 13,
    fontWeight: '500',
  },
  accountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 10,
    marginTop: 2,
  },
  accountPillText: {
    fontSize: 11,
    fontWeight: '600',
  },

  // Photo actions
  photoActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: Spacing.md,
    paddingTop: 4,
    flexWrap: 'wrap',
  },
  photoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  photoBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  photoRemoveBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },

  // Section
  sectionWrap: { marginBottom: Spacing.lg },
  statusValue: { fontSize: 14.5, fontWeight: '700', fontVariant: ['tabular-nums'] },
  goalEditor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  goalInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 16,
    fontWeight: '700',
  },
  goalSaveBtn: { borderRadius: BorderRadius.md, paddingHorizontal: 16, paddingVertical: 10 },
  goalSaveText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  goalCancelBtn: { paddingHorizontal: 8, paddingVertical: 10 },
  goalCancelText: { fontSize: 14, fontWeight: '700' },
  pinOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  pinCard: { width: '100%', maxWidth: 360, borderRadius: BorderRadius.xl, padding: 20, gap: 10 },
  pinTitle: { fontSize: 18, fontWeight: '800' },
  pinMsg: { fontSize: 14, lineHeight: 20 },
  pinInput: {
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 4,
    textAlign: 'center',
  },
  pinBtnRow: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8, marginTop: 4 },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 6,
    marginLeft: 4,
  },
  sectionCard: {
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    overflow: 'hidden',
    ...Shadows.sm,
  },

  // Row Item
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    gap: Spacing.md,
    minHeight: 54,
  },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabelWrap: { flex: 1, minWidth: 0 },
  rowLabel: { fontSize: 15, fontWeight: '500' },
  rowSub: { fontSize: 12, marginTop: 1 },
  rowRight: { flexShrink: 0, alignItems: 'flex-end' },
  currencyValueRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  currencyValueText: { fontSize: 14, fontWeight: '700' },

  // Inline input
  inlineInput: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'right',
    minWidth: 120,
    maxWidth: 280,
    width: '100%',
  },

  // Quick save button under store identity
  quickSaveContainer: {
    paddingHorizontal: Spacing.xs,
    marginTop: -Spacing.xs,
    marginBottom: Spacing.lg,
  },
  quickSaveBannerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: BorderRadius.md,
    ...Shadows.sm,
  },
  quickSaveBannerBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },

  // Save button — single prominent CTA at bottom of each tab
  moreToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
  moreToggleText: { fontSize: 13.5, fontWeight: '700' },
  fullSaveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 16,
    borderRadius: BorderRadius.xl,
    marginBottom: Spacing.lg,
    ...Shadows.lg,
  },
  fullSaveBtnText: { color: '#fff', fontSize: 16, fontWeight: '800', letterSpacing: 0.2 },

  // Import box
  importBox: {
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.md,
    marginBottom: Spacing.lg,
    ...Shadows.sm,
  },
  importBoxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  importBoxDesc: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  importFileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: BorderRadius.full,
    ...Shadows.sm,
  },
  importFileBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },

  // Google Auth & Cloud Backup styles
  googleAuthCard: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  googleHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  googleIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleTextWrap: {
    flex: 1,
  },
  googleTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  googleDesc: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16,
  },
  googleSignInBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#4285F4',
    paddingVertical: 12,
    paddingHorizontal: Spacing.lg,
    borderRadius: BorderRadius.full,
    marginTop: 4,
    ...Shadows.sm,
  },
  googleSignInBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  googleProfileCard: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  googleUserRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  googleAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
  },
  googleAvatarFallback: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleAvatarText: {
    fontSize: 18,
    fontWeight: '700',
  },
  googleUserInfo: {
    flex: 1,
  },
  googleUserName: {
    fontSize: 15,
    fontWeight: '700',
  },
  googleUserEmail: {
    fontSize: 12,
    marginTop: 1,
  },
  syncBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  syncBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  googleActionsRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.xs,
  },
  syncActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: BorderRadius.full,
  },
  syncActionBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  signOutActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: Spacing.lg,
    borderRadius: BorderRadius.full,
  },
  signOutActionBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  deleteAccountBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.full,
    marginTop: Spacing.xs,
  },
  deleteAccountBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },

  cloudTopBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    marginBottom: Spacing.md,
    ...Shadows.sm,
  },
  cloudTopBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  cloudTopIcon: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cloudTopTextWrap: {
    flex: 1,
  },
  cloudTopTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  cloudTopSub: {
    fontSize: 12,
    marginTop: 1,
  },
  cloudTopBannerRight: {
    marginLeft: Spacing.sm,
  },

  guestAccountCard: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    marginBottom: Spacing.md,
    gap: Spacing.sm,
    ...Shadows.sm,
  },
  guestAccountHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  guestModeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  guestModeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  guestAccountTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  guestAccountSub: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 2,
  },
  guestBenefitsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
    marginBottom: 4,
  },
  guestBenefitChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  guestBenefitChipText: {
    fontSize: 11,
    fontWeight: '600',
  },
  guestSignInBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#1E293B',
    paddingVertical: 13,
    paddingHorizontal: Spacing.lg,
    borderRadius: BorderRadius.md,
    marginTop: 4,
    ...Shadows.sm,
  },
  guestGoogleIconBox: {
    width: 24,
    height: 24,
    borderRadius: BorderRadius.full,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestSignInBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
  guestLocalNote: {
    fontSize: 11,
    lineHeight: 15,
    textAlign: 'center',
    marginTop: 2,
  },
  guestLegalRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  guestLegalText: {
    fontSize: 11.5,
  },
  guestLegalLink: {
    fontSize: 11.5,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },

  // Google Drive Styles
  driveCard: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  driveHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  driveIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  driveTextWrap: {
    flex: 1,
  },
  driveTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  driveStoragePill: {
    backgroundColor: '#0F9D58',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
  },
  driveStoragePillText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
  },
  driveDesc: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16,
  },
  driveConnectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: Spacing.lg,
    borderRadius: BorderRadius.full,
    marginTop: 4,
    ...Shadows.sm,
  },
  driveConnectBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  driveConnectedContent: {
    gap: Spacing.md,
    marginTop: 4,
  },
  driveFolderInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    gap: 8,
  },
  driveFolderName: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  driveOpenLinkBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  driveOpenLinkText: {
    color: '#0F9D58',
    fontSize: 12,
    fontWeight: '700',
  },
  backupSuccessNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: BorderRadius.md,
  },
  backupSuccessNoticeText: {
    color: '#15803D',
    fontSize: 12,
    fontWeight: '600',
  },
  driveActionButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  driveBackupBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: BorderRadius.full,
    ...Shadows.sm,
  },
  driveBackupBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  driveDisconnectBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  driveDisconnectText: {
    fontSize: 12,
    fontWeight: '600',
  },

  /* Unsaved Changes Modal */
  unsavedOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  unsavedBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  unsavedCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    ...Shadows.lg,
  },
  unsavedIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  unsavedTitle: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 6,
  },
  unsavedDesc: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginBottom: Spacing.lg,
    paddingHorizontal: Spacing.sm,
  },
  unsavedActions: {
    width: '100%',
    gap: 10,
  },
  unsavedBtnPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
    paddingVertical: 12,
    borderRadius: BorderRadius.lg,
    ...Shadows.sm,
  },
  unsavedBtnPrimaryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  unsavedBtnSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
    paddingVertical: 11,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
  },
  unsavedBtnSecondaryText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  unsavedBtnCancel: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    marginTop: 2,
  },
  unsavedBtnCancelText: {
    fontSize: 13,
    fontWeight: '600',
  },
  /* WhatsApp Reminder Preview & Template */
  waPreviewContainer: {
    marginHorizontal: Spacing.md,
    marginTop: Spacing.xs,
    marginBottom: Spacing.md,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    gap: 8,
  },
  waPreviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  waPreviewHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  waPreviewTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  customBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  customBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  waResetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  waResetBtnText: {
    fontSize: 11,
    fontWeight: '600',
  },
  waInputWrap: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    minHeight: 110,
  },
  waTextInput: {
    fontSize: 12,
    lineHeight: 19,
    padding: 0,
    minHeight: 90,
    textAlignVertical: 'top',
  },
  waPreviewFooter: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    paddingTop: 2,
  },
  waPreviewHint: {
    fontSize: 11,
    lineHeight: 16,
    flex: 1,
  },
});
