/**
 * A small developer menu in the bottom right corner of dev builds: skip the
 * quiz with random answers, and move the app's clock forward by days. It is
 * not rendered in release builds.
 */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { setDevEntitlement } from '@/plus/entitlementSource';
import { saveUsername } from '@/profile/useUsername';
import { useQuiz } from '@/quiz/store';
import { giveConsent, hasValidConsent } from '@/storage/consent';
import { store } from '@/storage/db';
import { fontFamily, radius, space } from '@/theme';
import { devOffsetDays, now, onClockChange, setDevOffsetDays } from './clock';
import { randomAnswers } from './randomAnswers';

const INK = '#1f2430';

function Chip({ label, onPress, strong = false }: { label: string; onPress: () => void; strong?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.chip, strong && styles.chipStrong, pressed && { opacity: 0.7 }]}>
      <Text style={[styles.chipText, strong && { color: INK }]}>{label}</Text>
    </Pressable>
  );
}

export function DevMenu() {
  const insets = useSafeAreaInsets();
  const { reload } = useQuiz();
  const [open, setOpen] = useState(false);
  const [offset, setOffset] = useState(devOffsetDays());
  const [step, setStep] = useState(1);
  const [plus, setPlus] = useState(false);
  useEffect(() => onClockChange(() => setOffset(devOffsetDays())), []);
  useEffect(() => {
    store.getSetting('plusDev').then((v) => setPlus(v === '1'));
  }, [open]);

  const skipQuiz = async () => {
    await store.saveAnswers(randomAnswers() as Record<string, number | string>);
    if (!(await hasValidConsent())) await giveConsent(now());
    if (!(await store.getSetting('username'))) await saveUsername('Tester');
    await reload();
    setOpen(false);
    router.replace('/computing');
  };
  const togglePlus = async () => {
    await setDevEntitlement(!plus);
    setPlus(!plus);
  };

  return (
    <View pointerEvents="box-none" style={[styles.root, { bottom: insets.bottom + 76, right: space(1.5) }]}>
      {open ? (
        <View style={styles.panel}>
          <Text style={styles.title}>DEV</Text>
          <Chip label="Skip quiz: random answers" strong onPress={skipQuiz} />
          <Text style={styles.label}>
            Day offset: +{offset} ({now().toDateString()})
          </Text>
          <View style={styles.row}>
            {[1, 3, 7].map((n) => (
              <Chip key={n} label={`${n}`} strong={step === n} onPress={() => setStep(n)} />
            ))}
          </View>
          <View style={styles.row}>
            <Chip label={`- ${step}`} onPress={() => setDevOffsetDays(offset - step)} />
            <Chip label={`+ ${step} day${step > 1 ? 's' : ''}`} strong onPress={() => setDevOffsetDays(offset + step)} />
            <Chip label="Reset" onPress={() => setDevOffsetDays(0)} />
          </View>
          <Chip label={plus ? 'Plus: on' : 'Plus: off'} strong={plus} onPress={togglePlus} />
        </View>
      ) : null}
      <Pressable accessibilityLabel="Developer menu" onPress={() => setOpen((v) => !v)} style={styles.fab}>
        <Text style={styles.fabText}>{open ? '×' : 'DEV'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', alignItems: 'flex-end', gap: space(1), zIndex: 1000 },
  fab: { backgroundColor: INK, borderRadius: radius.inner, paddingHorizontal: space(1.25), paddingVertical: space(0.75), opacity: 0.85 },
  fabText: { color: '#fff', fontFamily: fontFamily(900), fontSize: 12, letterSpacing: 1 },
  panel: { backgroundColor: INK, borderRadius: radius.card, padding: space(1.5), gap: space(1), width: 250 },
  title: { color: '#9aa3b2', fontFamily: fontFamily(900), fontSize: 11, letterSpacing: 2 },
  label: { color: '#fff', fontFamily: fontFamily(700), fontSize: 13 },
  row: { flexDirection: 'row', gap: space(0.75), flexWrap: 'wrap' },
  chip: { borderWidth: 1, borderColor: '#4a5263', borderRadius: radius.inner, paddingHorizontal: space(1), paddingVertical: space(0.75) },
  chipStrong: { backgroundColor: '#ffd166', borderColor: '#ffd166' },
  chipText: { color: '#fff', fontFamily: fontFamily(700), fontSize: 13 },
});
