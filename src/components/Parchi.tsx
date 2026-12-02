import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleProp, ImageStyle } from 'react-native';

/**
 * Parchi — the Shop Keeper mascot (Parchi V2 · Awning Hat, approved 2026-12-02).
 * Pre-rendered vector poses from design/parchi/; `animated` adds a gentle
 * idle bob. In-app motion stays calm: no spinning, no bouncing at the counter.
 */
export type ParchiMood =
  | 'idle' | 'greeting' | 'happy' | 'celebrate' | 'nod' | 'proud'
  | 'concerned' | 'sorry' | 'thinking' | 'sleepy' | 'present' | 'thumbsup';

const MOODS: Record<ParchiMood, ReturnType<typeof require>> = {
  idle: require('../../assets/parchi/parchi_idle.png'),
  greeting: require('../../assets/parchi/parchi_greeting.png'),
  happy: require('../../assets/parchi/parchi_happy.png'),
  celebrate: require('../../assets/parchi/parchi_celebrate.png'),
  nod: require('../../assets/parchi/parchi_nod.png'),
  proud: require('../../assets/parchi/parchi_proud.png'),
  concerned: require('../../assets/parchi/parchi_concerned.png'),
  sorry: require('../../assets/parchi/parchi_sorry.png'),
  thinking: require('../../assets/parchi/parchi_thinking.png'),
  sleepy: require('../../assets/parchi/parchi_sleepy.png'),
  present: require('../../assets/parchi/parchi_present.png'),
  thumbsup: require('../../assets/parchi/parchi_thumbsup.png'),
};

interface ParchiProps {
  mood?: ParchiMood;
  /** Width in px; height follows the 500:560 pose aspect. */
  size?: number;
  /** Gentle idle bob (disable for Calm Mode / dense lists). */
  animated?: boolean;
  style?: StyleProp<ImageStyle>;
}

export function Parchi({ mood = 'idle', size = 96, animated = false, style }: ParchiProps) {
  const bob = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!animated) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [animated, bob]);

  const translateY = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.03] });

  return (
    <Animated.Image
      source={MOODS[mood]}
      style={[{ width: size, height: size * 1.12, transform: [{ translateY }] }, style]}
      resizeMode="contain"
      accessibilityLabel={`Parchi the receipt mascot, ${mood}`}
    />
  );
}
