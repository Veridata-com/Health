/**
 * The avatar maker: a big preview and a row of choices per part, each drawn
 * as the avatar would look with it. Free parts are open to everyone; some open
 * with a best streak of a few days, the rarest with Plus.
 */
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AvatarView } from '@/avatar/AvatarView';
import { choiceOf, isOpen, PART_ORDER, PARTS, randomAvatar } from '@/avatar/parts';
import type { Avatar, Choice, PartId } from '@/avatar/parts';
import { saveAvatar, useAvatar } from '@/avatar/useAvatar';
import { BackBar } from '@/components/BackBar';
import { GameIcon } from '@/components/GameIcon';
import { Button, Card, Label, Screen } from '@/components/ui';
import { t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { openPaywall } from '@/plus/paywall';
import { usePlus } from '@/plus/usePlus';
import { useRetention } from '@/retention/useRetention';
import { brand, colors, jobs, radius, space } from '@/theme';

function LockTag({ choice }: { choice: Choice }) {
  if (!choice.need) return null;
  const plus = 'plus' in choice.need;
  return (
    <View style={[styles.tag, { backgroundColor: plus ? jobs.plus.fill : jobs.streak.fill }]}>
      <GameIcon name={plus ? 'crown' : 'flame'} size={12} />
      {plus ? null : (
        <Label variant="micro" color={brand.warmWhite} style={{ fontWeight: '900' }}>
          {String((choice.need as { streak: number }).streak)}
        </Label>
      )}
    </View>
  );
}

export default function AvatarMaker() {
  const avatar = useAvatar();
  const { isPlus } = usePlus();
  const retention = useRetention();
  const bestStreak = retention?.state.stats.bestStreak ?? 0;
  const [hint, setHint] = useState<string | null>(null);
  if (!avatar) return <Screen>{null}</Screen>;

  const choose = (part: PartId, c: Choice) => {
    if (!isOpen(c.need, { bestStreak, isPlus })) {
      if (c.need && 'plus' in c.need) openPaywall({ source: 'avatar', headline: t('avatar.plusHeadline') });
      else setHint(t('avatar.streakHint', { days: (c.need as { streak: number }).streak }));
      return;
    }
    setHint(null);
    Haptics.selectionAsync();
    saveAvatar({ ...avatar, [part]: c.id });
  };

  return (
    <Screen footer={<Button label={t('avatar.shuffle')} variant="outline" onPress={() => saveAvatar(randomAvatar())} />}>
      <BackBar />
      <View style={styles.hero}>
        <AvatarView avatar={avatar} size={144} />
        <Label variant="title">{t('avatar.title')}</Label>
        <Label variant="caption" color={colors.textSecondary} style={{ textAlign: 'center' }}>
          {hint ?? t('avatar.sub')}
        </Label>
      </View>
      {PART_ORDER.map((part) => (
        <Card key={part}>
          <Label variant="headline">{t(`avatar.parts.${part}` as StringKey)}</Label>
          <View style={styles.grid}>
            {PARTS[part].map((c) => {
              const open = isOpen(c.need, { bestStreak, isPlus });
              const on = avatar[part] === c.id;
              const preview: Avatar = { ...avatar, [part]: c.id };
              return (
                <Pressable
                  key={c.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on, disabled: !open }}
                  accessibilityLabel={`${t(`avatar.parts.${part}` as StringKey)} ${PARTS[part].indexOf(c) + 1}`}
                  onPress={() => choose(part, c)}
                  style={[styles.option, on && { borderColor: brand.night }]}
                >
                  <AvatarView avatar={preview} size={56} dim={!open} />
                  <View style={styles.tagSpot}>
                    <LockTag choice={choiceOf(part, c.id)} />
                  </View>
                </Pressable>
              );
            })}
          </View>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: space(1) },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space(0.5) },
  option: { padding: 3, borderRadius: radius.inner + 3, borderWidth: 3, borderColor: 'transparent' },
  tagSpot: { position: 'absolute', right: 0, top: 0 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 2, borderRadius: radius.pill, paddingHorizontal: 4, paddingVertical: 1 },
});
