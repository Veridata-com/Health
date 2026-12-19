/**
 * The path on the home tab: round nodes that wind down the screen under a
 * banner per day, as in a language game. Done nodes are teal with a check,
 * the current one bounces under a speech bubble, later ones are grey with a
 * padlock. Days already finished fold into one line, so the next thing to
 * do stays near the top.
 */
import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { GameIcon } from '@/components/GameIcon';
import { Icon } from '@/components/icons';
import type { IconName } from '@/components/icons';
import { LockBadge } from '@/components/journey';
import { ProgressRing } from '@/components/ProgressRing';
import { Label, shade } from '@/components/ui';
import { t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { POINTS_GOAL, UNIT_DAYS } from '@/journey/engine';
import type { Path as PathModel, PathNode, PathSection, TaskKind } from '@/journey/engine';
import { chapterColors, colors, jobs, radius, space } from '@/theme';
import type { ChapterId } from '@/theme';
import { habit } from '@/tracking/habits';

const NODE = 72;
const LIP = 6;
/** Sideways steps of the winding path, in points, repeating. */
const OFFSETS = [0, 40, 64, 40, 0, -40, -64, -40];
/** The first week's days each get their own color. */
const DAY_CHAPTER: ChapterId[] = ['you', 'sleep', 'mind', 'fitness', 'movement', 'substances', 'money'];
/** Nodes of the next unit shown as a preview. */
const PREVIEW_NODES = 4;

const TASK_ICON: Record<TaskKind, IconName> = {
  logOne: 'plus',
  checkIn: 'target',
  topChange: 'improve',
  topCause: 'causes',
  whatIf: 'compass',
  points: 'bolt',
  chest: 'chest',
  share: 'arrow',
  recap: 'medal',
};

export function sectionChapter(s: PathSection): ChapterId {
  if (s.kind === 'day') return DAY_CHAPTER[s.index - 1] ?? 'you';
  return s.theme ? habit(s.theme).chapter : 'you';
}

export function taskText(node: PathNode, section: PathSection): string {
  if (section.kind === 'unit') return t('path.task.unitDay', { day: node.day });
  if (node.task === 'points') return t('path.task.points', { points: POINTS_GOAL });
  return t(`path.task.${node.task}` as StringKey);
}

function sectionTitle(s: PathSection): { eyebrow: string; title: string } {
  if (s.kind === 'day') return { eyebrow: t('path.lock.day', { day: s.index }), title: t(`path.dayTitle.${s.index}` as StringKey) };
  return { eyebrow: t('path.unitDays', { from: s.firstDay, to: s.firstDay + UNIT_DAYS - 1 }), title: s.theme ? t(`path.theme.${s.theme}` as StringKey) : t('path.unitPlain') };
}

export function Path({
  path,
  onPress,
  renderWorth,
}: {
  path: PathModel;
  onPress: (node: PathNode, section: PathSection) => void;
  /** Room under a task's label, for what the task is worth. */
  renderWorth?: (task: PathNode) => ReactNode;
}) {
  const currentSection = path.sections.findIndex((s) => s.nodes.some((n) => n.state === 'current'));
  return (
    <View style={styles.path}>
      {path.sections.map((s, i) => {
        const allDone = s.nodes.every((n) => n.state === 'done');
        const folded = allDone && currentSection >= 0 && i < currentSection;
        const preview = s.locked && s.kind === 'unit';
        const nodes = preview ? s.nodes.slice(0, PREVIEW_NODES) : s.nodes;
        return (
          <View key={s.key} style={styles.section}>
            <Banner section={s} done={allDone} preview={preview} />
            {folded ? null : (
              <View style={styles.nodes}>
                {nodes.map((n, j) => (
                  <NodeRow key={n.key} node={n} section={s} offset={OFFSETS[j % OFFSETS.length] as number} onPress={() => onPress(n, s)} worth={n.type === 'task' && renderWorth ? renderWorth(n) : null} />
                ))}
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

/** The banner over a day or unit, in its color; grey with a padlock while locked. */
function Banner({ section, done, preview }: { section: PathSection; done: boolean; preview: boolean }) {
  const color = chapterColors[sectionChapter(section)];
  const { eyebrow, title } = sectionTitle(section);
  const locked = section.locked;
  const text = locked ? jobs.locked.text : colors.base;
  return (
    <View
      accessibilityRole="header"
      style={[styles.banner, { backgroundColor: locked ? jobs.locked.fill : color, borderBottomColor: locked ? jobs.locked.lip : shade(color) }]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Label variant="micro" color={text} style={styles.bannerEyebrow}>
          {(preview ? `${eyebrow} · ${t('path.next')}` : eyebrow).toLocaleUpperCase()}
        </Label>
        <Label variant="headline" color={locked ? colors.textSecondary : colors.base}>
          {title}
        </Label>
        {section.kind === 'unit' && !locked ? (
          <Label variant="caption" color={colors.base}>
            {t('path.unitHelp')}
          </Label>
        ) : null}
      </View>
      {locked ? <LockBadge day={section.firstDay} /> : done ? <Icon name="check" color={colors.base} size={26} stroke={3} /> : null}
    </View>
  );
}

function NodeRow({ node, section, offset, onPress, worth }: { node: PathNode; section: PathSection; offset: number; onPress: () => void; worth: ReactNode }) {
  const current = node.state === 'current';
  const labelLeft = offset > 0;
  const label = node.type === 'task' ? taskText(node, section) : node.type === 'chest' ? t('path.chest') : t('path.checkpoint');
  const tone = node.state === 'locked' ? colors.textTertiary : node.state === 'done' ? colors.textSecondary : colors.text;
  return (
    <View style={[styles.row, current && { marginTop: space(5) }]}>
      <View style={[styles.label, labelLeft ? { left: 0, alignItems: 'flex-end' } : { right: 0, alignItems: 'flex-start' }]}>
        <Label variant="caption" color={tone} style={{ textAlign: labelLeft ? 'right' : 'left', fontWeight: current ? '800' : '700' }}>
          {label}
        </Label>
        {worth}
      </View>
      <View style={{ transform: [{ translateX: offset }] }}>
        {node.type === 'chest' ? (
          <ChestNode node={node} label={label} onPress={onPress} />
        ) : (
          <RoundNode node={node} chapter={sectionChapter(section)} label={label} onPress={onPress} />
        )}
      </View>
    </View>
  );
}

/** A round node with a lip that it sinks onto when pressed. */
function RoundNode({ node, chapter, label, onPress }: { node: PathNode; chapter: ChapterId; label: string; onPress: () => void }) {
  const reduce = useReducedMotion();
  const sink = useSharedValue(0);
  const bounce = useSharedValue(0);
  const current = node.state === 'current';
  useEffect(() => {
    if (!current || reduce) {
      bounce.value = 0;
      return;
    }
    bounce.value = withRepeat(withSequence(withTiming(-6, { duration: 520 }), withTiming(0, { duration: 520 })), -1);
  }, [current, reduce, bounce]);
  const faceStyle = useAnimatedStyle(() => ({ transform: [{ translateY: sink.value }] }));
  const bounceStyle = useAnimatedStyle(() => ({ transform: [{ translateY: bounce.value }] }));

  const checkpoint = node.type === 'checkpoint';
  const color = chapterColors[chapter];
  const fill = node.state === 'done' ? (checkpoint ? jobs.points.fill : jobs.primary.fill) : node.state === 'locked' || checkpoint ? jobs.locked.fill : color;
  const lip = node.state === 'done' ? (checkpoint ? jobs.points.lip : jobs.primary.lip) : node.state === 'locked' || checkpoint ? jobs.locked.lip : shade(color);
  const ring = current && node.progress > 0 && node.progress < 1;

  return (
    <Animated.View style={bounceStyle}>
      {current ? <Bubble text={node.waiting ? t('path.tomorrow') : t('path.start')} color={color} /> : null}
      {ring ? (
        <View style={styles.ring} pointerEvents="none">
          <ProgressRing chapters={[chapter]} progress={[node.progress]} size={NODE + 20} stroke={6} label={label} />
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}. ${t(`path.state.${node.state}` as StringKey)}`}
        onPressIn={() => (sink.value = withSpring(LIP, { damping: 30, stiffness: 900 }))}
        onPressOut={() => (sink.value = withSpring(0, { damping: 18, stiffness: 260 }))}
        onPress={() => {
          Haptics.selectionAsync();
          onPress();
        }}
        style={styles.nodeWrap}
      >
        <View style={[styles.nodeLip, { backgroundColor: lip }]} />
        <Animated.View style={[styles.nodeFace, { backgroundColor: fill }, faceStyle]}>
          {checkpoint ? (
            <GameIcon name="crown" size={40} muted={node.state !== 'done'} />
          ) : node.state === 'done' ? (
            <Icon name="check" color={jobs.primary.on} size={34} stroke={3.2} />
          ) : node.state === 'locked' ? (
            <GameIcon name="lock" size={32} />
          ) : (
            <Icon name={TASK_ICON[node.task as TaskKind]} color={colors.base} size={32} stroke={2.8} />
          )}
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

/** A reward chest between days: grey until the days before it are done. */
function ChestNode({ node, label, onPress }: { node: PathNode; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}. ${t(`path.state.${node.state}` as StringKey)}`}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={styles.chest}
    >
      <GameIcon name="chest" size={60} muted={node.state !== 'done'} />
    </Pressable>
  );
}

/** The speech bubble over the current node. */
function Bubble({ text, color }: { text: string; color: string }) {
  return (
    <View style={styles.bubbleWrap} pointerEvents="none">
      <View style={styles.bubble}>
        <Label variant="caption" color={color} style={styles.bubbleText}>
          {text.toLocaleUpperCase()}
        </Label>
      </View>
      <View style={styles.tail} />
    </View>
  );
}

const styles = StyleSheet.create({
  path: { gap: space(3) },
  section: { gap: space(2) },
  nodes: { gap: space(2), paddingVertical: space(1) },
  banner: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), borderRadius: radius.card, borderBottomWidth: radius.lip, paddingHorizontal: space(2.5), paddingVertical: space(2) },
  bannerEyebrow: { fontWeight: '800', letterSpacing: 1.2, opacity: 0.9 },
  row: { alignItems: 'center', justifyContent: 'center', minHeight: NODE + LIP },
  label: { position: 'absolute', top: 0, bottom: 0, width: '30%', justifyContent: 'center', gap: 4 },
  nodeWrap: { width: NODE, height: NODE + LIP },
  nodeLip: { position: 'absolute', left: 0, top: LIP, width: NODE, height: NODE, borderRadius: radius.pill },
  nodeFace: { position: 'absolute', left: 0, top: 0, width: NODE, height: NODE, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', left: -10, top: -10 },
  chest: { width: NODE, height: NODE, alignItems: 'center', justifyContent: 'center' },
  bubbleWrap: { position: 'absolute', bottom: NODE + LIP + 6, left: -40, right: -40, alignItems: 'center' },
  bubble: { backgroundColor: colors.base, borderWidth: 2, borderColor: colors.hairline, borderRadius: radius.inner, paddingHorizontal: space(1.5), paddingVertical: space(0.75) },
  bubbleText: { fontWeight: '900', letterSpacing: 1 },
  tail: { width: 12, height: 12, backgroundColor: colors.base, borderRightWidth: 2, borderBottomWidth: 2, borderColor: colors.hairline, transform: [{ rotate: '45deg' }], marginTop: -7 },
});
