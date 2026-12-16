/**
 * Shown when a screen needs quiz answers that are not there (a fresh install
 * opened on a deep link, or a reload mid-quiz): one line and a way back in.
 */
import { router } from 'expo-router';
import { t } from '@/i18n';
import { Button, Label, Screen } from './ui';

export function MissingAnswers({ tabs = false }: { tabs?: boolean }) {
  return (
    <Screen tabs={tabs} footer={<Button label={t('results.toQuiz')} onPress={() => router.replace('/quiz')} />}>
      <Label variant="body">{t('results.missing')}</Label>
    </Screen>
  );
}
