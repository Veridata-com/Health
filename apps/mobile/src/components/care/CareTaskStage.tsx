/**
 * One care task: Nunio in the middle of a small stage and the things you
 * hand him. Drag items onto him, tap items around him, or hold a button
 * until its bar fills. Nothing can be failed: a drag that misses springs
 * back, a tap on a drag item sends it to him too, and a hold you let go of
 * early keeps most of its progress.
 */
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { CARE_ITEMS } from '@/brand/careItems';
import { NUNIO_H, NUNIO_W } from '@/brand/nunio';
import type { CareTask } from '@/care/tasks';
import { Nunio } from '@/components/Nunio';
import { Label } from '@/components/ui';
import { t } from '@/i18n';
import { playSound } from '@/sound';
import { brand, colors, radius, space, withAlpha } from '@/theme';

const ITEM = 64;
const NUNIO = 200;
const HOLD_MS = 1600;

/** Where tap items sit around Nunio, as fractions of the stage. */
const TAP_SPOTS = [
  [0.1, 0.08],
  [0.74, 0.04],
  [0.02, 0.56],
  [0.8, 0.52],
  [0.42, 0.0],
] as const;

type Point = { x: number; y: number };

export function CareTaskStage({
  task,
  width,
  height,
  chroma,
  onStep,
  onDone,
}: {
  task: CareTask;
  width: number;
  height: number;
  chroma: number;
  /** Each item given or each hold finished. */
  onStep: (at: Point) => void;
  onDone: () => void;
}) {
  const steps = task.mechanic === 'hold' ? 1 : task.items.length;
  const [given, setGiven] = useState<Set<number>>(() => new Set());
  const [chomp, setChomp] = useState(0);
  const bounce = useRef(new Animated.Value(0)).current;
  const finished = given.size >= steps;

  const nunioH = (NUNIO * NUNIO_H) / NUNIO_W;
  const nunioTop = task.mechanic === 'drag' ? height * 0.12 : height * 0.22;
  const target: Point & { r: number } = { x: width / 2, y: nunioTop + nunioH / 2, r: NUNIO * 0.55 };

  useEffect(() => {
    if (finished) {
      const timer = setTimeout(onDone, 650);
      return () => clearTimeout(timer);
    }
  }, [finished, onDone]);

  const give = (i: number) => {
    if (given.has(i)) return;
    setGiven((prev) => new Set(prev).add(i));
    setChomp((n) => n + 1);
    playSound('tick', 0.5);
    Haptics.selectionAsync();
    bounce.setValue(0);
    Animated.sequence([
      Animated.timing(bounce, { toValue: 1, duration: 110, useNativeDriver: true, easing: Easing.out(Easing.quad) }),
      Animated.spring(bounce, { toValue: 0, useNativeDriver: true, friction: 4 }),
    ]).start();
    onStep({ x: target.x, y: target.y });
  };

  // Drag items wait in a row along the bottom; tap items sit around Nunio.
  const spots: Point[] = useMemo(() => {
    if (task.mechanic === 'drag') {
      const n = task.items.length;
      const gap = (width - n * ITEM) / (n + 1);
      return task.items.map((_, i) => ({ x: gap + i * (ITEM + gap), y: height - ITEM - space(1) }));
    }
    return task.items.map((_, i) => {
      const [fx, fy] = TAP_SPOTS[i % TAP_SPOTS.length] as readonly [number, number];
      return { x: fx * (width - ITEM), y: fy * (height - ITEM) };
    });
  }, [task, width, height]);

  const pose = finished ? task.endPose : chomp % 2 === 1 && task.mechanic !== 'hold' ? 'proud' : task.pose;
  const scale = bounce.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });

  return (
    <View style={{ width, height }}>
      <Animated.View style={[styles.nunio, { left: width / 2 - NUNIO / 2, top: nunioTop, transform: [{ scale }] }]} pointerEvents="none">
        <Nunio pose={pose} width={NUNIO} chroma={chroma} />
      </Animated.View>
      {task.mechanic === 'drag'
        ? task.items.map((item, i) => (
            <DragItem key={`${task.habit}-${i}`} xml={CARE_ITEMS[item]} start={spots[i] as Point} target={target} gone={given.has(i)} onGive={() => give(i)} />
          ))
        : null}
      {task.mechanic === 'tap'
        ? task.items.map((item, i) => (
            <TapItem key={`${task.habit}-${i}`} xml={CARE_ITEMS[item]} at={spots[i] as Point} delay={i * 120} target={target} gone={given.has(i)} onGive={() => give(i)} />
          ))
        : null}
      {task.mechanic === 'hold' ? <HoldButton width={width} bottom={0} done={finished} onDone={() => give(0)} /> : null}
    </View>
  );
}

function DragItem({ xml, start, target, gone, onGive }: { xml: string; start: Point; target: Point & { r: number }; gone: boolean; onGive: () => void }) {
  const pos = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const size = useRef(new Animated.Value(1)).current;
  const lift = useRef(new Animated.Value(0)).current;
  const giveRef = useRef(onGive);
  giveRef.current = onGive;

  const flyIn = () => {
    const dx = target.x - (start.x + ITEM / 2);
    const dy = target.y - (start.y + ITEM / 2);
    Animated.parallel([
      Animated.timing(pos, { toValue: { x: dx, y: dy }, duration: 220, useNativeDriver: true, easing: Easing.in(Easing.quad) }),
      Animated.timing(size, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start();
    giveRef.current();
  };

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => Animated.spring(lift, { toValue: 1, useNativeDriver: true }).start(),
        onPanResponderMove: Animated.event([null, { dx: pos.x, dy: pos.y }], { useNativeDriver: false }),
        onPanResponderRelease: (_, g) => {
          Animated.spring(lift, { toValue: 0, useNativeDriver: true }).start();
          const x = start.x + ITEM / 2 + g.dx;
          const y = start.y + ITEM / 2 + g.dy;
          const moved = Math.hypot(g.dx, g.dy);
          // A tap counts too: the item hops over by itself.
          if (moved < 8 || Math.hypot(x - target.x, y - target.y) < target.r) flyIn();
          else Animated.spring(pos, { toValue: { x: 0, y: 0 }, useNativeDriver: true, friction: 6 }).start();
        },
      }),
    [start.x, start.y, target.x, target.y, target.r, pos, lift],
  );

  if (gone) return null;
  const s = Animated.multiply(size, lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.15] }));
  return (
    <Animated.View
      {...pan.panHandlers}
      accessible
      accessibilityRole="button"
      accessibilityLabel={t('care.give')}
      onAccessibilityTap={flyIn}
      style={[styles.item, { left: start.x, top: start.y, transform: [{ translateX: pos.x }, { translateY: pos.y }, { scale: s }] }]}
    >
      <View style={styles.itemShadow} />
      <SvgXml xml={xml} width={ITEM} height={ITEM} />
    </Animated.View>
  );
}

function TapItem({ xml, at, delay, target, gone, onGive }: { xml: string; at: Point; delay: number; target: Point; gone: boolean; onGive: () => void }) {
  const appear = useRef(new Animated.Value(0)).current;
  const fly = useRef(new Animated.Value(0)).current;
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    Animated.spring(appear, { toValue: 1, delay, useNativeDriver: true, friction: 5 }).start();
  }, [appear, delay]);
  const press = () => {
    if (leaving) return;
    setLeaving(true);
    Animated.timing(fly, { toValue: 1, duration: 240, useNativeDriver: true, easing: Easing.in(Easing.quad) }).start();
    onGive();
  };
  if (gone && !leaving) return null;
  const dx = target.x - (at.x + ITEM / 2);
  const dy = target.y - (at.y + ITEM / 2);
  return (
    <Animated.View
      style={[
        styles.item,
        {
          left: at.x,
          top: at.y,
          opacity: fly.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
          transform: [
            { translateX: fly.interpolate({ inputRange: [0, 1], outputRange: [0, dx] }) },
            { translateY: fly.interpolate({ inputRange: [0, 1], outputRange: [0, dy] }) },
            { scale: Animated.multiply(appear, fly.interpolate({ inputRange: [0, 1], outputRange: [1, 0.3] })) },
          ],
        },
      ]}
    >
      <Pressable accessibilityRole="button" accessibilityLabel={t('care.give')} onPress={press} hitSlop={10} disabled={leaving}>
        <View style={styles.itemShadow} />
        <SvgXml xml={xml} width={ITEM} height={ITEM} />
      </Pressable>
    </Animated.View>
  );
}

function HoldButton({ width, bottom, done, onDone }: { width: number; bottom: number; done: boolean; onDone: () => void }) {
  const progress = useRef(new Animated.Value(0)).current;
  const value = useRef(0);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    const id = progress.addListener(({ value: v }) => (value.current = v));
    return () => progress.removeListener(id);
  }, [progress]);
  const start = () => {
    if (done) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Animated.timing(progress, { toValue: 1, duration: HOLD_MS * (1 - value.current), useNativeDriver: false, easing: Easing.linear }).start(({ finished }) => {
      if (finished) doneRef.current();
    });
  };
  // Letting go early keeps most of the bar, so a second press finishes quickly.
  const stop = () => {
    if (done || value.current >= 1) return;
    progress.stopAnimation();
    Animated.timing(progress, { toValue: value.current * 0.8, duration: 200, useNativeDriver: false }).start();
  };
  const w = Math.min(width, 280);
  return (
    <View style={[styles.holdWrap, { bottom, left: (width - w) / 2, width: w }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('care.hold')}
        onPressIn={start}
        onPressOut={stop}
        onAccessibilityTap={() => doneRef.current()}
        style={[styles.hold, { borderColor: brand.sandLip }]}
      >
        <Animated.View style={[styles.holdFill, { width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
        <Label variant="headline" color={brand.night} style={{ fontWeight: '900' }}>
          {t('care.hold').toLocaleUpperCase()}
        </Label>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  nunio: { position: 'absolute' },
  item: { position: 'absolute', width: ITEM, height: ITEM },
  itemShadow: { position: 'absolute', left: 8, right: 8, bottom: -4, height: 10, borderRadius: 5, backgroundColor: withAlpha(brand.night, 0.12) },
  holdWrap: { position: 'absolute' },
  hold: {
    height: 64,
    borderRadius: radius.pill,
    borderWidth: 3,
    borderBottomWidth: 6,
    backgroundColor: colors.base,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  holdFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: brand.sand },
});
