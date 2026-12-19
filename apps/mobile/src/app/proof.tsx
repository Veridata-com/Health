/**
 * The proof library: every photo you added to finish a rank task, newest
 * first, three to a row. The newest six are free; the whole library is part
 * of Plus. Taking photos is always free.
 */
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { BackBar } from '@/components/BackBar';
import { markerName, taskText } from '@/components/ranks';
import { GRID_COLUMNS, useOpenTasks, useTileSize } from '@/components/proof';
import { Button, Card, Label, Screen } from '@/components/ui';
import { dateText } from '@/tracking/format';
import { num, t } from '@/i18n';
import { openPaywall } from '@/plus/paywall';
import { usePlus } from '@/plus/usePlus';
import type { MarkerId } from '@/ranks/engine';
import { FREE_PHOTOS, proofPhotos, taskProof } from '@/ranks/tasks';
import { colors, jobs, radius, space } from '@/theme';
import { useTracking } from '@/tracking/TrackingProvider';
import { router } from 'expo-router';
import type { Href } from 'expo-router';

const GRADIENT = [jobs.plus.fill, jobs.plus.fill] as const;

export default function ProofLibrary() {
  const { ticks } = useTracking();
  const { isPlus } = usePlus();
  const photos = proofPhotos(ticks);
  const open = useOpenTasks().filter((x) => taskProof(x.id).kind === 'photo');
  const tile = useTileSize(space(3));
  const shown = isPlus ? photos : photos.slice(0, FREE_PHOTOS);
  const hidden = photos.length - shown.length;

  return (
    <Screen>
      <BackBar fallback="/ranks" />
      <View style={{ gap: space(1) }}>
        <View style={styles.tag}>
          <Label variant="caption" color={jobs.drops.text} style={{ fontWeight: '800' }}>
            {t('proof.tag')}
          </Label>
        </View>
        <Label variant="title">{t('proof.title')}</Label>
        <Label variant="body" color={colors.textSecondary}>
          {photos.length === 1 ? t('proof.countOne') : t('proof.count', { count: num(photos.length) })}
        </Label>
      </View>

      {photos.length === 0 ? (
        <Card style={{ gap: space(1) }}>
          <Label variant="headline">{t('proof.emptyTitle')}</Label>
          <Label variant="body" color={colors.textSecondary}>
            {t('proof.emptyBody')}
          </Label>
        </Card>
      ) : (
        <View style={styles.grid}>
          {shown.map((p) => (
            <View key={p.id} style={{ width: tile }}>
              <Image source={{ uri: p.photo }} style={[styles.photo, { width: tile, height: tile }]} accessibilityLabel={`${taskText(p.id)} ${dateText(p.day)}`} accessibilityIgnoresInvertColors />
            </View>
          ))}
          {hidden > 0
            ? photos.slice(FREE_PHOTOS, FREE_PHOTOS + GRID_COLUMNS).map((p) => (
                <View key={p.id} style={{ width: tile }}>
                  <Image source={{ uri: p.photo }} blurRadius={24} style={[styles.photo, { width: tile, height: tile, opacity: 0.6 }]} accessibilityIgnoresInvertColors />
                </View>
              ))
            : null}
        </View>
      )}

      {hidden > 0 ? (
        <Card style={{ gap: space(1.5), borderColor: jobs.plus.fill }}>
          <Label variant="headline" color={jobs.plus.text}>
            {hidden === 1 ? t('proof.moreOne') : t('proof.more', { count: num(hidden) })}
          </Label>
          <Label variant="body" color={colors.textSecondary}>
            {t('proof.plusBody', { free: num(FREE_PHOTOS) })}
          </Label>
          <Button label={t('plus.tab.cta')} gradient={GRADIENT} onPress={() => openPaywall({ source: 'proof', headline: t('proof.plusHeadline') })} />
        </Card>
      ) : null}

      {open.length > 0 ? (
        <Card style={{ gap: space(1.25) }}>
          <Label variant="headline">{t('proof.nextTitle')}</Label>
          {open.map((x) => (
            <Pressable key={x.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/rank/[id]', params: { id: x.marker } } as unknown as Href)}>
              <Label variant="body">{`${markerName(x.marker as MarkerId)}: ${taskText(x.id)}`}</Label>
            </Pressable>
          ))}
        </Card>
      ) : null}
      <Label variant="caption" color={colors.textSecondary}>
        {t('proof.private')}
      </Label>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tag: { alignSelf: 'flex-start', paddingHorizontal: space(1.25), paddingVertical: space(0.5), borderRadius: radius.pill, backgroundColor: jobs.drops.tint },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space(1) },
  photo: { borderRadius: 12, backgroundColor: colors.surface2 },
});
