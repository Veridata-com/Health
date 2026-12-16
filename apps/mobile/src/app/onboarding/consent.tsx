import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GameIcon } from '@/components/GameIcon';
import { OnboardingProgress } from '@/components/OnboardingProgress';
import { Button, Card, Checkbox, Label, Screen, TextLink } from '@/components/ui';
import { TRACKING } from '@/features';
import { t } from '@/i18n';
import { giveConsent } from '@/storage/consent';
import { jobs, space } from '@/theme';

export default function ConsentScreen() {
  const [adult, setAdult] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [saving, setSaving] = useState(false);
  const accent = jobs.primary.fill;
  const ready = adult && agreed && !saving;
  return (
    <Screen
      footer={
        <>
          <Button
            label={t('onboarding.consent.start')}
            job="primary"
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
      <OnboardingProgress step={3} />
      <View style={styles.hero}>
        <GameIcon name="check" size={72} />
      </View>
      <Label variant="title">{t('onboarding.consent.title')}</Label>
      <Card style={adult ? styles.on : undefined}>
        <Checkbox checked={adult} onChange={setAdult} label={t('onboarding.consent.ageLabel')} help={t('onboarding.consent.ageHelp')} accent={accent} />
      </Card>
      <Card style={agreed ? styles.on : undefined}>
        <Checkbox
          checked={agreed}
          onChange={setAgreed}
          label={t('onboarding.consent.consentLabel')}
          help={t('onboarding.consent.consentHelp')}
          accent={accent}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'flex-start', marginTop: space(1) },
  on: { borderColor: jobs.primary.fill, backgroundColor: jobs.primary.tint },
});
