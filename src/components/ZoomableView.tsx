import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

/**
 * ZoomableView — pinch-to-zoom wrapper for the receipt preview (Receipt
 * cycle, user decision 2026-12-09: "add pinch-to-zoom on the preview").
 *
 * Implemented with plain RN touch events (two-finger distance) instead of
 * react-native-gesture-handler/reanimated: neither library is wired into
 * this app's babel/build setup, and adding them mid-programme risks the
 * build for one surface. Behaviour: pinch scales 1–3×, one-finger drag
 * pans while zoomed, double-tap or the reset button returns to 1×.
 * Explicit +/− buttons are provided as the non-gesture alternative.
 * The zoom transform is visual only — layout (and the receipt's own
 * measurements) never change.
 */
interface ZoomableViewProps {
  children: React.ReactNode;
  maxScale?: number;
  onScaleChange?: (scale: number) => void;
}

export const ZoomableView: React.FC<ZoomableViewProps> = ({
  children,
  maxScale = 3,
  onScaleChange,
}) => {
  const [scale, setScaleState] = useState(1);
  const [tx, setTx] = useState(0);
  const [ty, setTy] = useState(0);
  const pinchRef = useRef<{ d: number; scale: number } | null>(null);
  const panRef = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null);
  const lastTapRef = useRef(0);
  const scaleRef = useRef(1);

  const setScale = (v: number) => {
    const clamped = Math.min(maxScale, Math.max(1, v));
    scaleRef.current = clamped;
    setScaleState(clamped);
    if (clamped === 1) {
      setTx(0);
      setTy(0);
    }
    onScaleChange?.(clamped);
  };

  const touchDist = (touches: readonly { pageX: number; pageY: number }[]) =>
    Math.hypot(touches[0].pageX - touches[1].pageX, touches[0].pageY - touches[1].pageY);

  return (
    <View style={styles.root}>
      <View
        style={{ transform: [{ translateX: tx }, { translateY: ty }, { scale }] }}
        onTouchStart={(e) => {
          const touches = e.nativeEvent.touches;
          if (touches.length === 2) {
            pinchRef.current = { d: touchDist(touches), scale: scaleRef.current };
            panRef.current = null;
          } else if (touches.length === 1) {
            const now = Date.now();
            if (now - lastTapRef.current < 300) {
              setScale(1);
            }
            lastTapRef.current = now;
            panRef.current = { x: touches[0].pageX, y: touches[0].pageY, tx, ty };
          }
        }}
        onTouchMove={(e) => {
          const touches = e.nativeEvent.touches;
          if (touches.length === 2 && pinchRef.current && pinchRef.current.d > 0) {
            setScale(pinchRef.current.scale * (touchDist(touches) / pinchRef.current.d));
          } else if (touches.length === 1 && panRef.current && scaleRef.current > 1) {
            setTx(panRef.current.tx + (touches[0].pageX - panRef.current.x));
            setTy(panRef.current.ty + (touches[0].pageY - panRef.current.y));
          }
        }}
        onTouchEnd={(e) => {
          if (e.nativeEvent.touches.length < 2) pinchRef.current = null;
          if (e.nativeEvent.touches.length === 0) panRef.current = null;
        }}>
        {children}
      </View>

      <View style={styles.controls} pointerEvents="box-none">
        <Pressable
          onPress={() => setScale(scaleRef.current + 0.5)}
          accessibilityRole="button"
          accessibilityLabel="Zoom in"
          style={styles.ctrlBtn}>
          <Text style={styles.ctrlText}>+</Text>
        </Pressable>
        <Pressable
          onPress={() => setScale(scaleRef.current - 0.5)}
          accessibilityRole="button"
          accessibilityLabel="Zoom out"
          style={styles.ctrlBtn}>
          <Text style={styles.ctrlText}>−</Text>
        </Pressable>
        {scale > 1 && (
          <Pressable
            onPress={() => setScale(1)}
            accessibilityRole="button"
            accessibilityLabel="Reset zoom"
            style={[styles.ctrlBtn, styles.ctrlWide]}>
            <Text style={styles.ctrlText}>1×</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    position: 'relative',
  },
  controls: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    gap: 8,
  },
  ctrlBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(15,23,42,0.82)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctrlWide: {
    width: 52,
  },
  ctrlText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
  },
});