/**
 * Backup and restore. The backup is one encrypted file the person keeps; the
 * recovery code shown here opens it on a new or reset phone. From onboarding
 * this screen opens at the restore part.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { BackupError, formatCode, isCodeShaped, makeBackup, pickBackupFile, recoveryCode, restoreBackup } from '@/backup';
import { Button, Card, GlowCard, IconTile, Label, Reveal, Screen, TextLink } from '@/components/ui';
import { reloadAvatar } from '@/avatar/useAvatar';
import { reloadUsername } from '@/profile/useUsername';
import { setLanguage, t } from '@/i18n';
import { useLanguage } from '@/i18n/LanguageProvider';
import { useQuiz } from '@/quiz/store';
import { store } from '@/storage/db';
import { chapterColors, colors, jobs, radius, space } from '@/theme';
import { dateText } from '@/tracking/format';
import { dayKey } from '@/tracking/habits';
import { useTracking } from '@/tracking/TrackingProvider';
import { useUnits } from '@/units/UnitsProvider';

type RestoreState = 'idle' | 'picked' | 'working' | 'done';

export default function Backup() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const fromOnboarding = mode === 'restore';
  const { reload: reloadQuiz } = useQuiz();
  const { reload: reloadTracking } = useTracking();
  const { choose } = useLanguage();
  const { chooseUnits } = useUnits();
  const [code, setCode] = useState<string | null>(null);
  const [lastBackup, setLastBackup] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [file, setFile] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [state, setState] = useState<RestoreState>('idle');
  const [error, setError] = useState<string | null>(null);
  const accent = chapterColors.food;

  useEffect(() => {
    if (fromOnboarding) return;
    recoveryCode().then(setCode);
    store.getSetting('lastBackup').then(setLastBackup);
  }, [fromOnboarding]);

  const backUp = async () => {
    setSaving(true);
    try {
      await makeBackup();
      setLastBackup(await store.getSetting('lastBackup'));
    } finally {
      setSaving(false);
    }
  };

  const pick = async () => {
    setError(null);
    const text = await pickBackupFile();
    if (text === null) return;
    setFile(text);
    setState('picked');
  };

  const restore = async () => {
    if (!file) return;
    setState('working');
    setError(null);
    try {
      await restoreBackup(file, typed);
      const [language, units] = await Promise.all([store.getSetting('language'), store.getSetting('units')]);
      if (language === 'en' || language === 'nl') {
        setLanguage(language);
        choose(language);
      }
      if (units === 'metric' || units === 'imperial') chooseUnits(units);
      await Promise.all([reloadQuiz(), reloadTracking(), reloadUsername(), reloadAvatar()]);
      setState('done');
      router.replace('/');
    } catch (e) {
      setState('picked');
      setError(e instanceof BackupError ? t(e.reason === 'wrongCode' ? 'backup.wrongCode' : 'backup.notBackup') : t('backup.notBackup'));
    }
  };

  const footer = fromOnboarding ? (
    <TextLink label={t('backup.startFresh')} onPress={() => router.replace('/quiz')} />
  ) : (
    <Button label={t('common.back')} variant="outline" onPress={() => router.back()} />
  );

  return (
    <Screen footer={footer}>
      <Reveal index={0}>
        <View style={{ gap: space(1) }}>
          <Label variant="title">{t('backup.title')}</Label>
          <Label variant="body" color={colors.textSecondary}>
            {`${t('backup.intro1')} ${t('backup.intro2')} ${t('backup.intro3')}`}
          </Label>
        </View>
      </Reveal>

      {!fromOnboarding ? (
        <Reveal index={1}>
          <GlowCard gradient={[jobs.primary.fill, jobs.primary.fill]}>
            <View style={styles.head}>
              <IconTile name="shield" color={chapterColors.food} />
              <Label variant="headline" style={{ flex: 1 }}>
                {t('backup.codeTitle')}
              </Label>
            </View>
            <Label variant="headline" color={accent} style={styles.code}>
              {code ? formatCode(code) : ''}
            </Label>
            <Label variant="caption" color={colors.textSecondary}>
              {`${t('backup.codeHelp')} ${t('backup.codeWarn')}`}
            </Label>
            <Button label={saving ? t('backup.working') : t('backup.make')} disabled={saving || !code} job="primary" onPress={backUp} />
            <Label variant="caption" color={colors.textSecondary}>
              {lastBackup ? t('backup.last', { date: dateText(dayKey(new Date(lastBackup))) }) : t('backup.never')}
            </Label>
          </GlowCard>
        </Reveal>
      ) : null}

      <Reveal index={2}>
        <Card>
          <Label variant="headline">{t('backup.restoreTitle')}</Label>
          <Label variant="caption" color={colors.textSecondary}>
            {t('backup.restoreHelp')}
          </Label>
          <Button label={state === 'idle' ? t('backup.pick') : t('backup.pickAgain')} variant="outline" job="drops" onPress={pick} />
          {state !== 'idle' ? (
            <>
              <Label variant="caption" color={accent}>
                {t('backup.picked')}
              </Label>
              <TextInput
                accessibilityLabel={t('backup.codeInput')}
                placeholderTextColor={colors.textTertiary}
                placeholder={t('backup.codeInput')}
                autoCapitalize="characters"
                autoCorrect={false}
                value={typed}
                onChangeText={setTyped}
                style={styles.input}
              />
              <Button label={state === 'working' ? t('backup.working') : t('backup.restore')} disabled={!isCodeShaped(typed) || state === 'working'} job="primary" onPress={restore} />
            </>
          ) : null}
          {error ? (
            <Label variant="body" color={colors.risk}>
              {error}
            </Label>
          ) : null}
        </Card>
      </Reveal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space(1.5) },
  code: { letterSpacing: 1.5, textAlign: 'center', paddingVertical: space(1.5), borderRadius: radius.control, backgroundColor: colors.surface1, overflow: 'hidden' },
  input: {
    minHeight: 52,
    borderRadius: radius.control,
    borderWidth: 2,
    borderColor: colors.hairline,
    backgroundColor: colors.base,
    color: colors.text,
    fontSize: 18,
    letterSpacing: 1.5,
    paddingHorizontal: space(2),
  },
});
