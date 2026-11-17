import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image as ExpoImage } from 'expo-image';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Product } from '@/types';
import { TourFeedback } from '@/utils/tourSoundHaptics';

interface TargetLayout {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface CounterSpotlightTourProps {
  itemLayout: TargetLayout;
  topCardLayout: TargetLayout;
  sidebarTabLayout: TargetLayout;
  dockLayout: TargetLayout;
  udhaarLayout?: TargetLayout;
  firstProduct?: Product | null;
  cartTotal: number;
  totalItemsCount: number;
  currencySymbol: string;
  isUrdu: boolean;
  darkMode: boolean;
  onTapItem: (product: Product) => void;
  onDismiss: () => void;
  onOpenDrawer?: () => void;
  onCloseDrawer?: () => void;
  isDrawerOpen?: boolean;
  drawerWidth?: number;
}

// Dedicated 3D Avatars for each distinct step
const AVATAR_QUICK_SALE = require('../../assets/images/avatar-quick-sale.jpg');
const AVATAR_THINKING = require('../../assets/images/mascot-ustad-thinking.jpg');
const AVATAR_GET_STARTED = require('../../assets/images/mascot-ustad-get-started.jpg');
const AVATAR_CELEBRATING = require('../../assets/images/mascot-ustad-celebrating.jpg');

// Dedicated 3D Item Avatar for First Quick Sale Shelf Product
const ITEM_QUICK_MILK = require('../../assets/images/item-quick-milk.png');

/**
 * Professional Sales Counter Interactive Guided Tour
 *
 * 5 Focused Steps (Each with its own dedicated avatar):
 *  1: Quick Add -> Tap shelf product item to begin bill.
 *  2: Live Current Bill -> Highlights running grand total & live units count.
 *  3: Receipt Drawer -> Highlights the side arrow tab on the far right to view customer receipt.
 *  4: Credit Khata -> Highlights the Udhaar button to save credit without paper diaries.
 *  5: Counter Ready -> Clean minimalist victory card + "Start Real Selling ➔".
 */
export const CounterSpotlightTour: React.FC<CounterSpotlightTourProps> = ({
  itemLayout,
  topCardLayout,
  sidebarTabLayout,
  dockLayout,
  udhaarLayout,
  firstProduct,
  cartTotal,
  totalItemsCount,
  currencySymbol,
  isUrdu,
  darkMode,
  onTapItem,
  onDismiss,
  onOpenDrawer,
  onCloseDrawer,
  isDrawerOpen,
  drawerWidth,
}) => {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();

  // 1 = Tap Item, 2 = Live Bill, 3 = Receipt Drawer, 4 = Udhaar, 5 = Victory
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4 | 5>(1);

  // Active Udhaar target layout (uses measured ref width or accurate fallback)
  const activeUdhaarTarget = {
    x: udhaarLayout?.x ?? dockLayout.x,
    y: udhaarLayout?.y ?? dockLayout.y,
    width: udhaarLayout?.width ?? Math.round((dockLayout.width - 10) * 0.444),
    height: Math.max(udhaarLayout?.height || 0, dockLayout?.height || 0, 60),
  };

  // Active Drawer & Close Tab Coordinates
  const activeDrawerWidth = drawerWidth || Math.min(Math.round(windowWidth * 0.8), 320);
  const closeTabWidth = 38;
  const closeTabHeight = 52;
  const closeTabX = Math.max(0, windowWidth - activeDrawerWidth - closeTabWidth);
  const closeTabY = 26;

  // Animations
  const backdropFadeAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;
  const arrowBounceAnim = useRef(new Animated.Value(0)).current;
  const stepTransitionAnim = useRef(new Animated.Value(1)).current;
  const mascotPopAnim = useRef(new Animated.Value(0.92)).current;

  // Text Streaming State
  const [revealedWordCount, setRevealedWordCount] = useState<number>(0);
  const streamingTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Clean, professional, direct dialogue lines
  const storyLines: Record<1 | 2 | 3 | 4 | 5, { ur: string; en: string }> = {
    1: {
      ur: 'بل شروع کرنے کے لیے نیچے شیلف سے کسی بھی آئٹم پر ٹیپ کریں۔',
      en: "Tap any item on the shelf below to start your customer's bill.",
    },
    2: {
      ur: 'آپ کا کل بل اور آئٹمز کی تعداد یہاں خود بخود لائیو اپڈیٹ ہوتی ہے۔ رسید کی تفصیلات کے لیے کارڈ دبائیں۔',
      en: 'Your running total updates live right here. Tap this card to inspect the full receipt drawer.',
    },
    3: {
      ur: 'یہاں گاہک کی مکمل رسید، آئٹمز اور قیمتیں موجود ہیں۔ سائیڈ بار بند کرنے کے لیے اوپر تیر پر ٹیپ کریں۔',
      en: "Here is your customer's live receipt with items and totals. Tap the arrow above to close.",
    },
    4: {
      ur: 'گاہک ادھار مانگے؟ ایک ٹیپ سے کھاتے میں محفوظ کریں، بغیر کسی ڈائری کے۔',
      en: 'Customer needs credit? One tap logs it safely to ledger without paper diaries.',
    },
    5: {
      ur: 'آپ کا ڈیجیٹل کاؤنٹر اب مکمل تیار ہے۔ اصلی بل بنانا شروع کریں!',
      en: 'Your digital counter is live. Start billing your customers now!',
    },
  };

  const currentFullText = isUrdu
    ? storyLines[currentStep].ur
    : storyLines[currentStep].en;
  const currentWords = currentFullText.split(' ');
  const isTextStreamingDone = revealedWordCount >= currentWords.length;

  // Progressive streaming logic (2 words per 60ms)
  useEffect(() => {
    setRevealedWordCount(2); // start with first 2 words immediately
    TourFeedback.tickStep();

    if (streamingTimerRef.current) clearInterval(streamingTimerRef.current);

    streamingTimerRef.current = setInterval(() => {
      setRevealedWordCount((prev) => {
        const next = prev + 2;
        if (next >= currentWords.length) {
          if (streamingTimerRef.current) clearInterval(streamingTimerRef.current);
          return currentWords.length;
        }
        return next;
      });
    }, 60);

    return () => {
      if (streamingTimerRef.current) clearInterval(streamingTimerRef.current);
    };
  }, [currentStep, currentFullText, currentWords.length]);

  // Tap-to-Complete: Instant reveal of full text
  const completeTextInstantly = useCallback(() => {
    if (streamingTimerRef.current) clearInterval(streamingTimerRef.current);
    setRevealedWordCount(currentWords.length);
  }, [currentWords.length]);

  // Entrance & looping animations
  useEffect(() => {
    Animated.timing(backdropFadeAnim, {
      toValue: 1,
      duration: 250,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    }).start();

    // Beacon breathing pulse
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    pulseLoop.start();

    // Arrow bounce loop
    const arrowLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(arrowBounceAnim, {
          toValue: 8,
          duration: 480,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(arrowBounceAnim, {
          toValue: 0,
          duration: 480,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );
    arrowLoop.start();

    return () => {
      pulseLoop.stop();
      arrowLoop.stop();
    };
  }, [arrowBounceAnim, backdropFadeAnim, pulseAnim]);

  // Advance step with spring pop and haptic feedback
  const advanceToStep = (nextStep: 1 | 2 | 3 | 4 | 5) => {
    stepTransitionAnim.setValue(0.92);
    mascotPopAnim.setValue(0.88);

    Animated.parallel([
      Animated.spring(stepTransitionAnim, {
        toValue: 1,
        friction: 6,
        tension: 110,
        useNativeDriver: true,
      }),
      Animated.spring(mascotPopAnim, {
        toValue: 1,
        friction: 5,
        tension: 130,
        useNativeDriver: true,
      }),
    ]).start();

    if (nextStep === 3) {
      onOpenDrawer?.();
    } else if (currentStep === 3) {
      onCloseDrawer?.();
    }

    setCurrentStep(nextStep);
  };

  // Sync state if user closes drawer through background or drawer gestures
  const prevDrawerOpenRef = useRef(isDrawerOpen);
  useEffect(() => {
    if (currentStep === 3 && prevDrawerOpenRef.current && !isDrawerOpen) {
      advanceToStep(4);
    }
    prevDrawerOpenRef.current = isDrawerOpen;
  }, [isDrawerOpen, currentStep]);

  // 1. User taps item in Step 1
  const handleItemTap = () => {
    TourFeedback.bumpItemAdded();
    if (firstProduct) {
      onTapItem(firstProduct);
    }
    advanceToStep(2);
  };

  // 4. User taps Udhaar button in Step 4
  const handleUdhaarTap = () => {
    TourFeedback.doubleTapUdhaar();
    advanceToStep(5);
  };

  // 5. User finishes and starts real counter in Step 5
  const handleFinishVictory = () => {
    TourFeedback.celebrateVictory();
    onCloseDrawer?.();
    onDismiss();
  };

  // Safe dismiss if user skips tour at any point
  const handleDismiss = () => {
    onCloseDrawer?.();
    onDismiss();
  };

  // Tapping the speech bubble message advances cleanly to the next step
  const handleSpeechBubblePress = () => {
    if (!isTextStreamingDone) {
      completeTextInstantly();
      return;
    }
    TourFeedback.tickStep();
    if (currentStep === 1) {
      handleItemTap();
    } else if (currentStep === 2) {
      advanceToStep(3);
    } else if (currentStep === 3) {
      advanceToStep(4);
    } else if (currentStep === 4) {
      handleUdhaarTap();
    } else if (currentStep === 5) {
      handleFinishVictory();
    }
  };

  // Interpolations
  const auraScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1.0, 1.15],
  });

  const auraOpacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.85, 0.15],
  });

  const arrowUpBounce = arrowBounceAnim.interpolate({
    inputRange: [0, 8],
    outputRange: [0, -8],
  });

  const arrowDownBounce = arrowBounceAnim.interpolate({
    inputRange: [0, 8],
    outputRange: [0, 8],
  });

  const arrowRightBounce = arrowBounceAnim.interpolate({
    inputRange: [0, 8],
    outputRange: [0, 8],
  });

  // Dedicated Avatar selection per step
  const currentAvatar =
    currentStep === 1
      ? AVATAR_QUICK_SALE
      : currentStep === 2
      ? AVATAR_THINKING
      : currentStep === 3
      ? AVATAR_GET_STARTED
      : currentStep === 4
      ? AVATAR_THINKING
      : AVATAR_CELEBRATING;

  // Professional Step Titles
  const currentStepTitle = isUrdu
    ? currentStep === 1
      ? 'فوری سیل (ٹیپ کریں)'
      : currentStep === 2
      ? 'حالیہ بل (کارڈ پر ٹیپ کریں)'
      : currentStep === 3
      ? 'بل کی رسید (سائیڈ بار)'
      : currentStep === 4
      ? 'ادھار کھاتہ (بغیر ڈائری)'
      : 'کاؤنٹر تیار ہے!'
    : currentStep === 1
    ? 'Quick Sale (Tap Item)'
    : currentStep === 2
    ? 'Live Bill (Tap for Details)'
    : currentStep === 3
    ? 'Customer Receipt Drawer'
    : currentStep === 4
    ? 'Credit Khata'
    : 'Counter Ready!';

  // Dynamic header top positioning so it never overlaps the highlighted element
  const headerTop =
    currentStep === 2
      ? topCardLayout.y + topCardLayout.height + 14
      : currentStep === 4
      ? Math.max(120, activeUdhaarTarget.y - 190)
      : 30;

  return (
    <Animated.View
      style={[styles.overlayRoot, { opacity: backdropFadeAnim }]}
      pointerEvents="box-none">
      {/* Dark Ambient Backdrop (Absorbs taps outside target actions) */}
      <Pressable
        style={[
          styles.scrimBackdrop,
          currentStep === 3 && {
            width: Math.max(0, closeTabX),
          },
        ]}
        pointerEvents="auto"
        onPress={() => {
          if (currentStep === 3) {
            TourFeedback.tickStep();
            advanceToStep(4);
          }
        }}
      />

      {/* Top Header Dismiss/Skip Pill */}
      <View style={styles.topSkipBar}>
        <Pressable
          onPress={handleDismiss}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={({ pressed }) => [
            styles.skipButtonPill,
            pressed && { opacity: 0.7 },
          ]}>
          <Text style={styles.skipButtonText}>
            {isUrdu ? 'چھوڑیں ✕' : 'Skip ✕'}
          </Text>
        </Pressable>
      </View>

      {/* ================= STORY HEADER: LARGE 3D AVATAR & COMPACT SLEEK MESSAGE ================= */}
      <Animated.View
        style={[
          styles.mascotStoryHeader,
          currentStep === 3
            ? {
                top: undefined,
                bottom: Math.max(insets.bottom, 16) + 10,
                left: 12,
                right: 12,
              }
            : {
                top: headerTop,
                left: 12,
                right: 12,
              },
          { transform: [{ scale: mascotPopAnim }] },
        ]}
        pointerEvents="box-none">
        {/* Large Prominent 3D Avatar (108x108) */}
        <View style={styles.mascotAvatarOuter}>
          <ExpoImage
            source={currentAvatar}
            style={styles.mascotAvatarImg}
            contentFit="cover"
            transition={200}
          />
          <View style={styles.mascotStatusDot} />
        </View>

        {/* Compact, Sleek Speech Bubble (Smaller & sleeker than the avatar) */}
        <Pressable
          onPress={handleSpeechBubblePress}
          style={({ pressed }) => [
            styles.speechBubbleCard,
            pressed && { opacity: 0.88, transform: [{ scale: 0.98 }] },
          ]}>
          <View style={styles.speakerTagRow}>
            <Text style={styles.speakerNameText}>{currentStepTitle}</Text>
            {!isTextStreamingDone ? (
              <View style={styles.tapToSkipPill}>
                <Text style={styles.tapToSkipText}>
                  {isUrdu ? 'مکمل پڑھیں' : 'Tap to read'}
                </Text>
              </View>
            ) : (
              <View style={styles.stepBadgePill}>
                <Text style={styles.stepBadgeText}>{currentStep} / 5</Text>
              </View>
            )}
          </View>

          <Text style={styles.dialogueText}>
            {currentWords.slice(0, revealedWordCount).join(' ')}
            {!isTextStreamingDone && (
              <Text style={styles.streamingCursor}> ▋</Text>
            )}
          </Text>
        </Pressable>
      </Animated.View>

      {/* ================= STEP 1: TAP SHELF PRODUCT ================= */}
      {currentStep === 1 && (
        <Animated.View
          style={[
            styles.stepContainer,
            { transform: [{ scale: stepTransitionAnim }] },
          ]}
          pointerEvents="box-none">
          {/* Target Highlight Anchor for First Product */}
          <View
            pointerEvents="box-none"
            style={[
              styles.targetAnchor,
              {
                top: itemLayout.y,
                left: itemLayout.x,
                width: itemLayout.width,
                height: itemLayout.height,
              },
            ]}>
            {/* Glowing Breathing Outer Aura */}
            <Animated.View
              pointerEvents="none"
              style={[
                styles.auraWave,
                {
                  transform: [{ scale: auraScale }],
                  opacity: auraOpacity,
                },
              ]}
            />

            {/* Elevated Interactive First Item Button */}
            <Pressable
              onPress={handleItemTap}
              style={({ pressed }) => [
                styles.elevatedItemCard,
                pressed && { transform: [{ scale: 0.96 }] },
              ]}>
              <View style={styles.itemCardInner}>
                <View style={styles.itemIconBadge}>
                  <ExpoImage
                    source={ITEM_QUICK_MILK}
                    style={styles.itemThumbImage}
                    contentFit="contain"
                  />
                </View>
                <Text style={styles.itemTitle} numberOfLines={1}>
                  {firstProduct?.name || (isUrdu ? 'دودھ ۱ لیٹر' : 'Milk 1L')}
                </Text>
                <Text style={styles.itemPrice}>
                  {currencySymbol} {firstProduct?.price || 180}
                </Text>
              </View>
            </Pressable>
          </View>

          {/* Animated Arrow placed directly UNDER the product pointing UP */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.arrowWrapper,
              {
                top: itemLayout.y + itemLayout.height + 12,
                left: itemLayout.x + itemLayout.width / 2 - 18,
                transform: [{ translateY: arrowUpBounce }],
              },
            ]}>
            <Ionicons name="arrow-up" size={36} color="#10B981" />
          </Animated.View>
        </Animated.View>
      )}

      {/* ================= STEP 2: LIVE CURRENT BILL SPOTLIGHT ================= */}
      {currentStep === 2 && (
        <Animated.View
          style={[
            styles.stepContainer,
            { transform: [{ scale: stepTransitionAnim }] },
          ]}
          pointerEvents="box-none">
          {/* Target Highlight Anchor for Top Current Bill Card */}
          <Pressable
            onPress={() => {
              TourFeedback.tickStep();
              advanceToStep(3);
            }}
            style={[
              styles.targetAnchor,
              {
                top: topCardLayout.y,
                left: topCardLayout.x,
                width: topCardLayout.width,
                height: topCardLayout.height,
              },
            ]}>
            {/* Glowing Breathing Outer Aura */}
            <Animated.View
              pointerEvents="none"
              style={[
                styles.auraWave,
                {
                  transform: [{ scale: auraScale }],
                  opacity: auraOpacity,
                  borderColor: '#10B981',
                  borderRadius: 16,
                },
              ]}
            />
            {/* Crisp highlight line framing the real Current Bill card */}
            <View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFillObject,
                styles.topCardHighlightBorder,
              ]}
            />
          </Pressable>

          {/* Animated Arrow pointing UP to Current Bill */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.arrowWrapper,
              {
                top: topCardLayout.y + topCardLayout.height + 6,
                left: topCardLayout.x + topCardLayout.width / 2 - 18,
                transform: [{ translateY: arrowUpBounce }],
              },
            ]}>
            <Ionicons name="arrow-up" size={34} color="#10B981" />
          </Animated.View>
        </Animated.View>
      )}

      {/* ================= STEP 3: SIDE RECEIPT DRAWER DETAILS & CLOSE ARROW ================= */}
      {currentStep === 3 && (
        <Animated.View
          style={[
            styles.stepContainer,
            { transform: [{ scale: stepTransitionAnim }] },
          ]}
          pointerEvents="box-none">
          {/* Target Highlight Anchor for Reversible Close Drawer Tab */}
          <View
            pointerEvents="box-none"
            style={[
              styles.targetAnchor,
              {
                top: closeTabY,
                left: closeTabX,
                width: closeTabWidth,
                height: closeTabHeight,
              },
            ]}>
            {/* Glowing Breathing Outer Aura around Close Tab */}
            <Animated.View
              pointerEvents="none"
              style={[
                styles.auraWave,
                {
                  transform: [{ scale: auraScale }],
                  opacity: auraOpacity,
                  borderColor: '#38BDF8',
                  borderRadius: 10,
                },
              ]}
            />
            {/* Elevated Interactive Close Tab (Points RIGHT into drawer to close) */}
            <Pressable
              onPress={() => {
                TourFeedback.tickStep();
                advanceToStep(4);
              }}
              style={({ pressed }) => [
                styles.elevatedSideTab,
                pressed && { transform: [{ scale: 0.96 }] },
              ]}>
              <Ionicons name="arrow-forward" size={23} color="#FFFFFF" />
            </Pressable>
          </View>

          {/* Animated Arrow pointing UP directly toward the close arrow tab */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.arrowWrapper,
              {
                top: closeTabY + closeTabHeight + 8,
                left: closeTabX + 2,
                transform: [{ translateY: arrowUpBounce }],
              },
            ]}>
            <Ionicons name="arrow-up" size={34} color="#38BDF8" />
          </Animated.View>
        </Animated.View>
      )}

      {/* ================= STEP 4: UDHAAR CREDIT KHATA SPOTLIGHT ================= */}
      {currentStep === 4 && (
        <Animated.View
          style={[
            styles.stepContainer,
            { transform: [{ scale: stepTransitionAnim }] },
          ]}
          pointerEvents="box-none">
          {/* Target Highlight Anchor for Bottom Udhaar Button */}
          <View
            pointerEvents="box-none"
            style={[
              styles.targetAnchor,
              {
                top: activeUdhaarTarget.y,
                left: activeUdhaarTarget.x,
                width: activeUdhaarTarget.width,
                height: activeUdhaarTarget.height,
              },
            ]}>
            {/* Glowing Breathing Outer Aura around Udhaar */}
            <Animated.View
              pointerEvents="none"
              style={[
                styles.auraWave,
                {
                  transform: [{ scale: auraScale }],
                  opacity: auraOpacity,
                  borderColor: '#818CF8',
                  borderRadius: 16,
                },
              ]}
            />

            {/* Elevated Interactive Udhaar Button (Matching exact UI button) */}
            <Pressable
              onPress={handleUdhaarTap}
              style={({ pressed }) => [
                styles.elevatedUdhaarBtn,
                {
                  width: activeUdhaarTarget.width,
                  height: activeUdhaarTarget.height,
                },
                pressed && { transform: [{ scale: 0.96 }] },
              ]}>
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
              <View style={styles.dockIconBadge}>
                <MaterialCommunityIcons
                  name="book-open-page-variant"
                  size={21}
                  color="#4338CA"
                />
              </View>
              <View style={styles.dockTextCol}>
                <Text style={styles.dockUdhaarTopLabel}>
                  {isUrdu ? 'ادھار کھاتہ' : 'UDHAAR'}
                </Text>
                <Text style={styles.dockUdhaarSubLabel} numberOfLines={1}>
                  {isUrdu ? 'کھاتہ درج کریں' : 'Credit Khata'}
                </Text>
              </View>
            </Pressable>
          </View>

          {/* Animated Arrow ABOVE Udhaar button pointing DOWN */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.arrowWrapper,
              {
                top: Math.max(80, activeUdhaarTarget.y - 48),
                left: activeUdhaarTarget.x + activeUdhaarTarget.width / 2 - 18,
                transform: [{ translateY: arrowDownBounce }],
              },
            ]}>
            <Ionicons name="arrow-down" size={38} color="#818CF8" />
          </Animated.View>
        </Animated.View>
      )}

      {/* ================= STEP 5: READY TO SELL (CLEAN MINIMALIST VICTORY) ================= */}
      {currentStep === 5 && (
        <Animated.View
          style={[
            styles.stepContainer,
            { transform: [{ scale: stepTransitionAnim }] },
          ]}
          pointerEvents="box-none">
          {/* Clean Minimalist Victory Card */}
          <View style={styles.victoryCardContainer}>
            <View style={styles.minimalVictoryCard}>
              {/* Subtle Glowing Success Icon & Header */}
              <View style={styles.minimalHeaderRow}>
                <View style={styles.minimalIconPod}>
                  <Ionicons name="shield-checkmark" size={26} color="#10B981" />
                </View>
                <View style={styles.minimalHeaderTextCol}>
                  <Text style={styles.minimalTitle}>
                    {isUrdu ? 'کھاتہ اور بل محفوظ!' : 'Udhaar & Bill Saved!'}
                  </Text>
                  <Text style={styles.minimalSub}>
                    {isUrdu
                      ? 'اب ایک پائی کا حساب بھی ضائع نہیں ہوگا'
                      : 'Zero paper registers, zero lost money.'}
                  </Text>
                </View>
              </View>

              {/* Clean Single-Line Summary Capsule */}
              <View style={styles.minimalCapsuleRow}>
                <View style={styles.capsuleLeft}>
                  <Ionicons name="person-circle-outline" size={18} color="#94A3B8" />
                  <Text style={styles.capsuleCustomerText}>
                    {isUrdu ? 'حاجی محمد علی' : 'Haji M. Ali'}
                  </Text>
                </View>
                <View style={styles.capsuleRight}>
                  <Text style={styles.capsuleAmountText}>
                    {currencySymbol} {cartTotal > 0 ? cartTotal.toLocaleString() : '180'}
                  </Text>
                  <View style={styles.capsuleCheckDot}>
                    <Ionicons name="checkmark" size={10} color="#FFFFFF" />
                  </View>
                </View>
              </View>

              {/* Primary Call to Action: Start Real Selling */}
              <Pressable
                onPress={handleFinishVictory}
                accessibilityRole="button"
                accessibilityLabel={
                  isUrdu ? 'اصلی کاؤنٹر شروع کریں' : 'Start Real Selling'
                }
                style={({ pressed }) => [
                  styles.minimalStartBtn,
                  pressed && { opacity: 0.88, transform: [{ scale: 0.98 }] },
                ]}>
                <Ionicons name="rocket-outline" size={19} color="#FFFFFF" />
                <Text style={styles.minimalStartBtnText}>
                  {isUrdu ? 'اصلی کاؤنٹر شروع کریں ➔' : 'Start Real Selling ➔'}
                </Text>
              </Pressable>
            </View>
          </View>
        </Animated.View>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlayRoot: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
  },
  scrimBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(5, 10, 20, 0.78)',
  },
  topSkipBar: {
    position: 'absolute',
    top: 10,
    right: 14,
    zIndex: 10004,
  },
  skipButtonPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  skipButtonText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#CBD5E1',
  },

  /* Story Header: Prominent Avatar & Compact Sleek Message */
  mascotStoryHeader: {
    position: 'absolute',
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    zIndex: 10002,
  },
  mascotAvatarOuter: {
    width: 108,
    height: 108,
    borderRadius: 54,
    borderWidth: 3.5,
    borderColor: '#10B981',
    overflow: 'hidden',
    backgroundColor: '#064E3B',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.75,
    shadowRadius: 12,
    elevation: 12,
    position: 'relative',
  },
  mascotAvatarImg: {
    width: '100%',
    height: '100%',
  },
  mascotStatusDot: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#10B981',
    borderWidth: 3,
    borderColor: '#0F172A',
  },
  speechBubbleCard: {
    flex: 1,
    minHeight: 58,
    maxHeight: 74,
    justifyContent: 'center',
    backgroundColor: '#0F172A',
    borderRadius: 16,
    borderWidth: 1.6,
    borderColor: '#34D399',
    paddingHorizontal: 12,
    paddingVertical: 7,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 10,
    gap: 3,
  },
  speakerTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  speakerNameText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#34D399',
    letterSpacing: 0.4,
  },
  tapToSkipPill: {
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(52, 211, 153, 0.15)',
  },
  tapToSkipText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#94A3B8',
  },
  stepBadgePill: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 8,
    backgroundColor: 'rgba(52, 211, 153, 0.18)',
  },
  stepBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#34D399',
  },
  dialogueText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#F8FAFC',
    lineHeight: 16,
  },
  streamingCursor: {
    color: '#10B981',
    fontWeight: '900',
  },

  /* Step Anchors & Beacon */
  stepContainer: {
    ...StyleSheet.absoluteFillObject,
    pointerEvents: 'box-none',
  },
  targetAnchor: {
    position: 'absolute',
    zIndex: 10002,
  },
  auraWave: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 2.5,
    borderRadius: 14,
    backgroundColor: 'transparent',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 10,
    elevation: 6,
  },
  arrowWrapper: {
    position: 'absolute',
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10003,
  },

  /* Shelf Product Item Highlight */
  elevatedItemCard: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#34D399',
    backgroundColor: '#064E3B',
    padding: 8,
    elevation: 8,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    zIndex: 10003,
  },
  itemCardInner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  itemIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    overflow: 'hidden',
  },
  itemThumbImage: {
    width: 38,
    height: 38,
  },
  itemTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ECFDF5',
  },
  itemPrice: {
    fontSize: 12,
    fontWeight: '900',
    color: '#34D399',
  },

  /* Current Bill Top Card Crisp Highlight */
  topCardHighlightBorder: {
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#10B981',
    backgroundColor: 'transparent',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 8,
    elevation: 6,
  },

  /* Side Drawer Blue Edge Tab Highlight (Anchored to Right Edge) */
  elevatedSideTab: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#0265FF',
    borderTopLeftRadius: 10,
    borderBottomLeftRadius: 10,
    borderTopRightRadius: 0,
    borderBottomRightRadius: 0,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 10,
    shadowColor: '#0265FF',
    shadowOffset: { width: -3, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 6,
    zIndex: 10003,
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
  },
  edgeTabBadgeText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '900',
  },

  /* Udhaar Button Highlight */
  elevatedUdhaarBtn: {
    width: '100%',
    height: '100%',
    minHeight: 60,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(165, 180, 252, 0.65)',
    overflow: 'hidden',
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    gap: 9,
    backgroundColor: '#4338CA',
    elevation: 8,
    shadowColor: '#4338CA',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    zIndex: 10003,
  },
  paymentBtnGlaze: {
    ...StyleSheet.absoluteFillObject,
  },
  dockIconBadge: {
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
  dockTextCol: {
    justifyContent: 'center',
    zIndex: 2,
  },
  dockUdhaarTopLabel: {
    fontSize: 12,
    fontWeight: '900',
    color: '#E0E7FF',
    letterSpacing: 0.6,
  },
  dockUdhaarSubLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  /* Step 5: Clean Minimalist Victory Card */
  victoryCardContainer: {
    position: 'absolute',
    top: 156,
    left: 16,
    right: 16,
    zIndex: 10003,
  },
  minimalVictoryCard: {
    backgroundColor: '#0F172A',
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: 'rgba(16, 185, 129, 0.45)',
    paddingHorizontal: 18,
    paddingVertical: 18,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 10,
    gap: 14,
  },
  minimalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  minimalIconPod: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  minimalHeaderTextCol: {
    flex: 1,
    gap: 2,
  },
  minimalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#ECFDF5',
    letterSpacing: -0.2,
  },
  minimalSub: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#94A3B8',
    lineHeight: 16,
  },
  minimalCapsuleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 14,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  capsuleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  capsuleCustomerText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#F1F5F9',
  },
  capsuleRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  capsuleAmountText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#34D399',
  },
  capsuleCheckDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
  },
  minimalStartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#10B981',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 5,
  },
  minimalStartBtnText: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
});
