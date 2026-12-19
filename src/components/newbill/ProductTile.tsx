import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { Product } from '@/types';
import { getProductLocalAsset } from '@/constants/productAssets';
import {
  NB,
  categoryTint,
  formatQty,
  isLoose,
  realImageUri,
  unitShort,
  type NbPalette,
} from './palette';

export interface TileRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Props {
  product: Product;
  displayName: string;
  qty: number; // 0 = not in bill
  active: boolean; // last-pressed, shows the stepper overlay
  rect: boolean; // rectangle view
  width: number;
  palette: NbPalette;
  currencySymbol: string;
  language: string;
  reducedMotion: boolean;
  tileRef?: React.Ref<any>;
  onTap: (product: Product) => void;
  onFly: (product: Product, from: TileRect) => void;
  onMinus: (product: Product) => void;
  onPlus: (product: Product) => void;
  onQtyPress: (product: Product) => void;
  onLongPress: (product: Product) => void;
  addLabel: string;
  decreaseLabel: string;
  increaseLabel: string;
  changeQtyLabel: string;
}

const SPRING = Easing.bezier(0.34, 1.56, 0.64, 1);
const LETTER_EASE = Easing.bezier(0.34, 1.3, 0.64, 1);

/**
 * New Bill v24 tile (grid + rectangle). Values from the mockup CSS:
 * grid r20 pad 8/8/10, photo 4:3 r14, initial 42/800, name 14/700,
 * price pill #EEF0F3 13/800; stepper pill h38 over the photo's bottom
 * strip on the ONE active card; qty chip top-right otherwise.
 */
export const ProductTile: React.FC<Props> = ({
  product,
  displayName,
  qty,
  active,
  rect,
  width,
  palette: pal,
  currencySymbol,
  language,
  reducedMotion,
  tileRef,
  onTap,
  onFly,
  onMinus,
  onPlus,
  onQtyPress,
  onLongPress,
  addLabel,
  decreaseLabel,
  increaseLabel,
  changeQtyLabel,
}) => {
  const selected = qty > 0;
  const loose = isLoose(product);
  const photoUri = realImageUri(product);
  const localAsset = getProductLocalAsset(product.image) || getProductLocalAsset(product.imageUri) || getProductLocalAsset(product.id);
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const showPhoto = !!localAsset || (!!photoUri && failedUri !== photoUri);
  const tint = categoryTint(product.category, pal.dark);
  const initial = (displayName.trim().charAt(0) || '?').toUpperCase();
  const isUrdu = language === 'ur';

  const photoRef = useRef<View>(null);
  const popAnim = useRef(new Animated.Value(1)).current;
  const letterAnim = useRef(new Animated.Value(active ? 1 : 0)).current;
  const stepperAnim = useRef(new Animated.Value(active ? 1 : 0)).current;
  const qtyPopAnim = useRef(new Animated.Value(1)).current;
  const chipAnim = useRef(new Animated.Value(1)).current;
  const prevActiveRef = useRef(active);
  const prevQtyRef = useRef(qty);
  const longPressFiredRef = useRef(false);

  // Letter makes room for the pill (grid: ty -15 scale .68; rect: ty -15
  // scale .85, tinfo ty -17) — .28s cubic-bezier(.34,1.3,.64,1).
  useEffect(() => {
    if (reducedMotion) {
      letterAnim.setValue(active ? 1 : 0);
      return;
    }
    Animated.timing(letterAnim, {
      toValue: active ? 1 : 0,
      duration: 280,
      easing: LETTER_EASE,
      useNativeDriver: true,
    }).start();
  }, [active, letterAnim, reducedMotion]);

  // Stepper entrance once per newly-active card: .32s spring from
  // opacity 0 / translateY 10 / scale .82.
  useEffect(() => {
    const becameActive = active && !prevActiveRef.current;
    const leftActive = !active && prevActiveRef.current;
    prevActiveRef.current = active;
    if (becameActive) {
      if (reducedMotion) {
        stepperAnim.setValue(1);
      } else {
        stepperAnim.setValue(0);
        Animated.timing(stepperAnim, {
          toValue: 1,
          duration: 320,
          easing: SPRING,
          useNativeDriver: true,
        }).start();
      }
    }
    // Qty chip pop-in on the card the controls just left (.3s spring).
    if (leftActive && qty > 0 && !reducedMotion) {
      chipAnim.setValue(0);
      Animated.timing(chipAnim, {
        toValue: 1,
        duration: 300,
        easing: SPRING,
        useNativeDriver: true,
      }).start();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  // Qty number pop on + / − / tap-add: scale 1.3 → 1, 220ms.
  useEffect(() => {
    const changed = prevQtyRef.current !== qty;
    prevQtyRef.current = qty;
    if (!changed || !active || reducedMotion) return;
    qtyPopAnim.setValue(1.3);
    Animated.timing(qtyPopAnim, {
      toValue: 1,
      duration: 220,
      easing: SPRING,
      useNativeDriver: true,
    }).start();
  }, [qty, active, qtyPopAnim, reducedMotion]);

  const handlePress = () => {
    // Long-press suppression guard: the press that follows a long-press
    // must not also add a step.
    if (longPressFiredRef.current) {
      longPressFiredRef.current = false;
      return;
    }
    onTap(product);
    if (!reducedMotion) {
      popAnim.setValue(1);
      Animated.sequence([
        Animated.timing(popAnim, {
          toValue: 1.07,
          duration: 88,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(popAnim, {
          toValue: 1,
          duration: 132,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]).start();
      // Fly-to-bill starts from the photo rect (window coordinates).
      photoRef.current?.measureInWindow((x, y, w, h) => {
        if (w > 0 && h > 0) onFly(product, { x, y, width: w, height: h });
      });
    }
  };

  const handleLongPress = () => {
    longPressFiredRef.current = true;
    onLongPress(product);
  };

  const stepper = active ? (
    <Animated.View
      style={[
        styles.stepper,
        rect ? styles.stepperRect : styles.stepperGrid,
        {
          opacity: stepperAnim,
          transform: [
            {
              translateY: stepperAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [10, 0],
              }),
            },
            {
              scale: stepperAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [0.82, 1],
              }),
            },
          ],
        },
      ]}>
      <LinearGradient
        colors={NB.stepperGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <Pressable
        onPress={() => onMinus(product)}
        hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
        accessibilityRole="button"
        accessibilityLabel={`${decreaseLabel} ${product.name}`}
        style={({ pressed }) => [
          styles.stepBtn,
          rect && styles.stepBtnRect,
          pressed && styles.stepBtnPressed,
        ]}>
        <Text style={[styles.stepBtnText, rect && styles.stepBtnTextRect]}>−</Text>
      </Pressable>
      <Pressable
        onPress={() => onQtyPress(product)}
        accessibilityRole="button"
        accessibilityLabel={`${changeQtyLabel} ${product.name}`}
        style={styles.stepQtyWrap}>
        <Animated.Text
          style={[
            styles.stepQty,
            { transform: [{ scale: qtyPopAnim }] },
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.68}>
          {formatQty(product, qty)}
        </Animated.Text>
      </Pressable>
      <Pressable
        onPress={() => {
          // Mockup: stepper + bubbles to the card tap — same add, pop and fly.
          onPlus(product);
          if (!reducedMotion) {
            photoRef.current?.measureInWindow((x, y, w, h) => {
              if (w > 0 && h > 0) onFly(product, { x, y, width: w, height: h });
            });
          }
        }}
        hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
        accessibilityRole="button"
        accessibilityLabel={`${increaseLabel} ${product.name}`}
        style={({ pressed }) => [
          styles.stepBtn,
          rect && styles.stepBtnRect,
          pressed && styles.stepBtnPressed,
        ]}>
        <Text style={[styles.stepBtnText, rect && styles.stepBtnTextRect]}>+</Text>
      </Pressable>
    </Animated.View>
  ) : null;

  const kgChip = loose ? (
    <View style={[styles.kgChip, rect && styles.kgChipRect]} pointerEvents="none">
      <Text style={[styles.kgChipText, rect && styles.kgChipTextRect]}>⚖ kg</Text>
    </View>
  ) : null;

  const qtyChip =
    selected && !active ? (
      <Animated.View
        style={[
          styles.qtyChip,
          rect && styles.qtyChipRect,
          {
            opacity: chipAnim,
            transform: [
              {
                scale: chipAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.5, 1],
                }),
              },
            ],
          },
        ]}
        pointerEvents="none">
        <Text style={[styles.qtyChipText, rect && styles.qtyChipTextRect]}>
          {formatQty(product, qty)}
        </Text>
      </Animated.View>
    ) : null;

  const photo = (
    <View
      ref={photoRef}
      style={[
        rect ? styles.photoRect : styles.photoGrid,
        { backgroundColor: showPhoto ? (pal.dark ? '#1E293B' : '#F8FAFC') : tint.bg },
      ]}>
      {showPhoto ? (
        <Image
          source={localAsset ?? { uri: photoUri }}
          style={styles.photoImg}
          resizeMode="contain"
          onError={() => setFailedUri(photoUri ?? null)}
        />
      ) : (
        <Animated.Text
          style={[
            rect ? styles.initialRect : styles.initialGrid,
            {
              color: tint.fg,
              transform: [
                {
                  translateY: letterAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, -15],
                  }),
                },
                {
                  scale: letterAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, rect ? 0.85 : 0.68],
                  }),
                },
              ],
            },
          ]}>
          {initial}
        </Animated.Text>
      )}
      <View style={[styles.photoInnerBorder, { borderRadius: rect ? 4 : 14 }]} pointerEvents="none" />
      {kgChip}
      {qtyChip}
      {!rect && stepper}
    </View>
  );

  const tinfo = (
    <Animated.View
      style={rect ? styles.tinfoRect : styles.tinfoGrid}>
      <Text
        style={[
          styles.name,
          rect && styles.nameRect,
          { color: pal.tileName },
          isUrdu && (rect ? styles.nameUrduRect : styles.nameUrdu),
        ]}
        numberOfLines={2}>
        {displayName}
      </Text>
      {rect && active ? (
        stepper
      ) : (
        <View
          style={[
            styles.pricePill,
            rect && styles.pricePillRect,
            { backgroundColor: pal.pricePillBg, borderColor: pal.pricePillBorder },
          ]}>
          <Text
            style={[styles.priceText, rect && styles.priceTextRect, { color: pal.pricePillText }]}
            numberOfLines={1}>
            {currencySymbol} {product.price.toLocaleString('en-PK')}
            <Text style={[styles.priceUnit, rect && styles.priceUnitRect, { color: pal.priceUnitText }]}>
              /{unitShort(product.unit, language)}
            </Text>
          </Text>
        </View>
      )}
    </Animated.View>
  );

  return (
    <Animated.View style={{ width, transform: [{ scale: popAnim }] }}>
      <Pressable
        ref={tileRef}
        onPress={handlePress}
        onLongPress={handleLongPress}
        delayLongPress={500}
        accessibilityRole="button"
        accessibilityLabel={`${addLabel} ${product.name}`}
        style={({ pressed }) => [
          rect ? styles.tileRect : styles.tileGrid,
          {
            backgroundColor: pal.chipBg,
            borderColor: pal.tileBorder,
            shadowColor: active ? NB.emerald : '#78643C',
            shadowOpacity: active ? 0.3 : 0.16,
            shadowRadius: active ? 15 : 8,
            shadowOffset: { width: 0, height: active ? 14 : 5 },
            elevation: active ? 8 : 3,
          },
          pressed && styles.tilePressed,
        ]}>
        <LinearGradient
          colors={selected ? pal.tileSelectedGradient : pal.tileGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius: rect ? 6 : 20 }]}
        />
        {photo}
        {tinfo}
        {selected && (
          <View
            pointerEvents="none"
            style={[
              styles.selectedRing,
              { borderRadius: rect ? 6 : 20 },
            ]}
          />
        )}
      </Pressable>
    </Animated.View>
  );
};

/** Dashed Custom / + New Item tile, same geometry as a product tile. */
export const DashedTile: React.FC<{
  rect: boolean;
  width: number;
  palette: NbPalette;
  title: string;
  sub: string;
  onPress: () => void;
  accessibilityLabel: string;
}> = ({ rect, width, palette: pal, title, sub, onPress, accessibilityLabel }) => (
  <View style={{ width }}>
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        rect ? styles.dashedRect : styles.dashedGrid,
        { backgroundColor: pal.customBg, borderColor: pal.customBorder },
        pressed && styles.tilePressed,
      ]}>
      <Text style={styles.dashedPlus}>+</Text>
      <View style={rect ? styles.dashedTextRect : styles.dashedTextGrid}>
        <Text
          style={[styles.dashedName, rect && { textAlign: 'left' }, { color: pal.customName }]}
          numberOfLines={2}>
          {title}
        </Text>
        <Text
          style={[styles.dashedSub, rect && { textAlign: 'left' }, { color: pal.customSub }]}
          numberOfLines={1}>
          {sub}
        </Text>
      </View>
    </Pressable>
  </View>
);

const styles = StyleSheet.create({
  tileGrid: {
    flex: 1,
    borderRadius: 20,
    borderWidth: 1.5,
    paddingTop: 6,
    paddingHorizontal: 5,
    paddingBottom: 8,
    alignItems: 'center',
    gap: 3,
  },
  tileRect: {
    flex: 1,
    flexDirection: 'row',
    borderRadius: 6,
    borderWidth: 1,
    padding: 6,
    alignItems: 'center',
    gap: 8,
    minHeight: 74,
    overflow: 'hidden',
  },
  tilePressed: { transform: [{ scale: 0.95 }] },
  selectedRing: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 2,
    borderColor: NB.emerald,
    zIndex: 3,
  },
  photoGrid: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoRect: {
    width: 58,
    height: 58,
    borderRadius: 4,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  photoImg: {
    width: '100%',
    height: '100%',
  },
  photoInnerBorder: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 1,
    borderColor: 'rgba(15,23,42,0.08)',
    borderRadius: 14,
  },
  initialGrid: { fontSize: 42, fontWeight: '800', lineHeight: 46, letterSpacing: -1 },
  initialRect: { fontSize: 24, fontWeight: '800', lineHeight: 28, letterSpacing: -0.5 },
  tinfoGrid: { alignItems: 'center', gap: 3, width: '100%' },
  tinfoRect: { flex: 1, minWidth: 0, alignItems: 'flex-start', justifyContent: 'center', gap: 4 },
  name: {
    fontSize: 13.5,
    fontWeight: '700',
    lineHeight: 16.5,
    textAlign: 'center',
    alignSelf: 'stretch',
  },
  nameRect: {
    fontSize: 12.5,
    lineHeight: 15.5,
    textAlign: 'left',
  },
  nameUrdu: { lineHeight: 22 },
  nameUrduRect: { lineHeight: 19, textAlign: 'right' },
  pricePill: {
    marginTop: 3,
    borderRadius: 999,
    borderWidth: 1,
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  pricePillRect: { marginTop: 0, borderRadius: 4, paddingVertical: 2, paddingHorizontal: 6, maxWidth: '100%' },
  priceText: { fontSize: 12.5, fontWeight: '800', lineHeight: 16 },
  priceTextRect: { fontSize: 11.5, lineHeight: 14 },
  priceUnit: { fontSize: 11.5, fontWeight: '700' },
  priceUnitRect: { fontSize: 10.5 },
  stepper: {
    backgroundColor: 'rgba(5,150,105,0.94)',
    position: 'absolute',
    left: 3,
    right: 3,
    flexDirection: 'row',
    alignItems: 'stretch',
    borderRadius: 999,
    overflow: 'hidden',
    zIndex: 5,
    shadowColor: '#04503C',
    shadowOpacity: 0.45,
    shadowRadius: 13,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  stepperGrid: { bottom: 4, height: 34 },
  stepperRect: {
    position: 'relative',
    left: 0,
    right: 0,
    height: 26,
    alignSelf: 'stretch',
    borderRadius: 5,
    shadowOpacity: 0.16,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  stepBtn: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnRect: {
    width: 24,
  },
  stepBtnPressed: {
    backgroundColor: 'rgba(255,255,255,0.22)',
    transform: [{ scale: 0.88 }],
  },
  stepBtnText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    lineHeight: 20,
    includeFontPadding: false,
  },
  stepBtnTextRect: {
    fontSize: 15,
    lineHeight: 17,
  },
  stepQtyWrap: {
    flex: 1,
    minWidth: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 1,
  },
  stepQty: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    includeFontPadding: false,
  },
  qtyChip: {
    position: 'absolute',
    top: 5,
    right: 5,
    zIndex: 2,
    backgroundColor: NB.emerald,
    borderRadius: 999,
    paddingVertical: 2.5,
    paddingHorizontal: 7,
    shadowColor: NB.emerald,
    shadowOpacity: 0.45,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  qtyChipRect: { top: 4, right: 4, borderRadius: 3, paddingVertical: 2, paddingHorizontal: 6 },
  qtyChipText: { fontSize: 11.5, fontWeight: '800', color: '#FFFFFF', lineHeight: 14 },
  qtyChipTextRect: { fontSize: 11 },
  kgChip: {
    position: 'absolute',
    left: 5,
    top: 5,
    zIndex: 2,
    backgroundColor: NB.kgChipBg,
    borderRadius: 999,
    paddingVertical: 2.5,
    paddingHorizontal: 7,
  },
  kgChipRect: { left: 4, top: 4, borderRadius: 3, paddingVertical: 2, paddingHorizontal: 6 },
  kgChipText: { fontSize: 10.5, fontWeight: '800', color: '#FFFFFF', lineHeight: 13 },
  kgChipTextRect: { fontSize: 10 },
  dashedGrid: {
    flex: 1,
    borderRadius: 20,
    borderWidth: 2,
    borderStyle: 'dashed',
    paddingTop: 6,
    paddingHorizontal: 5,
    paddingBottom: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    shadowColor: '#78643C',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  },
  dashedRect: {
    flex: 1,
    flexDirection: 'row',
    borderRadius: 6,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    paddingVertical: 10,
    paddingHorizontal: 10,
    minHeight: 74,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#78643C',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  dashedPlus: { fontSize: 32, fontWeight: '800', color: NB.emerald, lineHeight: 36 },
  dashedTextGrid: { alignItems: 'center', gap: 3, width: '100%' },
  dashedTextRect: { flex: 1, minWidth: 0, alignItems: 'flex-start', gap: 1 },
  dashedName: { fontSize: 13, fontWeight: '700', lineHeight: 16, textAlign: 'center' },
  dashedSub: { fontSize: 11.5, fontWeight: '700', lineHeight: 15, textAlign: 'center' },
});

export interface NbFlyData {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  dx: number;
  dy: number;
  initial: string;
  tintBg: string;
  tintFg: string;
  imageUri?: string;
}

/**
 * Fly-to-bill clone: photo arcs into the bill pill over 700ms
 * (mockup keyframes: lift to 45% with scale .62 rotate -6°, dive to
 * 92% scale .3, land scale .16). Transform/opacity only.
 */
export const FlyClone: React.FC<{
  fly: NbFlyData;
  onDone: (id: number) => void;
}> = ({ fly, onDone }) => {
  const anim = useRef(new Animated.Value(0)).current;
  const [flyImgFailed, setFlyImgFailed] = useState(false);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: 1,
      duration: 700,
      easing: Easing.bezier(0.3, 0.6, 0.3, 1),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) doneRef.current(fly.id);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const arcX = fly.dx * 0.45;
  const arcY = Math.min(fly.dy * 0.55, -70);

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: fly.x,
        top: fly.y,
        width: fly.width,
        height: fly.height,
        borderRadius: 16,
        overflow: 'hidden',
        backgroundColor: fly.tintBg,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#0F172A',
        shadowOpacity: 0.35,
        shadowRadius: 15,
        shadowOffset: { width: 0, height: 14 },
        elevation: 10,
        opacity: anim.interpolate({
          inputRange: [0, 0.85, 1],
          outputRange: [1, 1, 0.9],
        }),
        transform: [
          {
            translateX: anim.interpolate({
              inputRange: [0, 0.45, 0.85, 1],
              outputRange: [0, arcX, fly.dx * 0.92, fly.dx],
            }),
          },
          {
            translateY: anim.interpolate({
              inputRange: [0, 0.45, 0.85, 1],
              outputRange: [0, arcY, fly.dy * 0.92, fly.dy],
            }),
          },
          {
            scale: anim.interpolate({
              inputRange: [0, 0.45, 0.85, 1],
              outputRange: [1, 0.62, 0.3, 0.16],
            }),
          },
          {
            rotate: anim.interpolate({
              inputRange: [0, 0.45, 0.85, 1],
              outputRange: ['0deg', '-6deg', '2deg', '4deg'],
            }),
          },
        ],
      }}>
      {fly.imageUri && !flyImgFailed ? (
        <Image
          source={{ uri: fly.imageUri }}
          style={styles.photoImg}
          resizeMode="contain"
          onError={() => setFlyImgFailed(true)}
        />
      ) : (
        <Text style={{ fontSize: 44, fontWeight: '800', color: fly.tintFg, lineHeight: 48 }}>
          {fly.initial}
        </Text>
      )}
    </Animated.View>
  );
};
