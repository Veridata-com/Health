/**
 * Shown after the quiz when PHQ-2 is 3 or more. It shows no
 * estimate and no score: only free support lines for the user's country,
 * the emergency number and a way on to the estimate (through the username
 * step for whoever has no name yet).
 */
import { router } from 'expo-router';
import { Linking, View } from 'react-native';
import { Button, Card, IconTile, Label, Screen } from '@/components/ui';
import { CHECKED_ON, emergencyFor, helplinesFor } from '@/data/helplines';
import { language, t } from '@/i18n';
import { nextAfter } from '@/profile/flow';
import { useUsername } from '@/profile/useUsername';
import { useQuiz } from '@/quiz/store';
import { chapterColors, colors, jobs, space } from '@/theme';

export default function Support() {
  const { answers } = useQuiz();
  const { name } = useUsername();
  const lang = language();
  const lines = helplinesFor(typeof answers.country === 'string' ? answers.country : undefined);
  const emergency = emergencyFor(typeof answers.country === 'string' ? answers.country : undefined);
  const date = new Date(`${CHECKED_ON}T12:00:00Z`).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <Screen footer={<Button label={t('support.continue')} job="primary" onPress={() => router.replace(nextAfter('support', { needsSupport: true, hasName: name !== null }))} />}>
      <View style={{ gap: space(2) }}>
        <IconTile name="you" color={chapterColors.mind} size={56} />
        <Label variant="title">{t('support.title')}</Label>
        <Label variant="body">{t('support.body1')}</Label>
        {lines.map((l) => (
          <Card key={l.number} style={{ gap: space(1) }}>
            <Label variant="headline">{l.name}</Label>
            <Label variant="body" color={colors.textSecondary}>{l.hours[lang]}</Label>
            <Button label={t('support.call', { number: l.number })} variant="outline" job="drops" onPress={() => Linking.openURL(`tel:${l.dial}`)} />
          </Card>
        ))}
        <Label variant="body">{t('support.doctor')}</Label>
        <Card tint={jobs.risk.fill} style={{ gap: space(1) }}>
          <Label variant="headline">{t('support.emergency', { number: emergency })}</Label>
          <Button label={t('support.call', { number: emergency })} variant="outline" job="risk" onPress={() => Linking.openURL(`tel:${emergency}`)} />
        </Card>
        <Label variant="caption" color={colors.textSecondary}>{t('support.body2')}</Label>
        {lines.length > 0 && <Label variant="caption" color={colors.textSecondary}>{t('support.checked', { date })}</Label>}
      </View>
    </Screen>
  );
}
