/**
 * Settings: language, country, retake, export, delete, consent and legal.
 */
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Share, View } from 'react-native';
import { ChoiceList } from '@/components/inputs';
import { Button, Card, Label, Screen, TextLink } from '@/components/ui';
import { COUNTRIES } from '@/data/registry';
import { t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { useLanguage } from '@/i18n/LanguageProvider';
import { useUnits } from '@/units/UnitsProvider';
import { useQuiz } from '@/quiz/store';
import { store } from '@/storage/db';
import type { ConsentRecord } from '@/storage/types';
import { chapterColors, colors, space } from '@/theme';

export default function Settings() {
  const { language, choose } = useLanguage();
  const { units, chooseUnits } = useUnits();
  const { answers, setAnswer, reset, forget } = useQuiz();
  const [consents, setConsents] = useState<ConsentRecord[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [showCountries, setShowCountries] = useState(false);
  const accent = chapterColors.you;

  useEffect(() => {
    store.consentHistory().then(setConsents);
  }, []);

  const exportData = async () => {
    const data = { app: 'Vitalic', exportedAt: new Date().toISOString(), answers, consents, language };
    await Share.share({ title: t('settings.exportTitle'), message: JSON.stringify(data, null, 2) });
  };

  const deleteAll = async () => {
    await store.deleteEverything();
    forget();
    router.replace('/onboarding');
  };

  const country = typeof answers.country === 'string' ? answers.country : null;

  return (
    <Screen footer={<Button label={t('common.back')} onPress={() => router.back()} />}>
      <Label variant="title">{t('settings.title')}</Label>

      <Card>
        <Label variant="headline">{t('settings.language')}</Label>
        <ChoiceList
          color={accent}
          selected={language}
          onSelect={(v) => choose(v === 'nl' ? 'nl' : 'en')}
          options={[
            { value: 'en', label: 'English' },
            { value: 'nl', label: 'Nederlands' },
          ]}
        />
      </Card>

      <Card>
        <Label variant="headline">{t('settings.units')}</Label>
        <ChoiceList
          color={accent}
          selected={units}
          onSelect={(v) => chooseUnits(v === 'imperial' ? 'imperial' : 'metric')}
          options={[
            { value: 'metric', label: t('settings.metric') },
            { value: 'imperial', label: t('settings.imperial') },
          ]}
        />
      </Card>

      <Card>
        <Label variant="headline">{t('settings.country')}</Label>
        <Label variant="body">{country ? t(`countries.${country}` as StringKey) : t('settings.noCountry')}</Label>
        <TextLink label={showCountries ? t('settings.hideCountries') : t('settings.changeCountry')} onPress={() => setShowCountries((v) => !v)} />
        {showCountries ? (
          <ChoiceList
            color={accent}
            selected={country ?? undefined}
            onSelect={(v) => {
              setAnswer('country', v);
              setShowCountries(false);
            }}
            options={COUNTRIES.map((c) => ({ value: c, label: t(`countries.${c}` as StringKey) }))}
          />
        ) : null}
      </Card>

      <Card>
        <Label variant="headline">{t('settings.yourData')}</Label>
        <TextLink
          label={t('settings.retake')}
          onPress={() => {
            reset();
            router.replace('/quiz');
          }}
        />
        <TextLink label={t('settings.export')} onPress={exportData} />
        <Label variant="caption" color={colors.textSecondary}>
          {t('settings.exportHelp')}
        </Label>
      </Card>

      <Card>
        <Label variant="headline">{t('settings.consent')}</Label>
        {consents.map((c, i) => (
          <Label key={`${c.kind}-${i}`} variant="caption" color={colors.textSecondary}>
            {t(c.kind === 'age18' ? 'settings.consentAge' : 'settings.consentHealth', { version: c.version, at: new Date(c.at).toLocaleString(language === 'nl' ? 'nl-NL' : 'en-GB') })}
          </Label>
        ))}
        <Label variant="body">{t('settings.deleteHelp')}</Label>
        {confirming ? (
          <View style={{ gap: space(1) }}>
            <Label variant="body" color={colors.risk}>
              {t('settings.deleteConfirm')}
            </Label>
            <Button label={t('settings.deleteYes')} color={colors.risk} onPress={deleteAll} />
            <TextLink label={t('settings.deleteNo')} onPress={() => setConfirming(false)} />
          </View>
        ) : (
          <TextLink label={t('settings.delete')} onPress={() => setConfirming(true)} />
        )}
      </Card>

      <Card>
        <Label variant="headline">{t('settings.legal')}</Label>
        <TextLink label={t('results.methodology')} onPress={() => router.push('/methodology' as Href)} />
        <TextLink label={t('legal.disclaimerTitle')} onPress={() => router.push('/methodology?section=disclaimer' as Href)} />
        <TextLink label={t('legal.licensesTitle')} onPress={() => router.push('/methodology?section=licenses' as Href)} />
      </Card>
    </Screen>
  );
}
