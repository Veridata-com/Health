/**
 * Drops that fly: a reward pops out where it was earned, bursts into a few
 * drops, and they rush to the Drops counter in the top right, which bumps
 * as they land. With no counter on screen they fly to the top-right corner.
 *
 * Which rewards already flew is remembered (settings `rewardsCollected`), so
 * a quest done earlier is not celebrated again on every visit.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { GameIcon } from '@/components/GameIcon';
import { Label } from '@/components/ui';
import { store } from '@/storage/db';
import { jobs } from '@/theme';

type Point = { x: number; y: number };
/** Anything that can say where it is on screen, such as a view's ref. */
export type Measurable = { measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void } | null;
interface Flight {
  id: number;
  from: Point;
  to: Point;
  amount: number;
}

interface FlightApi {
  fly: (from: Point, amount: number) => void;
  /** The counter's place on screen, for the drops to aim at. */
  setTarget: (ref: Measurable) => void;
  /** Counts landings, so the counter can bump. */
  landed: number;
}

const Ctx = createContext<FlightApi | null>(null);
/** How many drops one reward bursts into. */
const PARTICLES = 6;
/** Rewards remembered as collected; older ones drop off. */
const KEEP = 60;

let collected: Set<string> | null = null;
async function loadCollected(): Promise<Set<string>> {
  if (collected) return collected;
  try {
    const raw = await store.getSetting('rewardsCollected');
    collected = new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    collected = new Set();
  }
  return collected;
}

/** Marks a reward as collected; true the first time only. */
export async function collectOnce(key: string): Promise<boolean> {
  const set = await loadCollected();
  if (set.has(key)) return false;
  set.add(key);
  const list = [...set].slice(-KEEP);
  collected = new Set(list);
  store.setSetting('rewardsCollected', JSON.stringify(list));
  return true;
}

function measure(ref: Measurable): Promise<Point | null> {
  return new Promise((resolve) => {
    if (!ref || typeof ref.measureInWindow !== 'function') return resolve(null);
    ref.measureInWindow((x: number, y: number, w: number, h: number) => resolve(w || h ? { x: x + w / 2, y: y + h / 2 } : null));
  });
}

/** Six drops for a small reward, up to eighteen for a big one. */
function particlesFor(amount: number): number {
  return Math.max(PARTICLES, Math.min(18, Math.round(amount / 3)));
}

function Particle({ flight, index, onLand }: { flight: Flight; index: number; onLand: () => void }) {
  const p = useSharedValue(0);
  const pop = useSharedValue(0);
  // Spread the burst around the start, the same each time for one flight.
  const n = particlesFor(flight.amount);
  const angle = (index / n) * Math.PI * 2 + flight.id;
  // Bigger rewards burst wider.
  const reach = n > PARTICLES ? 1.8 : 1;
  const burst = { x: Math.cos(angle) * 34 * reach, y: (Math.sin(angle) * 26 - 10) * reach };
  useEffect(() => {
    pop.value = withSpring(1, { damping: 9, stiffness: 240 });
    p.value = withDelay(320 + index * (n > PARTICLES ? 45 : 60), withTiming(1, { duration: 620, easing: Easing.in(Easing.cubic) }, (done) => done && runOnJS(onLand)()));
  }, [p, pop, index, onLand]);
  const style = useAnimatedStyle(() => {
    const sx = flight.from.x + burst.x * pop.value;
    const sy = flight.from.y + burst.y * pop.value;
    const x = sx + (flight.to.x - sx) * p.value;
    // A slight arc upward on the way.
    const y = sy + (flight.to.y - sy) * p.value - Math.sin(p.value * Math.PI) * 40;
    return { transform: [{ translateX: x - 11 }, { translateY: y - 11 }, { scale: (0.4 + pop.value * 0.8) * (1 - p.value * 0.35) }], opacity: p.value > 0.96 ? 0 : 1 };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.particle, style]}>
      <GameIcon name="drop" size={22} />
    </Animated.View>
  );
}

/** The "+5" that pops where the reward was earned. */
function Amount({ flight }: { flight: Flight }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withSequence(withSpring(1, { damping: 8, stiffness: 220 }), withDelay(500, withTiming(0, { duration: 300 })));
  }, [v]);
  const style = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ translateX: flight.from.x - 24 }, { translateY: flight.from.y - 44 - v.value * 12 }, { scale: 0.6 + v.value * 0.5 }] }));
  return (
    <Animated.View pointerEvents="none" style={[styles.amount, style]}>
      <Label variant="headline" color={jobs.drops.text}>{`+${flight.amount}`}</Label>
    </Animated.View>
  );
}

function FlightView({ flight, onDone, onLand }: { flight: Flight; onDone: (id: number) => void; onLand: () => void }) {
  const count = particlesFor(flight.amount);
  const left = useRef(count);
  const land = useCallback(() => {
    onLand();
    left.current -= 1;
    if (left.current === 0) onDone(flight.id);
  }, [flight.id, onDone, onLand]);
  return (
    <>
      <Amount flight={flight} />
      {Array.from({ length: count }, (_, i) => (
        <Particle key={i} flight={flight} index={i} onLand={land} />
      ))}
    </>
  );
}

export function RewardFlightProvider({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  const { width } = useWindowDimensions();
  const [flights, setFlights] = useState<Flight[]>([]);
  const [landed, setLanded] = useState(0);
  const target = useRef<Measurable>(null);
  const next = useRef(1);

  const fly = useCallback(
    async (from: Point, amount: number) => {
      if (reduce) {
        setLanded((n) => n + 1);
        return;
      }
      const to = (await measure(target.current)) ?? { x: width - 40, y: 48 };
      const id = next.current++;
      setFlights((f) => [...f, { id, from, to, amount }]);
    },
    [reduce, width],
  );
  const setTarget = useCallback((ref: Measurable) => {
    target.current = ref;
  }, []);
  const done = useCallback((id: number) => setFlights((f) => f.filter((x) => x.id !== id)), []);
  const onLand = useCallback(() => setLanded((n) => n + 1), []);
  const api = useMemo(() => ({ fly, setTarget, landed }), [fly, setTarget, landed]);

  return (
    <Ctx.Provider value={api}>
      {children}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {flights.map((f) => (
          <FlightView key={f.id} flight={f} onDone={done} onLand={onLand} />
        ))}
      </View>
    </Ctx.Provider>
  );
}

export function useRewardFlight(): FlightApi {
  return useContext(Ctx) ?? { fly: () => {}, setTarget: () => {}, landed: 0 };
}

/** Flies a reward from a view, once per key. */
export function useFlyFrom() {
  const { fly } = useRewardFlight();
  return useCallback(
    async (ref: Measurable, key: string, amount: number) => {
      if (!(await collectOnce(key))) return;
      const from = await measure(ref);
      if (from) fly(from, amount);
    },
    [fly],
  );
}

const styles = StyleSheet.create({
  particle: { position: 'absolute', left: 0, top: 0 },
  amount: { position: 'absolute', left: 0, top: 0 },
});
