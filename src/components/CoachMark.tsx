import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

/**
 * CoachMark — the interactive teaching overlay (design locked in the
 * onboarding simulation, design/onboarding-sim.html).
 *
 * The dim is four separate segments around a REAL hole: nothing covers the
 * highlighted element, so the user's tap lands on the element itself and
 * its own handler advances the lesson. There is deliberately no "Got it"
 * button — action steps advance by doing; only pure-information steps
 * ('look') get a Next button. Skip is always present and permanent.
 *
 * Targets are measured with measureInWindow and converted into the
 * overlay's own coordinate space, so the overlay works at screen level,
 * inside modals and inside panels. While visible it re-measures on an
 * interval so the hole stays glued to the element during scrolls and
 * layout animations.
 */

export interface CoachLayout {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface CoachMarkProps {
  targetRef: React.RefObject<any>;
  stepTag: string;
  title: string;
  body: string;
  kind: 'action' | 'look';
  tapLine: string;
  nextLabel: string;
  skipLabel: string;
  stepIndex?: number;
  totalSteps?: number;
  onNext?: () => void;
  onSkip: () => void;
  /** Pin the tip card to the top (e.g. while the keyboard is open). */
  tipDockTop?: boolean;
}

const PAD = 5;

export const CoachMark: React.FC<CoachMarkProps> = ({
  targetRef,
  stepTag,
  title,
  body,
  kind,
  tapLine,
  nextLabel,
  skipLabel,
  stepIndex,
  totalSteps,
  onNext,
  onSkip,
  tipDockTop = false,
}) => {
  const rootRef = useRef<View>(null);
  const [hole, setHole] = useState<CoachLayout | null>(null);
  const [rootSize, setRootSize] = useState({ width: 0, height: 0 });
  const [rootOrigin, setRootOrigin] = useState({ x: 0, y: 0 });
  const pulse = useRef(new Animated.Value(0)).current;
  const win = useWindowDimensions();

  const measure = () => {
    const root: any = rootRef.current;
    const target: any = targetRef?.current;
    if (!root || !target || typeof target.measureInWindow !== 'function') return;
    root.measureInWindow((ox: number, oy: number, ow: number, oh: number) => {
      if (ow > 0 && oh > 0) {
        setRootSize({ width: ow, height: oh });
        setRootOrigin({ x: ox, y: oy });
      }
      target.measureInWindow((x: number, y: number, w: number, h: number) => {
        if (w <= 0 || h <= 0) return;
        setHole({
          x: x - ox - PAD,
          y: y - oy - PAD,
          width: w + PAD * 2,
          height: h + PAD * 2,
        });
      });
    });
  };

  // Re-measure on mount, whenever the step changes, and on an interval so
  // the hole tracks the element through scrolls and animations.
  useEffect(() => {
    measure();
    const id = setInterval(measure, 350);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepTag, targetRef]);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 1400, useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  if (!hole || rootSize.width === 0) {
    // Render the root (invisible) so it can be measured next tick.
    return <View ref={rootRef} pointerEvents="box-none" style={styles.root} />;
  }

  const { width: W, height: H } = rootSize;
  const seg = (style: object) => <View pointerEvents="auto" style={[styles.seg, style]} />;
  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.09] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.85, 0] });

  const tipBelow = !tipDockTop && hole.y + hole.height + 196 < H;
  // Clamp the tip card into the visible window, not just the overlay root:
  // inside wide/centred containers (e.g. the Day-End modal on a wide web
  // viewport) the root can extend past the screen edge, and the card's text
  // was clipped mid-word at the right edge (found in the cycle-1 render QA).
  const tipWidth = Math.min(W, win.width) - 28;
  const tipMaxLeft = Math.max(14, W - 14 - tipWidth);
  const tipLeft = Math.min(Math.max(14, -rootOrigin.x + 14), tipMaxLeft);
  const tipHoriz = { left: tipLeft, width: tipWidth, right: undefined as undefined };
  const tipStyle = tipDockTop
    ? { top: 54, ...tipHoriz }
    : tipBelow
      ? { top: hole.y + hole.height + 14, ...tipHoriz }
      : { bottom: H - hole.y + 14, ...tipHoriz };

  return (
    <View ref={rootRef} pointerEvents="box-none" style={styles.root}>
      {seg({ left: 0, top: 0, width: W, height: Math.max(0, hole.y) })}
      {seg({ left: 0, top: hole.y + hole.height, width: W, height: Math.max(0, H - (hole.y + hole.height)) })}
      {seg({ left: 0, top: hole.y, width: Math.max(0, hole.x), height: hole.height })}
      {seg({ left: hole.x + hole.width, top: hole.y, width: Math.max(0, W - (hole.x + hole.width)), height: hole.height })}

      <View
        pointerEvents="none"
        style={[
          styles.hole,
          { left: hole.x, top: hole.y, width: hole.width, height: hole.height },
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.ring,
          {
            left: hole.x - 6,
            top: hole.y - 6,
            width: hole.width + 12,
            height: hole.height + 12,
            opacity: ringOpacity,
            transform: [{ scale: ringScale }],
          },
        ]}
      />
      {kind === 'action' && (
        <Text
          pointerEvents="none"
          style={[styles.finger, { left: hole.x + hole.width - 24, top: hole.y + hole.height - 2 }]}>
          👆
        </Text>
      )}

      <View style={[styles.tip, tipStyle]}>
        <Text style={styles.stepTag}>{stepTag}</Text>
        {!!title && <Text style={styles.title}>{title}</Text>}
        <Text style={styles.body}>{body}</Text>
        {kind === 'action' ? (
          <Text style={styles.tapLine}>👆 {tapLine}</Text>
        ) : null}
        <View style={styles.row}>
          <Pressable onPress={onSkip} hitSlop={8} accessibilityRole="button">
            <Text style={styles.skip}>✕ {skipLabel}</Text>
          </Pressable>
          {!!totalSteps && !!stepIndex && (
            <View style={styles.dots}>
              {Array.from({ length: totalSteps }, (_, i) => (
                <View key={i} style={[styles.dot, i + 1 === stepIndex && styles.dotOn]} />
              ))}
            </View>
          )}
          {kind === 'look' ? (
            <Pressable onPress={onNext} style={styles.nextBtn} accessibilityRole="button">
              <Text style={styles.nextText}>{nextLabel}</Text>
            </Pressable>
          ) : (
            <View />
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, zIndex: 90 },
  seg: { position: 'absolute', backgroundColor: 'rgba(9,20,14,0.74)' },
  hole: {
    position: 'absolute',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.9)',
  },
  ring: {
    position: 'absolute',
    borderRadius: 22,
    borderWidth: 2,
    borderColor: 'rgba(16,185,129,0.85)',
  },
  finger: { position: 'absolute', fontSize: 24 },
  tip: {
    position: 'absolute',
    left: 14,
    right: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  stepTag: { fontSize: 10.5, fontWeight: '800', letterSpacing: 1.2, color: '#059669' },
  title: { fontSize: 14.5, fontWeight: '800', color: '#1F2A24', marginTop: 4, lineHeight: 20 },
  body: { fontSize: 12, color: '#5C6B61', marginTop: 4, lineHeight: 18 },
  tapLine: { fontSize: 11.5, fontWeight: '800', color: '#059669', marginTop: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  skip: { fontSize: 12, fontWeight: '700', color: '#8A948C' },
  dots: { flexDirection: 'row', gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#D8D4C4' },
  dotOn: { width: 16, borderRadius: 3, backgroundColor: '#059669' },
  nextBtn: { backgroundColor: '#059669', borderRadius: 10, paddingVertical: 8, paddingHorizontal: 16 },
  nextText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
});
