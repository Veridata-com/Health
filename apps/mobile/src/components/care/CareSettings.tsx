/** Settings for Nunio's needs: rescues on opening the app, and which habits he may ask about. */
import { View } from 'react-native';
import { useCare } from '@/care/CareProvider';
import { CHAPTER_OF } from '@/care/chapters';
import { Card, Label, Toggle } from '@/components/ui';
import { t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { useTracking } from '@/tracking/TrackingProvider';
import { brand, chapterColors, colors, space } from '@/theme';

export function CareSettings() {
  const care = useCare();
  const { habits } = useTracking();
  if (habits.length === 0) return null;
  return (
    <Card>
      <Label variant="headline">{t('care.settings.title')}</Label>
      <Label variant="caption" color={colors.textSecondary}>
        {t('care.settings.body')}
      </Label>
      <Toggle label={t('care.settings.on')} value={care.enabled} onChange={care.setEnabled} color={brand.sandText} />
      {care.enabled ? (
        <View style={{ gap: space(1) }}>
          <Label variant="caption" color={colors.textSecondary}>
            {t('care.settings.habits')}
          </Label>
          {habits.map((h) => (
            <Toggle
              key={h.id}
              label={t(`habits.${h.id}.name` as StringKey)}
              value={!care.off.includes(h.id)}
              color={chapterColors[CHAPTER_OF[h.id]]}
              onChange={(on) => care.setOff(on ? care.off.filter((x) => x !== h.id) : [...care.off, h.id])}
            />
          ))}
        </View>
      ) : null}
    </Card>
  );
}
