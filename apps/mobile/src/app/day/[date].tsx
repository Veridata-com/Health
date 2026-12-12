/**
 * One day's check-ins, to fill in a missed day or fix one. Days in the future
 * cannot be logged.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { HabitCard } from '@/components/tracking';
import { Button, Label, Reveal, Screen } from '@/components/ui';
import { t } from '@/i18n';
import { factorOf, isCountry } from '@/model/run';
import { useQuiz } from '@/quiz/store';
import { colors } from '@/theme';
import { startValue } from '@/tracking/habits';
import { dateText } from '@/tracking/format';
import { useTracking } from '@/tracking/TrackingProvider';
import { useUnits } from '@/units/UnitsProvider';

export default function DayCheckIns() {
  const { date } = useLocalSearchParams<{ date: string }>();
  const { answers } = useQuiz();
  const { units } = useUnits();
  const { today, checkIns, habits, log, clear } = useTracking();
  const valid = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today;
  const back = <Button label={t('common.back')} onPress={() => router.back()} />;
  if (!valid || !isCountry(answers.country)) {
    return (
      <Screen footer={back}>
        <Label variant="body">{t('day.invalid')}</Label>
      </Screen>
    );
  }
  const country = answers.country;
  const that = new Map(checkIns.filter((c) => c.day === date).map((c) => [c.habit, c.value]));
  const before = (id: (typeof habits)[number]['id']) => [...checkIns].reverse().find((c) => c.habit === id && c.day <= date)?.value;
  return (
    <Screen chapter="mind" footer={back}>
      <Reveal index={0}>
        <Label variant="caption" color={colors.textSecondary}>
          {date === today ? t('day.today') : t('day.past')}
        </Label>
        <Label variant="title">{dateText(date)}</Label>
      </Reveal>
      {habits.map((h, i) => (
        <Reveal key={h.id} index={1 + i}>
          <HabitCard
            habit={h}
            logged={that.get(h.id) ?? null}
            suggested={before(h.id) ?? startValue(h.id, answers)}
            factor={factorOf(country, h.factor)}
            answers={answers}
            units={units}
            onLog={(v) => log(h.id, v, date)}
            onClear={() => clear(h.id, date)}
          />
        </Reveal>
      ))}
    </Screen>
  );
}
