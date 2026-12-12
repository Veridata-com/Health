import { router } from 'expo-router';
import { useState } from 'react';
import { Button, Checkbox, Label, Screen, TextLink } from '@/components/ui';
import { TRACKING } from '@/features';
import { t } from '@/i18n';
import { giveConsent } from '@/storage/consent';
import { chapterColors, colors } from '@/theme';

export default function ConsentScreen() {
  const [adult, setAdult] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [saving, setSaving] = useState(false);
  const accent = chapterColors.you;
  const ready = adult && agreed && !saving;
  return (
    <Screen
      chapter="you"
      footer={
        <>
          <Button
            label={t('onboarding.consent.start')}
            gradient={[chapterColors.you, chapterColors.sleep]}
            disabled={!ready}
            onPress={async () => {
              setSaving(true);
              await giveConsent(new Date());
              router.replace('/quiz');
            }}
          />
          {TRACKING && ready ? (
            <TextLink
              label={t('onboarding.consent.restore')}
              onPress={async () => {
                setSaving(true);
                await giveConsent(new Date());
                router.replace({ pathname: '/backup', params: { mode: 'restore' } });
              }}
            />
          ) : null}
        </>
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
