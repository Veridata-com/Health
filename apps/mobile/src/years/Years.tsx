/**
 * The one way the app shows years a task, a habit or the check-ins are
 * worth. Plus members see the number and tap for its range. Everyone else
 * sees blurred placeholder digits, always: the real value never enters the
 * view tree, and a tap opens the Plus page with what they wanted to see.
 * A number a free user peeked at with Drops shows like Plus until the Peek
 * ends.
 */
import { now } from '@/dev/clock';
import type { Percentiles } from '@vitalic/engine';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GameIcon } from '@/components/GameIcon';
import { Label } from '@/components/ui';
import { num, t } from '@/i18n';
import { openPaywall, peekKey } from '@/plus/paywall';
import { isPeeked } from '@/retention/drops';
import { useTracking } from '@/tracking/TrackingProvider';
import { usePlus } from '@/plus/usePlus';
import { jobs, radius, space } from '@/theme';
import { BlurredDigits } from './BlurredDigits';
import { hiddenYearsText, yearsText } from './format';

export type YearsSize = 'chip' | 'inline' | 'hero';

/** Where a years number is shown, for the placeholder digits and the Plus page. */
export type YearsSource = 'quest' | 'checkin' | 'lever' | 'whatIf' | 'topbar' | 'result' | 'improve' | 'recap' | 'home' | 'progress' | 'path' | 'plus' | 'plan' | 'causes' | 'ranks';

const SIZES: Record<YearsSize, { digits: number; icon: number; height: number; padding: number; unit: 'micro' | 'caption' | 'headline' }> = {
  chip: { digits: 15, icon: 18, height: 28, padding: space(1), unit: 'micro' },
  inline: { digits: 19, icon: 22, height: 36, padding: space(1.25), unit: 'caption' },
  hero: { digits: 40, icon: 40, height: 64, padding: space(2), unit: 'headline' },
};

/** One decimal, without a minus sign on a value that rounds to zero. */
const oneDecimal = (v: number) => num(Number(v.toFixed(1)) || 0, 1);

export function Years({
  value,
  source,
  headline,
  size = 'chip',
  label,
  hint = false,
  showRange = false,
  pressable = true,
  onPress,
  onLongPress,
}: {
  /** Median and range from the model, or null when there is nothing to show. */
  value: Percentiles | null;
  source: YearsSource;
  /** What the Plus page offers to show, e.g. "See what your sleep is worth". */
  headline: string;
  size?: YearsSize;
  /** A few words after the number, e.g. "if you keep it up". */
  label?: string;
  /** Free users: say under the chip that Plus members see the number. */
  hint?: boolean;
  /** Plus members: show the range under the number without a tap. */
  showRange?: boolean;
  /** False inside a row that is already a button, which a button cannot sit in; the row leads on. */
  pressable?: boolean;
  /** Plus members: replaces showing the range on tap. */
  onPress?: () => void;
  onLongPress?: () => void;
}) {
  const { isPlus: plus } = usePlus();
  const { spends } = useTracking();
  const [open, setOpen] = useState(false);
  if (!value) return null;
  const key = peekKey(source, headline);
  const peeked = !plus && isPeeked(spends, key, now());
  // Shown: Plus members, or a number peeked at for the day.
  const isPlus = plus || peeked;
  const s = SIZES[size];
  const hero = size === 'hero';
  const ink = hero ? jobs.plus.on : jobs.plus.text;
  // A range whose ends round to the same number is one number.
  const range = oneDecimal(value.p10) === oneDecimal(value.p90) ? t('years.rangeOne', { value: oneDecimal(value.p50) }) : t('years.range', { low: oneDecimal(value.p10), high: oneDecimal(value.p90) });
  const press = () => {
    if (!isPlus) openPaywall({ source, headline, peek: key });
    else if (onPress) onPress();
    else if (value.p10 !== value.p90) setOpen((o) => !o);
  };

  const a11y = isPlus ? t('years.valueLabel', { value: yearsText(value.p50, num), low: oneDecimal(value.p10), high: oneDecimal(value.p90) }) : t('years.hiddenLabel');
  const pill = [styles.pill, { height: s.height, paddingHorizontal: s.padding, backgroundColor: jobs.plus.tint }];
  const content = (
    <>
      {hero ? <LinearGradient colors={[jobs.plus.fill, jobs.plus.fill]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} /> : null}
      {hero ? (
        <View style={styles.heroIcon}>
          <GameIcon name="hourglass" size={s.icon * 0.7} />
        </View>
      ) : (
        <GameIcon name="hourglass" size={s.icon} />
      )}
      {isPlus ? (
        <Label variant={hero ? 'display' : 'headline'} color={ink} style={{ fontSize: s.digits, lineHeight: Math.round(s.digits * 1.3), fontWeight: '900' }}>
          {yearsText(value.p50, num)}
        </Label>
      ) : (
        <BlurredDigits text={hiddenYearsText(key, num)} size={s.digits} color={ink} />
      )}
      <Label variant={s.unit} color={ink}>
        {t('years.unit')}
      </Label>
      {plus ? null : (
        <View style={[styles.badge, hero && styles.heroBadge, peeked && styles.peekBadge]}>
          <GameIcon name={peeked ? 'drop' : 'crown'} size={hero ? 18 : 12} />
        </View>
      )}
    </>
  );

  return (
    <View style={[styles.wrap, size === 'chip' ? styles.row : null]}>
      {pressable ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={a11y}
          accessibilityHint={isPlus ? undefined : headline}
          onPress={press}
          onLongPress={onLongPress}
          hitSlop={6}
          style={({ pressed }) => [pill, pressed && styles.pressed]}
        >
          {content}
        </Pressable>
      ) : (
        <View accessible accessibilityLabel={a11y} style={pill}>
          {content}
        </View>
      )}
      {label ? (
        <Label variant={hero ? 'body' : 'micro'} color={jobs.plus.text}>
          {label}
        </Label>
      ) : null}
      {isPlus && (open || showRange) ? (
        <Label variant="caption" color={jobs.plus.text}>
          {range}
        </Label>
      ) : null}
      {peeked ? (
        <Label variant="caption" color={jobs.drops.text}>
          {t('plus.peek.shown')}
        </Label>
      ) : null}
      {!isPlus && hint ? (
        <Label variant="caption" color={jobs.plus.text}>
          {t('years.plusSees')}
        </Label>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'flex-start', gap: space(0.5) },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: space(0.5), borderRadius: radius.pill, overflow: 'hidden', alignSelf: 'flex-start' },
  pressed: { opacity: 0.8 },
  heroIcon: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: jobs.plus.on, marginLeft: -space(0.75) },
  heroBadge: { width: 28, height: 28, backgroundColor: jobs.plus.on },
  peekBadge: { backgroundColor: jobs.drops.tint },
  badge: { width: 18, height: 18, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: jobs.plus.lip, marginLeft: space(-0.25) },
});
