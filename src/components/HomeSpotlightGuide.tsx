import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { TourFeedback } from '@/utils/tourSoundHaptics';

const MASCOT_GET_STARTED = require('../../assets/images/mascot-ustad-get-started.jpg');

interface TargetLayout {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface HomeSpotlightGuideProps {
  targetLayout: TargetLayout;
  isUrdu: boolean;
  darkMode: boolean;
  primarySaleBg: string;
  onPress: () => void;
  onDismiss: () => void;
}

/**
 * First-Launch Darkened Screen Spotlight with Pulsing New Bill & Animated Arrow
 * - Darkens the entire home screen with semi-transparent backdrop
 * - Only clicking [Skip ✕] closes the flow (clicking dark backdrop does not dismiss)
 * - Highlights and elevates the New Bill hero card
 * - Radiating glowing emerald halo with continuous breathing pulse
 * - Animated bouncing arrow placed directly UNDER the New Bill button, pointing UP
 * - Bilingual helper pill under the arrow + Skip button at top
 */
export const HomeSpotlightGuide: React.FC<HomeSpotlightGuideProps> = ({
  targetLayout,
  isUrdu,
  darkMode,
  primarySaleBg,
  onPress,
  onDismiss,
}) => {
  // 1. Entrance backdrop fade
  const backdropFadeAnim = useRef(new Animated.Value(0)).current;

  // 2. Continuous breathing pulse for glowing beacon aura
  const pulseAnim = useRef(new Animated.Value(0)).current;

  // 3. Continuous bouncing animation for pointing arrow
  const arrowBounceAnim = useRef(new Animated.Value(0)).current;

  // 4. Subtle initial card pop
  const cardScaleAnim = useRef(new Animated.Value(0.94)).current;

  // Progressive streaming text (2 words every 60ms)
  const fullDialogue = isUrdu
    ? 'نیا بل بنانے اور کاؤنٹر شروع کرنے کے لیے اوپر "نیا بل" بٹن پر ٹیپ کریں۔'
    : "Tap the 'New Bill' button above to open your sales counter and start billing.";
  const dialogueWords = fullDialogue.split(' ');
  const [revealedWordCount, setRevealedWordCount] = useState<number>(2);
  const streamingTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    TourFeedback.tickStep();

    streamingTimerRef.current = setInterval(() => {
      setRevealedWordCount((prev) => {
        const next = prev + 2;
        if (next >= dialogueWords.length) {
          if (streamingTimerRef.current) clearInterval(streamingTimerRef.current);
          return dialogueWords.length;
        }
        return next;
      });
    }, 70);

    return () => {
      if (streamingTimerRef.current) clearInterval(streamingTimerRef.current);
    };
  }, [fullDialogue, dialogueWords.length]);

  const isTextStreamingDone = revealedWordCount >= dialogueWords.length;

  const completeTextInstantly = () => {
    if (streamingTimerRef.current) clearInterval(streamingTimerRef.current);
    setRevealedWordCount(dialogueWords.length);
  };

  const handleStartPress = () => {
    TourFeedback.bumpItemAdded();
    onPress();
  };

  useEffect(() => {
    // Fade in dark backdrop and pop card
    Animated.parallel([
      Animated.timing(backdropFadeAnim, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.spring(cardScaleAnim, {
        toValue: 1,
        friction: 6,
        tension: 90,
        useNativeDriver: true,
      }),
    ]).start();

    // Pulse loop for glowing aura (breathes continuously)
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 950,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 950,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    pulseLoop.start();

    // Arrow bounce loop (rhythmic up/down bobbing towards button)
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
  }, [arrowBounceAnim, backdropFadeAnim, cardScaleAnim, pulseAnim]);

  // Interpolations for pulsing beacon aura
  const auraScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1.0, 1.15],
  });

  const auraOpacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.85, 0.15],
  });

  const aura2Scale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1.02, 1.25],
  });

  const aura2Opacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.55, 0.05],
  });

  // Arrow bobs upwards towards the bottom of the New Bill button
  const arrowTranslateAnim = arrowBounceAnim.interpolate({
    inputRange: [0, 8],
    outputRange: [0, -9],
  });

  // Precise geometry: center of New Bill card and bottom edge
  const buttonCenterX = targetLayout.x + targetLayout.width / 2;
  const buttonBottomY = targetLayout.y + targetLayout.height;

  return (
    <Animated.View
      style={[styles.overlayRoot, { opacity: backdropFadeAnim }]}
      pointerEvents="box-none">
      {/* 1. Dark Backdrop Scrim (touches absorbed without dismissing) */}
      <View style={styles.scrimBackdrop} pointerEvents="auto" />

      {/* 2. Top Bar Skip Pill (ONLY clicking Skip closes the flow) */}
      <View
        style={[
          styles.topControlRow,
          isUrdu ? { left: 16 } : { right: 16 },
        ]}
        pointerEvents="box-none">
        <Pressable
          onPress={onDismiss}
          hitSlop={14}
          accessibilityRole="button"
          accessibilityLabel={isUrdu ? 'چھوڑیں' : 'Skip guide'}
          style={({ pressed }) => [
            styles.skipPill,
            pressed && styles.skipPillPressed,
          ]}>
          <Text style={styles.skipPillText}>
            {isUrdu ? 'چھوڑیں ✕' : 'Skip ✕'}
          </Text>
        </Pressable>
      </View>

      {/* 3. Highlighted & Elevated New Bill Card with Pulsing Aura */}
      <View
        pointerEvents="box-none"
        style={[
          styles.cardAnchor,
          {
            top: targetLayout.y,
            left: targetLayout.x,
            width: targetLayout.width,
            height: targetLayout.height,
          },
        ]}>
        {/* Layer 1: Outer Breathing Glowing Aura Wave 2 */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.auraWave,
            {
              transform: [{ scale: aura2Scale }],
              opacity: aura2Opacity,
              borderColor: '#6EE7B7',
            },
          ]}
        />

        {/* Layer 2: Main Pulsing Glowing Beacon Aura Wave 1 */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.auraWave,
            {
              transform: [{ scale: auraScale }],
              opacity: auraOpacity,
              borderColor: '#34D399',
            },
          ]}
        />

        {/* Layer 3: Interactive Elevated Card */}
        <Animated.View
          style={[
            styles.highlightedCardOuter,
            { transform: [{ scale: cardScaleAnim }] },
          ]}>
          <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={isUrdu ? 'نیا بل بنائیں' : 'Start a new bill'}
            style={({ pressed }) => [
              styles.highlightedCard,
              { backgroundColor: primarySaleBg },
              pressed && styles.cardPressed,
            ]}>
            <Image
              source={require('../../assets/images/new-bill-card-bg.jpg')}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
            />
            {darkMode ? (
              <View pointerEvents="none" style={styles.heroCardDarkGlaze} />
            ) : null}

            {/* Glowing inner border frame */}
            <View pointerEvents="none" style={styles.cardGlowBorder} />

            <View style={styles.duoTopRow}>
              <View style={styles.newBillIconBox}>
                <Ionicons name="calculator" size={22} color="#FFFFFF" />
              </View>

              <View style={styles.startBadgePill}>
                <View style={styles.startBadgeDot} />
                <Text style={styles.startBadgeText}>
                  {isUrdu ? 'یہاں ٹیپ کریں' : 'Tap to start'}
                </Text>
              </View>

              <View style={styles.newBillArrowCircle}>
                <Ionicons
                  name={isUrdu ? 'arrow-back' : 'arrow-forward'}
                  size={16}
                  color="#064E3B"
                />
              </View>
            </View>

            <View style={styles.duoTextCol}>
              <Text style={styles.newBillTitle} numberOfLines={1}>
                {isUrdu ? 'نیا بل' : 'New Bill'}
              </Text>
              <Text style={styles.newBillSub} numberOfLines={1}>
                {isUrdu ? 'تیز نقد یا ادھار' : 'Fast cash & udhaar'}
              </Text>
            </View>
          </Pressable>
        </Animated.View>
      </View>

      {/* 4. Animated Arrow placed directly UNDER the button, centered on buttonCenterX and pointing UP */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.arrowWrapper,
          {
            top: buttonBottomY + 12,
            left: buttonCenterX - 18,
            transform: [{ translateY: arrowTranslateAnim }],
          },
        ]}>
        <Ionicons name="arrow-up" size={36} color="#34D399" />
      </Animated.View>

      {/* 5. 3D "Ustad Ji" Mascot & "Let's Get Started" Speech Bubble pointing to New Bill */}
      <View
        pointerEvents="box-none"
        style={[
          styles.mascotCalloutWrapper,
          {
            top: buttonBottomY + 54,
            left: 12,
            right: 12,
          },
        ]}>
        {/* Left: Enlarged 3D Avatar (Ustad Ji gesturing "Let's Get Started!") */}
        <View style={styles.mascotAvatarOuter}>
          <Image
            source={MASCOT_GET_STARTED}
            style={styles.mascotAvatarImg}
            contentFit="cover"
            transition={200}
          />
          <View style={styles.mascotStatusDot} />
        </View>

        {/* Right: Thought / Speech Bubble with Tap-to-Start */}
        <Pressable
          onPress={isTextStreamingDone ? handleStartPress : completeTextInstantly}
          accessibilityRole="button"
          accessibilityLabel={
            isUrdu
              ? 'نیا بل شروع کرنے کے لیے یہاں ٹیپ کریں'
              : 'Tap here to start your first bill'
          }
          style={({ pressed }) => [
            styles.speechBubbleCard,
            pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] },
          ]}>
          <View style={styles.speakerTagRow}>
            <Text style={styles.speakerNameText}>
              {isUrdu ? 'اسمارٹ کاؤنٹر گائیڈ' : "Quick Guide (Sales Counter)"}
            </Text>
          </View>

          <Text style={styles.dialogueText}>
            {dialogueWords.slice(0, revealedWordCount).join(' ')}
            {!isTextStreamingDone && (
              <Text style={styles.streamingCursor}> ▋</Text>
            )}
          </Text>
        </Pressable>
      </View>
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
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
  },
  topControlRow: {
    position: 'absolute',
    top: 14,
    zIndex: 10001,
  },
  skipPill: {
    paddingHorizontal: 15,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: 'rgba(30, 41, 59, 0.92)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 5,
    elevation: 6,
  },
  skipPillPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.96 }],
  },
  skipPillText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#F1F5F9',
    letterSpacing: 0.3,
  },
  cardAnchor: {
    position: 'absolute',
    zIndex: 10000,
  },
  auraWave: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 28,
    borderWidth: 3,
    backgroundColor: 'rgba(52, 211, 153, 0.14)',
  },
  highlightedCardOuter: {
    flex: 1,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.75,
    shadowRadius: 18,
    elevation: 12,
  },
  highlightedCard: {
    flex: 1,
    borderRadius: 22,
    borderCurve: 'continuous',
    padding: 15,
    justifyContent: 'space-between',
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 2.2,
    borderColor: '#34D399',
  },
  cardGlowBorder: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  cardPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.98 }],
  },
  heroCardDarkGlaze: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(2, 16, 12, 0.22)',
  },
  duoTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  newBillIconBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  startBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4.5,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#10B981',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.16,
    shadowRadius: 3,
    elevation: 3,
  },
  startBadgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#059669',
  },
  startBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#065F46',
    letterSpacing: 0.2,
  },
  newBillArrowCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  duoTextCol: {
    gap: 2,
  },
  newBillTitle: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  newBillSub: {
    color: '#D1FAE5',
    fontSize: 12,
    fontWeight: '600',
  },
  arrowWrapper: {
    position: 'absolute',
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10003,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.7,
    shadowRadius: 8,
    elevation: 14,
  },
  mascotCalloutWrapper: {
    position: 'absolute',
    zIndex: 10003,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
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
  tapToStartBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 8,
    backgroundColor: '#059669',
    borderWidth: 1,
    borderColor: '#34D399',
  },
  tapToStartBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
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
});
