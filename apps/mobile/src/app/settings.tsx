/**
 * Settings: username, language, country, retake, export, delete, consent and legal.
 */
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import { forgetRecoveryCode } from '@/backup';
import { Icon } from '@/components/icons';
import type { IconName } from '@/components/icons';
import { ChoiceList } from '@/components/inputs';
import { BackBar } from '@/components/BackBar';
import { CareSettings } from '@/components/care/CareSettings';
import { Button, Card, IconTile, Label, Screen, TextLink } from '@/components/ui';
import { TRACKING } from '@/features';
import { reloadAvatar } from '@/avatar/useAvatar';
import { reloadUsername, useUsername } from '@/profile/useUsername';
import { applyReminders, refreshReminders } from '@/reminders';
import { DEFAULT_REMINDERS } from '@/reminders/settings';
import { useTracking } from '@/tracking/TrackingProvider';
import { countryLabel, countryOptions } from '@/data/countries';
import { intlLocale, isLanguage, t } from '@/i18n';
import { openPrivacy, openTerms } from '@/legal';
import type { StringKey } from '@/i18n';
import { useLanguage } from '@/i18n/LanguageProvider';
import { useUnits } from '@/units/UnitsProvider';
import { useQuiz } from '@/quiz/store';
import { store } from '@/storage/db';
import type { ConsentRecord } from '@/storage/types';
import { brand, chapterColors, colors, jobs, space } from '@/theme';

function LinkRow({ icon, color, label, help, onPress }: { icon: IconName; color: string; label: string; help: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.linkRow, pressed && { opacity: 0.7 }]}>
      <IconTile name={icon} color={color} />
      <View style={{ flex: 1 }}>
        <Label variant="body">{label}</Label>
        <Label variant="caption" color={colors.textSecondary}>
          {help}
        </Label>
      </View>
      <Icon name="chevron" color={colors.textTertiary} size={18} stroke={2.6} />
    </Pressable>
  );
}

export default function Settings() {
  const { language, choose } = useLanguage();
  const { units, chooseUnits } = useUnits();
  const { answers, setAnswer, reset, forget } = useQuiz();
  const tracking = useTracking();
  const { name } = useUsername();
  const [consents, setConsents] = useState<ConsentRecord[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [showCountries, setShowCountries] = useState(false);
  const accent = brand.night;

  useEffect(() => {
    store.consentHistory().then(setConsents);
  }, []);

  const exportData = async () => {
    const data = { app: 'Nunio', language, ...(await store.exportAll()) };
    await Share.share({ title: t('settings.exportTitle'), message: JSON.stringify(data, null, 2) });
  };

  const deleteAll = async () => {
    await applyReminders({ ...DEFAULT_REMINDERS });
    await forgetRecoveryCode();
    await store.deleteEverything();
    forget();
    tracking.forget();
    await reloadUsername();
    await reloadAvatar();
    router.replace('/onboarding');
  };

  const country = typeof answers.country === 'string' ? answers.country : null;

  return (
    <Screen>
      <BackBar fallback="/results" />
      <Label variant="title">{t('settings.title')}</Label>

      <Card>
        <LinkRow icon="medal" color={chapterColors.you} label={t('settings.username')} help={name ?? t('settings.usernameNone')} onPress={() => router.push('/username?edit=1' as Href)} />
      </Card>

      {TRACKING ? (
        <Card>
          <LinkRow icon="bell" color={chapterColors.mind} label={t('settings.reminders')} help={t('settings.remindersHelp')} onPress={() => router.push('/reminders' as Href)} />
          <View style={styles.rule} />
          <LinkRow icon="shield" color={chapterColors.food} label={t('settings.backup')} help={t('settings.backupHelp')} onPress={() => router.push('/backup' as Href)} />
        </Card>
      ) : null}

      {TRACKING ? <CareSettings /> : null}

      <Card>
        <Label variant="headline">{t('settings.language')}</Label>
        <ChoiceList
          color={accent}
          selected={language}
          onSelect={(v) => {
            if (isLanguage(v)) choose(v);
            // Reminder texts are scheduled in a language, so they follow the change.
            refreshReminders();
          }}
          options={[
            { value: 'en', label: 'English' },
            { value: 'nl', label: 'Nederlands' },
            { value: 'es', label: 'Español' },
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
        <Label variant="body">{country ? countryLabel(country) : t('settings.noCountry')}</Label>
        <TextLink label={showCountries ? t('settings.hideCountries') : t('settings.changeCountry')} onPress={() => setShowCountries((v) => !v)} />
        {showCountries ? (
          <ChoiceList
            color={accent}
            selected={country ?? undefined}
            onSelect={(v) => {
              setAnswer('country', v);
              setShowCountries(false);
            }}
            options={countryOptions()}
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
            {t(c.kind === 'age18' ? 'settings.consentAge' : 'settings.consentHealth', { version: c.version, at: new Date(c.at).toLocaleString(intlLocale(language)) })}
          </Label>
        ))}
        <Label variant="body">{t('settings.deleteHelp')}</Label>
        {confirming ? (
          <View style={{ gap: space(1) }}>
            <Label variant="body" color={colors.risk}>
              {t('settings.deleteConfirm')}
            </Label>
            <Button label={t('settings.deleteYes')} destructive onPress={deleteAll} />
            <TextLink center label={t('settings.deleteNo')} onPress={() => setConfirming(false)} />
          </View>
        ) : (
          <Button label={t('settings.delete')} variant="outline" destructive onPress={() => setConfirming(true)} />
        )}
      </Card>

      <Card>
        <Label variant="headline">{t('settings.legal')}</Label>
        <TextLink label={t('onboarding.consent.privacyLink')} onPress={openPrivacy} />
        <TextLink label={t('onboarding.consent.termsLink')} onPress={openTerms} />
        <TextLink label={t('results.methodology')} onPress={() => router.push('/methodology' as Href)} />
        <TextLink label={t('legal.disclaimerTitle')} onPress={() => router.push('/methodology?section=disclaimer' as Href)} />
        <TextLink label={t('legal.licensesTitle')} onPress={() => router.push('/methodology?section=licenses' as Href)} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), minHeight: 52 },
  rule: { height: 2, borderRadius: 1, backgroundColor: colors.surface2 },
});
