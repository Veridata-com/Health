/** One short line with its pixel picture, for the intro screens. */
import { StyleSheet, View } from 'react-native';
import { GameIcon } from './GameIcon';
import type { GameIconName } from './GameIcon';
import { Label } from './ui';
import { colors, radius, space } from '@/theme';

export function IntroRow({ icon, text }: { icon: GameIconName; text: string }) {
  return (
    <View style={styles.row}>
      <View style={styles.tile}>
        <GameIcon name={icon} size={36} />
      </View>
      <Label variant="headline" style={{ flex: 1 }}>
        {text}
      </Label>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space(2) },
  tile: { width: 56, height: 56, borderRadius: radius.inner, backgroundColor: colors.surface1, borderWidth: 2, borderColor: colors.hairline, alignItems: 'center', justifyContent: 'center' },
});
