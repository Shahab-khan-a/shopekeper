import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleProp, ViewStyle } from 'react-native';
import Svg, { Circle, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';

/**
 * Parchi — the Shop Keeper mascot (Parchi V2 · Awning Hat, approved 2026-12-02).
 * A LIVE vector character (react-native-svg), not a picture: his arm waves,
 * his eyes blink, he hops when celebrating. Mood = eyes + mouth + arm poses.
 * Container motion (bob / hop / nod-dip) uses RN Animated; limb/eye motion
 * is tick-driven so it stays cheap and calm.
 */
export type ParchiMood =
  | 'idle' | 'greeting' | 'happy' | 'celebrate' | 'nod' | 'proud'
  | 'concerned' | 'sorry' | 'thinking' | 'sleepy' | 'present' | 'thumbsup';

const INK = '#17241E';
const EM = '#059669';
const GOLD = '#F5B841';
const GOLDD = '#B46E0A';
const EDGE = '#CED6D0';
const WHITE = '#FFFFFF';

type EyeKind = 'open' | 'happy' | 'closed' | 'sleepy';
type MouthKind = 'smile' | 'open' | 'o' | 'flat' | 'sad';
interface Pose { eyes: EyeKind; mouth: MouthKind; armL: [number, number]; armR: [number, number]; coin?: boolean; zzz?: boolean; waveArm?: 'L' | 'R' }

/** Canvas 340x390. Shoulders: L(48,238) R(292,238). Hands are absolute endpoints. */
const POSES: Record<ParchiMood, Pose> = {
  idle:      { eyes: 'open',   mouth: 'smile', armL: [6, 252],   armR: [334, 252] },
  greeting:  { eyes: 'open',   mouth: 'smile', armL: [16, 180],  armR: [334, 252], waveArm: 'L' },
  happy:     { eyes: 'happy',  mouth: 'smile', armL: [10, 212],  armR: [330, 212] },
  celebrate: { eyes: 'happy',  mouth: 'open',  armL: [2, 176],   armR: [338, 176], coin: true },
  nod:       { eyes: 'closed', mouth: 'smile', armL: [18, 270],  armR: [322, 270] },
  proud:     { eyes: 'happy',  mouth: 'smile', armL: [12, 172],  armR: [334, 252] },
  concerned: { eyes: 'open',   mouth: 'flat',  armL: [6, 252],   armR: [338, 230] },
  sorry:     { eyes: 'open',   mouth: 'sad',   armL: [12, 276],  armR: [328, 276] },
  thinking:  { eyes: 'open',   mouth: 'flat',  armL: [6, 252],   armR: [248, 196] },
  sleepy:    { eyes: 'sleepy', mouth: 'o',     armL: [16, 184],  armR: [328, 272], zzz: true, waveArm: 'L' },
  present:   { eyes: 'open',   mouth: 'smile', armL: [6, 252],   armR: [336, 238] },
  thumbsup:  { eyes: 'happy',  mouth: 'smile', armL: [6, 252],   armR: [316, 170] },
};

const SHOULDER_L: [number, number] = [48, 238];
const SHOULDER_R: [number, number] = [292, 238];
const EYE_Y = 184;
const EYE_XL = 126;
const EYE_XR = 214;

function teethPoints(): string {
  const pts: string[] = [];
  const x0 = 44, step = 31.5, yTop = 364, yTip = 378;
  for (let i = 0; i < 8; i++) {
    const x = x0 + i * step;
    pts.push(`${x},${yTop} ${x + step},${yTop} ${x + step / 2},${yTip}`);
  }
  return pts.join(' ');
}

function Eyes({ kind, blink }: { kind: EyeKind; blink: boolean }) {
  const render = (ex: number) => {
    if (kind === 'happy') {
      return <Path key={ex} d={`M ${ex - 16} ${EYE_Y + 3} A 16 15 0 0 1 ${ex + 16} ${EYE_Y + 3}`} stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />;
    }
    if (kind === 'closed') {
      return <Path key={ex} d={`M ${ex - 16} ${EYE_Y - 3} A 16 15 0 0 0 ${ex + 16} ${EYE_Y - 3}`} stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />;
    }
    if (kind === 'sleepy' || blink) {
      return <Line key={ex} x1={ex - 15} y1={EYE_Y} x2={ex + 15} y2={EYE_Y} stroke={INK} strokeWidth={5} strokeLinecap="round" />;
    }
    return (
      <React.Fragment key={ex}>
        <Circle cx={ex} cy={EYE_Y} r={15} fill={INK} />
        <Circle cx={ex - 5} cy={EYE_Y - 6} r={4.5} fill={WHITE} />
      </React.Fragment>
    );
  };
  return <>{render(EYE_XL)}{render(EYE_XR)}</>;
}

function Mouth({ kind }: { kind: MouthKind }) {
  switch (kind) {
    case 'smile': return <Path d="M 146 206 A 26 20 0 0 0 194 206" stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />;
    case 'open': return <Path d="M 149 208 A 21 21 0 0 0 191 208 Z" fill={INK} />;
    case 'o': return <Circle cx={170} cy={218} r={8} stroke={INK} strokeWidth={4} fill="none" />;
    case 'flat': return <Line x1={154} y1={216} x2={186} y2={216} stroke={INK} strokeWidth={5} strokeLinecap="round" />;
    case 'sad': return <Path d="M 148 226 A 22 18 0 0 1 192 226" stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />;
  }
}

function Arm({ shoulder, hand }: { shoulder: [number, number]; hand: [number, number] }) {
  return (
    <>
      <Line x1={shoulder[0]} y1={shoulder[1]} x2={hand[0]} y2={hand[1]} stroke={INK} strokeWidth={6} strokeLinecap="round" />
      <Circle cx={hand[0]} cy={hand[1]} r={11} fill={WHITE} stroke={INK} strokeWidth={3} />
    </>
  );
}

interface ParchiProps {
  mood?: ParchiMood;
  /** Width in px; height follows the 340:390 canvas aspect. */
  size?: number;
  /** Living motion: wave, blink, bob/hop. Off = still pose (Calm Mode). */
  animated?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Parchi({ mood = 'idle', size = 96, animated = false, style }: ParchiProps) {
  const pose = POSES[mood];
  const [tick, setTick] = useState(0);
  const motion = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!animated) return;
    const id = setInterval(() => setTick((t) => t + 1), 240);
    return () => clearInterval(id);
  }, [animated]);

  useEffect(() => {
    if (!animated) return;
    let loop: Animated.CompositeAnimation;
    if (mood === 'celebrate') {
      loop = Animated.loop(Animated.sequence([
        Animated.timing(motion, { toValue: 1, duration: 340, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(motion, { toValue: 0, duration: 340, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]));
    } else if (mood === 'nod') {
      loop = Animated.loop(Animated.sequence([
        Animated.timing(motion, { toValue: 1, duration: 850, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(motion, { toValue: 0, duration: 850, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]));
    } else {
      loop = Animated.loop(Animated.sequence([
        Animated.timing(motion, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(motion, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]));
    }
    loop.start();
    return () => loop.stop();
  }, [animated, mood, motion]);

  const amp = mood === 'celebrate' ? -size * 0.07 : mood === 'nod' ? size * 0.035 : -size * 0.03;
  const translateY = motion.interpolate({ inputRange: [0, 1], outputRange: [0, amp] });

  // Wave: oscillate the raised hand sideways; blink: periodic 1-tick eye close.
  const waveDx = animated && pose.waveArm ? Math.round(Math.sin(tick * 1.9) * 11) : 0;
  const blink = animated && pose.eyes === 'open' && tick % 16 === 0;
  const armL: [number, number] = pose.waveArm === 'L' ? [pose.armL[0] + waveDx, pose.armL[1]] : pose.armL;
  const armR: [number, number] = pose.waveArm === 'R' ? [pose.armR[0] + waveDx, pose.armR[1]] : pose.armR;
  const zzzPhase = tick % 3;

  return (
    <Animated.View style={[{ width: size, height: size * (390 / 340), transform: [{ translateY }] }, style]}>
      <Svg width={size} height={size * (390 / 340)} viewBox="0 0 340 390">
        {/* arms behind the body */}
        <Arm shoulder={SHOULDER_L} hand={armL} />
        <Arm shoulder={SHOULDER_R} hand={armR} />
        {/* body */}
        <Rect x={44} y={88} width={252} height={280} rx={20} fill={WHITE} stroke={EDGE} strokeWidth={2} />
        <Polygon points={teethPoints()} fill={WHITE} />
        {/* awning brim — scalloped tabs, no cap bar */}
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Rect key={i} x={26 + i * 48} y={50} width={48} height={44} rx={9} fill={i % 2 === 0 ? EM : WHITE} stroke={EDGE} strokeWidth={1} />
        ))}
        <Eyes kind={pose.eyes} blink={blink} />
        <Mouth kind={pose.mouth} />
        <SvgText x={170} y={296} fontSize={38} fontWeight="800" fill={EM} textAnchor="middle">Rs.</SvgText>
        {pose.coin && (
          <>
            <Circle cx={170} cy={24} r={21} fill={GOLD} stroke={GOLDD} strokeWidth={3} />
            <SvgText x={170} y={30} fontSize={17} fontWeight="800" fill="#3A2703" textAnchor="middle">Rs</SvgText>
          </>
        )}
        {pose.zzz && [0, 1, 2].map((i) => (
          <SvgText key={i} x={300 + i * 13} y={64 - i * 22} fontSize={16 + i * 6} fontWeight="800"
            fill={EM} opacity={zzzPhase === i ? 1 : 0.35}>Z</SvgText>
        ))}
      </Svg>
    </Animated.View>
  );
}
