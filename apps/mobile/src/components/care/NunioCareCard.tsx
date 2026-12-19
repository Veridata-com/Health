/**
 * Nunio on Today, in his colour of the moment. Faded, he asks for help and
 * the button opens a rescue; bright, he just shines.
 */
import { View } from 'react-native';
import { useCare } from '@/care/CareProvider';
import { NunioSays } from '@/components/NunioSays';
import { Button, Card } from '@/components/ui';
import { t } from '@/i18n';
import { brand, space, withAlpha } from '@/theme';

export function NunioCareCard() {
  const care = useCare();
  if (!care.ready || (care.look !== 'fading' && care.look !== 'grey' && care.look !== 'vivid')) return null;
  const faded = care.look !== 'vivid';
  const canHelp = faded && care.helpNow() !== null;
  return (
    <Card tint={faded ? undefined : brand.sand} style={faded ? { borderColor: withAlpha(brand.night, 0.16) } : undefined}>
      <View style={{ gap: space(1.5) }}>
        <NunioSays
          line={t(`care.home.${care.look}`)}
          pose={care.look === 'grey' ? 'tired' : faded ? 'gentle' : 'proud'}
          width={100}
          chroma={care.chroma}
          popIn={false}
          side
        />
        {canHelp ? <Button label={t('care.help')} job="action" onPress={care.ask} /> : null}
      </View>
    </Card>
  );
}
