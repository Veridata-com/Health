import { router } from 'expo-router';
import { useState } from 'react';
import { Button, Checkbox, Label, Screen } from '@/components/ui';
import { t } from '@/i18n';
import { giveConsent } from '@/storage/consent';
import { chapterColors, colors } from '@/theme';

export default function ConsentScreen() {
  const [adult, setAdult] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [saving, setSaving] = useState(false);
  const accent = chapterColors.you;
  return (
    <Screen
      footer={
        <Button
          label={t('onboarding.consent.start')}
          color={accent}
          disabled={!adult || !agreed || saving}
          onPress={async () => {
            setSaving(true);
            await giveConsent(new Date());
            router.replace('/quiz');
          }}
        />
      }
    >
      <Label variant="caption" color={colors.textTertiary}>
        {t('onboarding.progress', { step: 3, total: 3 })}
      </Label>
      <Label variant="title">{t('onboarding.consent.title')}</Label>
      <Checkbox checked={adult} onChange={setAdult} label={t('onboarding.consent.ageLabel')} help={t('onboarding.consent.ageHelp')} accent={accent} />
      <Checkbox
        checked={agreed}
        onChange={setAgreed}
        label={t('onboarding.consent.consentLabel')}
        help={t('onboarding.consent.consentHelp')}
        accent={accent}
      />
    </Screen>
  );
}
