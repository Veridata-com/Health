/**
 * Proof for rank tasks: the task rows on a rank screen, the questions the
 * daily check-in asks about them, and the proof library with its photos.
 */
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useMemo, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { Image, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GameIcon } from '@/components/GameIcon';
import { Icon } from '@/components/icons';
import { markerName, MARKER_COLOR, taskText } from '@/components/ranks';
import { useFlyFrom } from '@/components/RewardFlight';
import type { Measurable } from '@/components/RewardFlight';
import { Label, MAX_CONTENT, Meter } from '@/components/ui';
import { num, t } from '@/i18n';
import { pickProofPhoto } from '@/proof/photo';
import type { PhotoSource } from '@/proof/photo';
import { tasksFor } from '@/ranks/engine';
import { useQuiz } from '@/quiz/store';
import type { MarkerId } from '@/ranks/engine';
import { taskHave, taskProof, TASK_DROPS } from '@/ranks/tasks';
import { useRankList } from '@/ranks/useRanks';
import { colors, jobs, radius, space, withAlpha } from '@/theme';
import { useTracking } from '@/tracking/TrackingProvider';

/** A task that is open on one of your current ranks. */
export interface OpenTask {
  id: string;
  marker: MarkerId;
}

/** The open tasks of your current ranks, check-in tasks and photo tasks alike. */
export function useOpenTasks(): OpenTask[] {
  const ranks = useRankList();
  const { ticks } = useTracking();
  const { answers } = useQuiz();
  return useMemo(() => {
    if (!ranks) return [];
    const done = new Set(ticks.map((x) => x.id));
    return ranks.flatMap((r) => tasksFor(r.marker, r.rank, answers).filter((id) => !done.has(id)).map((id) => ({ id, marker: r.marker })));
  }, [ranks, ticks, answers]);
}

/** The Drops a task pays, as a small pill. */
export function DropsPill({ amount }: { amount: number }) {
  return (
    <View style={styles.dropsPill}>
      <GameIcon name="drop" size={16} />
      <Label variant="caption" color={colors.text} style={{ fontWeight: '800', textDecorationLine: 'underline' }}>
        {`+${num(amount)}`}
      </Label>
    </View>
  );
}

/**
 * One task on a rank screen. Check-in tasks show their days so far; photo
 * tasks take a photo or pick one. A finished task shows its photo, and its
 * Drops fly to the counter.
 */
export function TaskRow({ id, color }: { id: string; color: string }) {
  const { ticks, tick, taskDays } = useTracking();
  const flyFrom = useFlyFrom();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [busy, setBusy] = useState(false);
  const proof = taskProof(id);
  const done = ticks.find((x) => x.id === id);

  const add = async (source: PhotoSource) => {
    if (busy) return;
    setBusy(true);
    try {
      const photo = await pickProofPhoto(id, source);
      if (!photo) return;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      tick(id, photo);
      setTimeout(() => flyFrom(ref.current as Measurable, `task|${id}`, TASK_DROPS), 250);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View ref={ref} style={[styles.task, done && { borderColor: withAlpha(color, 0.5), backgroundColor: withAlpha(color, 0.06) }]}>
      <View style={styles.taskTop}>
        <View style={[styles.mark, done ? { backgroundColor: color, borderColor: color } : null]}>{done ? <Icon name="check" color={colors.onFill} size={16} stroke={3.2} /> : null}</View>
        <Label variant="body" style={{ flex: 1 }}>
          {taskText(id)}
        </Label>
        <DropsPill amount={TASK_DROPS} />
      </View>
      {done ? (
        <View style={styles.doneRow}>
          {done.photo ? <Image source={{ uri: done.photo }} style={styles.thumb} accessibilityIgnoresInvertColors /> : null}
          <Label variant="caption" color={colors.textSecondary} style={{ flex: 1 }}>
            {done.photo ? t('proof.photoAdded') : t('ranks.taskDone')}
          </Label>
        </View>
      ) : proof.kind === 'checkin' ? (
        <View style={{ gap: space(0.75) }}>
          <Meter value={taskHave(id, taskDays) / proof.days} color={color} height={8} />
          <Label variant="caption" color={colors.textSecondary}>
            {proof.days === 1 ? t('proof.inCheckInOnce') : t('proof.inCheckIn', { have: num(taskHave(id, taskDays)), need: num(proof.days) })}
          </Label>
        </View>
      ) : (
        <View style={{ gap: space(1) }}>
          <Label variant="caption" color={colors.textSecondary}>
            {t('proof.photoNeeded')}
          </Label>
          <View style={styles.photoButtons}>
            <PhotoButton label={t('proof.takePhoto')} color={color} onPress={() => add('camera')} filled />
            <PhotoButton label={t('proof.choosePhoto')} color={color} onPress={() => add('library')} />
          </View>
        </View>
      )}
    </View>
  );
}

function PhotoButton({ label, color, onPress, filled = false }: { label: string; color: string; onPress: () => void; filled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[styles.photoButton, { borderColor: color, backgroundColor: filled ? color : colors.base }]}>
      <Label variant="caption" color={filled ? colors.onFill : color} style={{ fontWeight: '800' }}>
        {label}
      </Label>
    </Pressable>
  );
}

/**
 * The check-in's question about one task: did you do it today. Answering
 * changes nothing until the check-in is saved.
 */
export function TaskQuestion({ task, yes, onChange, day }: { task: OpenTask; yes: boolean | null; onChange: (yes: boolean) => void; day: string }) {
  const { taskDays } = useTracking();
  const color = MARKER_COLOR[task.marker];
  const proof = taskProof(task.id);
  const need = proof.kind === 'checkin' ? proof.days : 1;
  const before = (taskDays[task.id] ?? []).filter((d) => d !== day).length;
  return (
    <View style={styles.question}>
      <Label variant="caption" color={color} style={{ fontWeight: '800' }}>
        {markerName(task.marker).toUpperCase()}
      </Label>
      <Label variant="headline">{taskText(task.id)}</Label>
      {need > 1 ? (
        <Label variant="caption" color={colors.textSecondary}>
          {t('proof.daysSoFar', { have: num(Math.min(need, before)), need: num(need) })}
        </Label>
      ) : null}
      <View style={styles.answers}>
        {[true, false].map((v) => {
          const chosen = yes === v;
          const c = v ? color : colors.textSecondary;
          return (
            <Pressable
              key={String(v)}
              accessibilityRole="radio"
              accessibilityState={{ checked: chosen }}
              accessibilityLabel={v ? t('proof.yesToday') : t('proof.notToday')}
              onPress={() => {
                Haptics.selectionAsync();
                onChange(v);
              }}
              style={[styles.answer, { borderColor: chosen ? c : colors.hairline, backgroundColor: chosen ? withAlpha(c, 0.1) : colors.base }]}
            >
              <Label variant="body" color={chosen ? c : colors.text} style={{ fontWeight: '800' }}>
                {v ? t('proof.yesToday') : t('proof.notToday')}
              </Label>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Progress on the tasks a check-in asked about, for its last screen. */
export function TaskProgressList({ tasks, photoTasks }: { tasks: OpenTask[]; photoTasks: OpenTask[] }) {
  const { taskDays, ticks } = useTracking();
  if (tasks.length === 0 && photoTasks.length === 0) return null;
  const done = new Set(ticks.map((x) => x.id));
  return (
    <View style={styles.progressList}>
      <Label variant="headline">{t('proof.progressTitle')}</Label>
      {tasks.map((task) => {
        const proof = taskProof(task.id);
        const need = proof.kind === 'checkin' ? proof.days : 1;
        const finished = done.has(task.id);
        const have = finished ? need : taskHave(task.id, taskDays);
        const color = MARKER_COLOR[task.marker];
        return (
          <View key={task.id} style={{ gap: space(0.5) }}>
            <View style={styles.taskTop}>
              <Label variant="body" style={{ flex: 1 }}>
                {taskText(task.id)}
              </Label>
              {finished ? <DropsPill amount={TASK_DROPS} /> : <Label variant="caption" color={colors.textSecondary}>{`${num(have)}/${num(need)}`}</Label>}
            </View>
            <Meter value={have / need} color={color} height={8} />
          </View>
        );
      })}
      {photoTasks.map((task) => (
        <Pressable
          key={task.id}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/rank/[id]', params: { id: task.marker } } as unknown as Href)}
          style={styles.taskTop}
        >
          <Label variant="body" style={{ flex: 1 }}>
            {taskText(task.id)}
          </Label>
          <Label variant="caption" color={MARKER_COLOR[task.marker]} style={{ fontWeight: '800' }}>
            {t('proof.addPhoto')}
          </Label>
        </Pressable>
      ))}
    </View>
  );
}

/** Columns in the library grid. */
export const GRID_COLUMNS = 3;

/** The side of one grid tile on this screen. */
export function useTileSize(padding: number): number {
  const { width } = useWindowDimensions();
  const inner = Math.min(width, MAX_CONTENT) - padding * 2 - space(1) * (GRID_COLUMNS - 1);
  return Math.floor(inner / GRID_COLUMNS);
}

const styles = StyleSheet.create({
  dropsPill: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingLeft: space(0.5), paddingRight: space(1), height: 28, borderRadius: radius.pill, backgroundColor: jobs.drops.tint },
  task: { gap: space(1.25), padding: space(1.5), borderRadius: radius.inner, borderWidth: 2, borderColor: colors.hairline },
  taskTop: { flexDirection: 'row', alignItems: 'center', gap: space(1.25) },
  mark: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: colors.hairline, alignItems: 'center', justifyContent: 'center' },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: space(1.25) },
  thumb: { width: 56, height: 56, borderRadius: 10, backgroundColor: colors.surface2 },
  photoButtons: { flexDirection: 'row', gap: space(1) },
  photoButton: { flex: 1, minHeight: 44, borderRadius: radius.control, borderWidth: 2, borderBottomWidth: 4, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space(1) },
  question: { gap: space(1), padding: space(2), borderRadius: radius.card, borderWidth: 2, borderColor: colors.hairline },
  answers: { flexDirection: 'row', gap: space(1), paddingTop: space(0.5) },
  answer: { flex: 1, minHeight: 52, borderRadius: radius.control, borderWidth: 2, borderBottomWidth: 4, alignItems: 'center', justifyContent: 'center' },
  progressList: { gap: space(1.5), borderWidth: 2, borderColor: colors.hairline, borderRadius: radius.card, padding: space(2) },
});
