/**
 * The Plus page, a stub until purchases are built: it names what the user
 * wanted to see and can be closed. `source` says where they came from.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { GameIcon } from '@/components/GameIcon';
import { Icon } from '@/components/icons';
import { Label, Screen } from '@/components/ui';
import { t } from '@/i18n';
import { colors, jobs, space } from '@/theme';

export default function Paywall() {
  const { headline } = useLocalSearchParams<{ source?: string; headline?: string }>();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/home'));
  return (
    <Screen>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('plus.close')} hitSlop={8} onPress={close} style={styles.close}>
          <Icon name="close" color={colors.textTertiary} size={24} stroke={2.4} />
        </Pressable>
      </View>
      <View style={styles.body}>
        <GameIcon name="crown" size={72} />
        <Label variant="title" color={jobs.plus.text}>
          {t('plus.title')}
        </Label>
        {headline ? (
          <Label variant="headline" style={styles.center}>
            {headline}
          </Label>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'flex-end', marginHorizontal: -space(1) },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  body: { alignItems: 'center', gap: space(2), paddingTop: space(4) },
  center: { textAlign: 'center' },
});
