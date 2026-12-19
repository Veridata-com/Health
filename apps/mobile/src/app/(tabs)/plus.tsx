/**
 * The Plus tab. Free users see what Plus would show them, from their own
 * numbers (hidden): years added so far and what their top habits are
 * worth, then Free against Plus. Plus members see their plan, freezes, the
 * monthly streak repair and where to manage the subscription.
 */
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { GameIcon } from '@/components/GameIcon';
import { Icon } from '@/components/icons';
import { TopBar } from '@/components/TopBar';
import { Button, Card, GlowCard, Label, Reveal, Screen, TextLink } from '@/components/ui';
import { t } from '@/i18n';
import { CompareTable } from '@/plus/components';
import { openPaywall } from '@/plus/paywall';
import { manageUrl } from '@/plus/purchases';
import { useDrops } from '@/plus/useDrops';
import { usePlus } from '@/plus/usePlus';
import type { RetentionState } from '@/retention/engine';
import { useRetention } from '@/retention/useRetention';
import { colors, jobs, space } from '@/theme';
import { habitName } from '@/tracking/format';
import type { HabitId } from '@/tracking/habits';
import { habitHeadline, useWorths, Years } from '@/years';
import type { Worth } from '@/years';

const GRADIENT = [jobs.plus.fill, jobs.plus.fill] as const;
/** Habit previews shown to free users. */
const PREVIEWS = 4;

const STORE_SUBSCRIPTIONS = Platform.OS === 'android' ? 'https://play.google.com/store/account/subscriptions' : 'https://apps.apple.com/account/subscriptions';

export default function PlusTab() {
  const { isPlus } = usePlus();
  const retention = useRetention();
  const state = retention?.state ?? null;
  return (
    <Screen tabs>
      <Reveal index={0}>
        <View style={{ gap: space(1.5) }}>
          <TopBar state={state} />
          <View style={styles.titleRow}>
            <GameIcon name="crown" size={32} />
            <Label variant="title" color={jobs.plus.text}>
              {isPlus ? t('plus.tab.memberTitle') : t('plus.title')}
            </Label>
          </View>
        </View>
      </Reveal>
      {isPlus ? <Member state={state} /> : <Free />}
    </Screen>
  );
}

function Free() {
  const { worths, earned, ready } = useWorths();
  const top = (Object.entries(worths) as [HabitId, Worth][]).sort((a, b) => b[1].p50 - a[1].p50).slice(0, PREVIEWS);
  const see = () => openPaywall({ source: 'plusTab', headline: t('plus.defaultHeadline') });
  return (
    <>
      <Reveal index={1}>
        <Card onPress={() => router.push('/plan' as Href)} accessibilityLabel={t('plus.tab.plan')}>
          <View style={styles.titleRow}>
            <GameIcon name="star" size={28} />
            <View style={{ flex: 1, gap: 2 }}>
              <Label variant="headline">{t('plus.tab.plan')}</Label>
              <Label variant="caption" color={colors.textSecondary}>
                {t('plus.tab.planFree')}
              </Label>
            </View>
            <Icon name="chevron" color={colors.textTertiary} size={18} />
          </View>
        </Card>
      </Reveal>
      <Reveal index={1}>
        <GlowCard gradient={GRADIENT}>
          <Label variant="headline">{t('plus.tab.heroTitle')}</Label>
          <Years value={earned ?? { p10: 0, p50: 0, p90: 0 }} source="plus" headline={t('years.headline.earned')} size="hero" />
          <Label variant="caption" color={colors.textSecondary}>
            {t('plus.tab.heroBody')}
          </Label>
        </GlowCard>
      </Reveal>
      {ready && top.length > 0 ? (
        <Reveal index={2}>
          <Card>
            <Label variant="headline">{t('plus.tab.previewsTitle')}</Label>
            <Label variant="caption" color={colors.textSecondary}>
              {t('plus.tab.previewsBody')}
            </Label>
            {top.map(([id, w]) => (
              <View key={id} style={styles.preview}>
                <Label variant="body" style={{ flex: 1 }}>
                  {habitName(id)}
                </Label>
                <Years value={w} source="plus" headline={habitHeadline(id)} />
              </View>
            ))}
          </Card>
        </Reveal>
      ) : null}
      <Reveal index={3}>
        <View style={{ gap: space(1.5) }}>
          <Label variant="headline">{t('plus.paywall.compare')}</Label>
          <CompareTable />
        </View>
      </Reveal>
      <Reveal index={4}>
        <Button label={t('plus.tab.cta')} gradient={GRADIENT} onPress={see} />
      </Reveal>
    </>
  );
}

function Member({ state }: { state: RetentionState | null }) {
  const drops = useDrops(state);
  const [repaired, setRepaired] = useState(false);
  const manage = async () => WebBrowser.openBrowserAsync((await manageUrl()) ?? STORE_SUBSCRIPTIONS);
  return (
    <>
      <Reveal index={2}>
        <Card onPress={() => router.push('/plan' as Href)} accessibilityLabel={t('plus.tab.plan')}>
          <View style={styles.titleRow}>
            <GameIcon name="star" size={28} />
            <View style={{ flex: 1, gap: 2 }}>
              <Label variant="headline">{t('plus.tab.plan')}</Label>
              <Label variant="caption" color={colors.textSecondary}>
                {t('plus.tab.planHelp')}
              </Label>
            </View>
            <Icon name="chevron" color={colors.textTertiary} size={18} />
          </View>
        </Card>
      </Reveal>
      {state ? (
        <Reveal index={3}>
          <Card>
            <View style={styles.titleRow}>
              <GameIcon name="freeze" size={28} />
              <Label variant="headline" style={{ flex: 1 }}>
                {t('plus.tab.freezes')}
              </Label>
              <Label variant="caption" color={colors.textSecondary}>
                {state.freezes === 0 ? t('plus.tab.freezesNone', { max: state.maxFreezes }) : t('plus.tab.freezesRoom', { count: state.freezes, room: state.maxFreezes - state.freezes })}
              </Label>
            </View>
            <View style={styles.rule} />
            <View style={styles.titleRow}>
              <GameIcon name="flame" size={28} />
              <View style={{ flex: 1, gap: 2 }}>
                <Label variant="headline">{t('plus.tab.repair')}</Label>
                <Label variant="caption" color={colors.textSecondary}>
                  {repaired
                    ? t('plus.tab.repairDone')
                    : drops.canRepair && state.broken
                      ? t('plus.tab.repairBroken', { count: state.broken.streak })
                      : drops.repairLeft
                        ? t('plus.tab.repairReady')
                        : t('plus.tab.repairUsed')}
                </Label>
              </View>
            </View>
            {drops.canRepair && !repaired ? <Button label={t('plus.tab.repairNow')} job="streak" onPress={() => setRepaired(drops.repair())} /> : null}
          </Card>
        </Reveal>
      ) : null}
      <Reveal index={4}>
        <View style={{ gap: space(0.5) }}>
          <TextLink label={t('plus.tab.manage')} onPress={manage} />
          <Label variant="caption" color={colors.textSecondary}>
            {t('plus.tab.manageHelp')}
          </Label>
        </View>
      </Reveal>
    </>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space(1.5) },
  preview: { flexDirection: 'row', alignItems: 'center', gap: space(1), paddingVertical: space(0.5) },
  rule: { height: 2, backgroundColor: colors.hairline },
});
