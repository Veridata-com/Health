/**
 * Pause the streak for illness or travel. A paused day keeps the streak and
 * uses no freeze. Up to 14 days a year, starting today; a pause can be ended
 * early, which gives the unused days back.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Card, Label, Reveal, Screen } from '@/components/ui';
import { num, t } from '@/i18n';
import { endPause, PAUSE_DAYS_PER_YEAR, pauseDaysInYear, withPause } from '@/retention/engine';
import { chapterColors, colors, space, withAlpha } from '@/theme';
import { dateText } from '@/tracking/format';
import { useTracking } from '@/tracking/TrackingProvider';

const CHOICES = [1, 2, 3, 5, 7, 10, 14];

export default function PauseStreak() {
  const { today, pauses, setPauses } = useTracking();
  const [days, setDays] = useState(3);
  const year = Number(today.slice(0, 4));
  const left = Math.max(0, PAUSE_DAYS_PER_YEAR - pauseDaysInYear(pauses, year));
  const active = pauses.find((p) => p.from <= today && today <= p.to) ?? pauses.find((p) => p.from > today) ?? null;
  const color = chapterColors.mind;
  const back = () => (router.canGoBack() ? router.back() : router.replace('/home'));
  const chosenDays = Math.max(1, Math.min(days, left));
  const proposed = withPause(pauses, today, chosenDays);

  return (
    <Screen chapter="mind" corner="sleep" footer={<Button label={t('common.back')} variant="outline" color={colors.text} onPress={back} />}>
      <Reveal index={0}>
        <Label variant="title">{t('retention.pause.title')}</Label>
        <Label variant="body" color={colors.textSecondary}>
          {t('retention.pause.intro')}
        </Label>
      </Reveal>

      <Reveal index={1}>
        <Card>
          <Label variant="caption" color={colors.textSecondary}>
            {t('retention.pause.allowance', { left, total: PAUSE_DAYS_PER_YEAR })}
          </Label>
          {active ? (
            <>
              <Label variant="headline">
                {active.from <= today ? t('retention.pause.active', { date: dateText(active.to) }) : t('retention.pause.upcoming', { date: dateText(active.from) })}
              </Label>
              <Button label={t('retention.pause.end')} variant="outline" color={color} onPress={() => setPauses(endPause(pauses, today))} />
            </>
          ) : left === 0 ? (
            <Label variant="body">{t('retention.pause.none')}</Label>
          ) : (
            <>
              <Label variant="headline">{t('retention.pause.days')}</Label>
              <View style={styles.choices} accessibilityRole="radiogroup">
                {CHOICES.filter((n) => n <= left).map((n) => {
                  const chosen = n === chosenDays;
                  return (
                    <Pressable
                      key={n}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: chosen }}
                      accessibilityLabel={num(n)}
                      onPress={() => setDays(n)}
                      style={[styles.choice, { borderColor: chosen ? color : colors.hairline, backgroundColor: chosen ? withAlpha(color, 0.16) : 'transparent' }]}
                    >
                      <Label variant="headline" color={chosen ? colors.text : colors.textSecondary}>
                        {num(n)}
                      </Label>
                    </Pressable>
                  );
                })}
              </View>
              <Button
                label={chosenDays === 1 ? t('retention.pause.startOne') : t('retention.pause.start', { days: chosenDays })}
                gradient={[color, chapterColors.fitness]}
                disabled={!proposed}
                onPress={() => {
                  if (proposed) {
                    setPauses(proposed);
                    back();
                  }
                }}
              />
            </>
          )}
        </Card>
      </Reveal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: space(1) },
  choice: { width: 56, height: 56, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
