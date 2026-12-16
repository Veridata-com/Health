/**
 * Drops: the balance, how they are earned and what they buy (a streak
 * freeze, and for free users the weekly Peek).
 */
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BackBar } from '@/components/BackBar';
import { GameIcon } from '@/components/GameIcon';
import type { GameIconName } from '@/components/GameIcon';
import { Button, Card, Label, Screen } from '@/components/ui';
import { num, t } from '@/i18n';
import { useDrops } from '@/plus/useDrops';
import { usePlus } from '@/plus/usePlus';
import { DROPS, FREEZE_COST, PEEK_COST } from '@/retention/drops';
import { PLUS_MAX_FREEZES } from '@/retention/engine';
import { useRetention } from '@/retention/useRetention';
import { colors, jobs, space } from '@/theme';

const EARN: { key: 'fullDay' | 'chest' | 'streakWeek' | 'promotion'; icon: GameIconName }[] = [
  { key: 'fullDay', icon: 'check' },
  { key: 'chest', icon: 'chest' },
  { key: 'streakWeek', icon: 'flame' },
  { key: 'promotion', icon: 'star' },
];

export default function DropsPage() {
  const retention = useRetention();
  const state = retention?.state ?? null;
  const drops = useDrops(state);
  const { isPlus } = usePlus();
  const [bought, setBought] = useState(false);
  return (
    <Screen>
      <BackBar fallback="/home" />
      <View style={styles.hero}>
        <GameIcon name="drop" size={64} />
        <Label variant="display" color={jobs.drops.text}>
          {num(drops.balance)}
        </Label>
        <Label variant="headline">{t('plus.drops.title')}</Label>
        <Label variant="body" color={colors.textSecondary} style={styles.center}>
          {t('plus.drops.body')}
        </Label>
      </View>

      <Card>
        <Label variant="headline">{t('plus.drops.earnTitle')}</Label>
        {EARN.map((e) => (
          <View key={e.key} style={styles.row}>
            <GameIcon name={e.icon} size={24} />
            <Label variant="body" style={{ flex: 1 }}>
              {t(`plus.drops.${e.key}`)}
            </Label>
            <Label variant="headline" color={jobs.drops.text}>
              {t('plus.drops.amount', { count: DROPS[e.key] })}
            </Label>
          </View>
        ))}
      </Card>

      <Card>
        <Label variant="headline">{t('plus.drops.spendTitle')}</Label>
        <View style={styles.row}>
          <GameIcon name="freeze" size={28} />
          <View style={{ flex: 1, gap: 2 }}>
            <Label variant="body">{t('plus.drops.freeze')}</Label>
            <Label variant="caption" color={colors.textSecondary}>
              {t('plus.drops.freezeHelp', { count: state?.freezes ?? 0, max: state?.maxFreezes ?? 0 })}
            </Label>
          </View>
        </View>
        {bought ? (
          <Label variant="caption" color={jobs.freeze.text}>
            {t('plus.drops.freezeBought')}
          </Label>
        ) : null}
        <Button
          label={t('plus.drops.freezeBuy', { cost: FREEZE_COST })}
          job="drops"
          disabled={!drops.canFreeze}
          onPress={() => setBought(drops.buyFreeze())}
        />
        {!drops.canFreeze && state ? (
          <Label variant="caption" color={colors.textSecondary}>
            {state.freezes >= state.maxFreezes ? t('plus.drops.freezeFull') : t('plus.drops.freezeShort', { cost: FREEZE_COST })}
          </Label>
        ) : null}
        {!isPlus ? (
          <Label variant="caption" color={jobs.plus.text}>
            {t('plus.drops.plusFreezes', { max: PLUS_MAX_FREEZES })}
          </Label>
        ) : null}

        <View style={styles.rule} />
        <View style={styles.row}>
          <GameIcon name="hourglass" size={28} />
          <View style={{ flex: 1, gap: 2 }}>
            <Label variant="body">{t('plus.drops.peek')}</Label>
            <Label variant="caption" color={colors.textSecondary}>
              {isPlus ? t('plus.drops.peekPlus') : t('plus.drops.peekHelp', { cost: PEEK_COST })}
            </Label>
            {!isPlus && drops.offer === 'used' ? (
              <Label variant="caption" color={colors.textSecondary}>
                {t('plus.peek.used')}
              </Label>
            ) : null}
          </View>
        </View>
      </Card>

      {!isPlus ? <Button label={t('plus.tab.cta')} variant="outline" job="plus" onPress={() => router.navigate('/plus' as Href)} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: space(0.5) },
  center: { textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(1.5) },
  rule: { height: 2, backgroundColor: colors.hairline },
});
