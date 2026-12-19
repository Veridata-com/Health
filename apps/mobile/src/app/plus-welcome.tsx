/**
 * The first minute of Plus. Every hidden number clears, one after another,
 * the whole plan's worth counts up, and the welcome gift lands: Drops fly
 * to the counter and two streak freezes are added. Then week 1 of the plan
 * opens. The gift is given once, the first time this screen is seen.
 */
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GameIcon } from '@/components/GameIcon';
import { useRewardFlight } from '@/components/RewardFlight';
import type { Measurable } from '@/components/RewardFlight';
import { TopBar } from '@/components/TopBar';
import { Button, Card, GlowCard, Label, MAX_CONTENT, Reveal } from '@/components/ui';
import { num, t } from '@/i18n';
import { usePlanWorth } from '@/plus/usePlan';
import { useRetention } from '@/retention/useRetention';
import { welcomeGift, WELCOME_GIFT } from '@/retention/drops';
import { store } from '@/storage/db';
import { colors, jobs, space } from '@/theme';
import { habitName } from '@/tracking/format';
import type { HabitId } from '@/tracking/habits';
import { useTracking } from '@/tracking/TrackingProvider';
import { habitHeadline, useWorths, Years } from '@/years';
import type { Worth } from '@/years';

const GRADIENT = [jobs.plus.fill, jobs.plus.fill] as const;

export default function PlusWelcome() {
  const { today, addSpend } = useTracking();
  const retention = useRetention();
  const { worths } = useWorths();
  const worth = usePlanWorth();
  const { fly } = useRewardFlight();
  const giftRef = useRef<ComponentRef<typeof View>>(null);
  const [gifted, setGifted] = useState(false);
  const top = (Object.entries(worths) as [HabitId, Worth][]).sort((a, b) => b[1].p50 - a[1].p50).slice(0, 4);

  // The gift is given once: Drops fly in and the freezes are added.
  useEffect(() => {
    let live = true;
    store.getSetting('plusWelcomed').then((done) => {
      if (!live || done) return;
      store.setSetting('plusWelcomed', today);
      setTimeout(() => {
        for (const s of welcomeGift(today)) addSpend(s);
        setGifted(true);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        const ref = giftRef.current as Measurable;
        ref?.measureInWindow?.((x, y, w, h) => fly({ x: x + w / 2, y: y + h / 2 }, WELCOME_GIFT.drops));
      }, 1600);
    });
    return () => {
      live = false;
    };
    // Runs once when the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <SafeAreaView style={styles.column}>
        <ScrollView contentContainerStyle={styles.body}>
          <TopBar state={retention?.state ?? null} />
          <Reveal index={0}>
            <View style={styles.hero}>
              <GameIcon name="crown" size={64} />
              <Label variant="title" color={jobs.plus.text} style={{ textAlign: 'center' }}>
                {t('plus.welcome.title')}
              </Label>
            </View>
          </Reveal>

          <Reveal index={1}>
            <Card style={{ gap: space(1) }}>
              <Label variant="headline">{t('plus.welcome.numbers')}</Label>
              {top.map(([id, w], i) => (
                <Reveal key={id} index={i + 2}>
                  <View style={styles.row}>
                    <Label variant="body" style={{ flex: 1 }}>
                      {habitName(id)}
                    </Label>
                    <Years value={w} source="plus" headline={habitHeadline(id)} pressable={false} />
                  </View>
                </Reveal>
              ))}
            </Card>
          </Reveal>

          <Reveal index={6}>
            <GlowCard gradient={GRADIENT}>
              <Label variant="micro" color={jobs.plus.text}>
                {t('plus.plan.worthEyebrow').toLocaleUpperCase()}
              </Label>
              {worth.ready && worth.total ? (
                <Years value={worth.total} source="plus" headline={t('plus.plan.worthHeadline')} size="hero" pressable={false} />
              ) : (
                <Label variant="body" color={colors.textSecondary}>
                  {worth.ready ? t('plus.plan.worthNone') : t('plus.plan.working')}
                </Label>
              )}
            </GlowCard>
          </Reveal>

          <Reveal index={7}>
            <View ref={giftRef} style={styles.gift}>
              <Label variant="headline">{t('plus.welcome.gift')}</Label>
              <View style={styles.row}>
                <GameIcon name="drop" size={36} />
                <Label variant="body" style={{ flex: 1 }}>
                  {t('plus.welcome.drops', { count: num(WELCOME_GIFT.drops) })}
                </Label>
                {gifted ? <GameIcon name="check" size={24} /> : null}
              </View>
              <View style={styles.row}>
                <GameIcon name="freeze" size={36} />
                <Label variant="body" style={{ flex: 1 }}>
                  {t('plus.welcome.freezes', { count: num(WELCOME_GIFT.freezes) })}
                </Label>
                {gifted ? <GameIcon name="check" size={24} /> : null}
              </View>
            </View>
          </Reveal>
        </ScrollView>
        <View style={styles.footer}>
          <Button label={t('plus.welcome.start')} job="plus" onPress={() => router.replace('/plan' as Href)} />
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  column: { flex: 1, width: '100%', maxWidth: MAX_CONTENT, alignSelf: 'center' },
  body: { padding: space(3), gap: space(3) },
  hero: { alignItems: 'center', gap: space(1.5), paddingTop: space(2) },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), paddingVertical: space(0.5) },
  gift: { gap: space(1), padding: space(2.5), borderRadius: 24, borderWidth: 2, borderColor: jobs.drops.fill, backgroundColor: jobs.drops.tint },
  footer: { paddingHorizontal: space(3), paddingBottom: space(2), paddingTop: space(1) },
});
