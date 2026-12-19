/**
 * The soft Plus card at the end of the result: free users only, closable,
 * never a full-screen push. Being here also records that the full free
 * result was seen, which the automatic Plus moments wait for.
 */
import { StyleSheet, View } from 'react-native';
import { GameIcon } from '@/components/GameIcon';
import { Button, Card, Label, TextLink } from '@/components/ui';
import { t } from '@/i18n';
import { jobs, space } from '@/theme';
import { useTracking } from '@/tracking/TrackingProvider';
import { openPaywall } from './paywall';
import { showResultCard } from './triggers';
import { closeResultCard, useMarkResultSeen, usePlusMoments } from './useTriggers';
import { usePlus } from './usePlus';

export function PlusResultCard() {
  const { isPlus, loading } = usePlus();
  const { today } = useTracking();
  const moments = usePlusMoments();
  useMarkResultSeen(true);
  if (loading || !showResultCard(isPlus, moments)) return null;
  return (
    <Card tint={jobs.plus.fill}>
      <View style={styles.row}>
        <GameIcon name="crown" size={32} />
        <Label variant="headline" style={{ flex: 1 }}>
          {t('plus.nudges.resultCard')}
        </Label>
      </View>
      <Button label={t('plus.nudges.resultCardCta')} job="plus" onPress={() => openPaywall({ source: 'resultCard', headline: t('years.headline.ranking') })} />
      <View style={styles.close}>
        <TextLink label={t('plus.nudges.resultCardClose')} onPress={() => closeResultCard(today)} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space(1.5) },
  close: { alignItems: 'center' },
});
