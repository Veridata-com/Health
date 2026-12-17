/**
 * Shown after the quiz when PHQ-2 is 3 or more. It shows no estimate and no
 * score. It says that help is available and that talking helps, without any
 * phone numbers, then offers a way on to the estimate (through the username
 * step for whoever has no name yet).
 */
import { router } from 'expo-router';
import { View } from 'react-native';
import { Button, Card, IconTile, Label, Screen } from '@/components/ui';
import { t } from '@/i18n';
import { nextAfter } from '@/profile/flow';
import { useUsername } from '@/profile/useUsername';
import { chapterColors, colors, jobs, space } from '@/theme';

export default function Support() {
  const { name } = useUsername();

  return (
    <Screen footer={<Button label={t('support.continue')} job="primary" onPress={() => router.replace(nextAfter('support', { needsSupport: true, hasName: name !== null }))} />}>
      <View style={{ gap: space(2) }}>
        <IconTile name="you" color={chapterColors.mind} size={56} />
        <Label variant="title">{t('support.title')}</Label>
        <Label variant="body">{t('support.body1')}</Label>
        <Card tint={jobs.drops.fill} style={{ gap: space(1) }}>
          <Label variant="headline">{t('support.available')}</Label>
          <Label variant="body">{t('support.trusted')}</Label>
          <Label variant="body">{t('support.doctor')}</Label>
        </Card>
        <Label variant="caption" color={colors.textSecondary}>{t('support.body2')}</Label>
      </View>
    </Screen>
  );
}
