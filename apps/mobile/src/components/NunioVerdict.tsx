/**
 * Nunio's reaction to the number, right under it: proud when it beats the
 * average, gentle when it does not. Then, once, the reminder ask, asked
 * late and only after the result has been given: "Want me to nudge you?"
 */
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { applyReminders, remindersSupported } from '@/reminders';
import { loadReminders, REMINDER_IDS, saveReminders } from '@/reminders/settings';
import { store } from '@/storage/db';
import { Button, Card, Label } from '@/components/ui';
import { NunioSays } from '@/components/NunioSays';
import { t } from '@/i18n';
import { colors, space } from '@/theme';

type Ask = 'loading' | 'ask' | 'done' | 'denied' | 'hidden';

export function NunioVerdict({ diff }: { diff: number }) {
  const [ask, setAsk] = useState<Ask>('loading');
  useEffect(() => {
    if (!remindersSupported) {
      setAsk('hidden');
      return;
    }
    Promise.all([loadReminders(), store.getSetting('nunioAsked')]).then(([s, asked]) => {
      const anyOn = REMINDER_IDS.some((id) => s[id].on);
      setAsk(anyOn || asked ? 'hidden' : 'ask');
    });
  }, []);

  const yes = async () => {
    await store.setSetting('nunioAsked', '1');
    const s = await loadReminders();
    const next = { ...s, checkIn: { ...s.checkIn, on: true, hour: 20, minute: 0 }, streak: { ...s.streak, on: true } };
    await saveReminders(next);
    const result = await applyReminders(next);
    setAsk(result === 'ok' ? 'done' : 'denied');
  };
  const no = async () => {
    await store.setSetting('nunioAsked', '1');
    setAsk('hidden');
  };

  const good = diff >= 0;
  return (
    <Card>
      <NunioSays line={good ? t('nunio.result.good') : t('nunio.result.gentle')} pose={good ? 'proud' : 'gentle'} width={110} side />
      {ask === 'ask' ? (
        <View style={{ gap: space(1.5), marginTop: space(1) }}>
          <Label variant="headline">{t('nunio.remind.ask')}</Label>
          <Button label={t('nunio.remind.yes')} job="action" onPress={yes} />
          <Button label={t('nunio.remind.no')} variant="outline" onPress={no} />
        </View>
      ) : null}
      {ask === 'done' ? (
        <Label variant="caption" color={colors.textSecondary}>
          {t('nunio.remind.done')}
        </Label>
      ) : null}
      {ask === 'denied' ? (
        <Label variant="caption" color={colors.textSecondary}>
          {t('reminders.denied')}
        </Label>
      ) : null}
    </Card>
  );
}
