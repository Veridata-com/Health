/**
 * Shown after the quiz when PHQ-2 or GAD-2 is 3 or more. It shows no
 * estimate and no score: only free support lines for the user's country,
 * the emergency number and a way on to the estimate (through the username
 * step for whoever has no name yet).
 */
import { router } from 'expo-router';
import { Linking, View } from 'react-native';
import { Button, Card, Label, Screen, TextLink } from '@/components/ui';
import { CHECKED_ON, helplinesFor } from '@/data/helplines';
import { language, t } from '@/i18n';
import { nextAfter } from '@/profile/flow';
import { useUsername } from '@/profile/useUsername';
import { useQuiz } from '@/quiz/store';
import { chapterColors, colors, space } from '@/theme';

export default function Support() {
  const { answers } = useQuiz();
  const { name } = useUsername();
  const lang = language();
  const lines = helplinesFor(typeof answers.country === 'string' ? answers.country : undefined);
  const date = new Date(`${CHECKED_ON}T12:00:00Z`).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <Screen chapter="mind" footer={<Button label={t('support.continue')} gradient={[chapterColors.mind, chapterColors.fitness]} onPress={() => router.replace(nextAfter('support', { needsSupport: true, hasName: name !== null }))} />}>
      <View style={{ gap: space(2) }}>
        <Label variant="display">{t('support.title')}</Label>
        <Label variant="body">{t('support.body1')}</Label>
        {lines.map((l) => (
          <Card key={l.number}>
            <Label variant="headline">{l.name}</Label>
            <Label variant="body" color={colors.textSecondary}>{l.hours[lang]}</Label>
            <TextLink label={t('support.call', { number: l.number })} onPress={() => Linking.openURL(`tel:${l.dial}`)} />
          </Card>
        ))}
        <Label variant="body">{t('support.doctor')}</Label>
        <Label variant="headline">{t('support.emergency')}</Label>
        <TextLink label={t('support.call', { number: '112' })} onPress={() => Linking.openURL('tel:112')} />
        <Label variant="caption" color={colors.textSecondary}>{t('support.body2')}</Label>
        {lines.length > 0 && <Label variant="caption" color={colors.textSecondary}>{t('support.checked', { date })}</Label>}
      </View>
    </Screen>
  );
}
