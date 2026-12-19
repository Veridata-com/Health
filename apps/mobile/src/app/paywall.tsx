/**
 * The Plus page. It opens on what the user wanted to see (the headline),
 * shows Free against Plus and the two plans, yearly first. Pricing rules
 * from the spec: the billed amount is always the largest price on the page,
 * the yearly price per week sits right under it, smaller, in the accent
 * color, and intro terms and renewal are written out. Close is always at
 * the top left. A free user who tapped a hidden number can Peek at it with
 * Drops instead. Without a store (dev builds, the web) nothing is sold.
 */
import { router, useLocalSearchParams } from 'expo-router';
import type { Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GameIcon } from '@/components/GameIcon';
import { Icon } from '@/components/icons';
import { Button, Label, MAX_CONTENT, TextLink } from '@/components/ui';
import { language, t } from '@/i18n';
import { CompareTable } from '@/plus/components';
import { setDevEntitlement, setStoreEntitlement, storeReady } from '@/plus/entitlementSource';
import { FALLBACK_PLANS, money, weeklyPrice, yearlySaving } from '@/plus/pricing';
import type { Plan, PlanId } from '@/plus/pricing';
import { buy, restore, storePlans } from '@/plus/purchases';
import { useDrops } from '@/plus/useDrops';
import { usePlus } from '@/plus/usePlus';
import { PEEK_COST } from '@/retention/drops';
import { useRetention } from '@/retention/useRetention';
import { colors, jobs, radius, space, withAlpha } from '@/theme';

/** Apple's standard licence, unless the build names its own terms. */
const TERMS_URL = process.env.EXPO_PUBLIC_TERMS_URL ?? 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';
const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL;


/** Square pixel sparkles over the flat violet, in the hand of the pixel icons. */
const SPARKLES = [
  [8, 22, 6], [22, 60, 4], [14, 82, 6], [30, 12, 4], [46, 88, 4], [60, 30, 6], [72, 70, 4], [84, 16, 6], [90, 50, 4], [38, 40, 4], [66, 92, 6], [52, 6, 4],
] as const;

function PixelSparkles() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {SPARKLES.map(([top, left, size], i) => (
        <View key={i} style={[styles.sparkle, { top: `${top}%`, left: `${left}%`, width: size, height: size, opacity: size > 4 ? 0.35 : 0.22 }]} />
      ))}
    </View>
  );
}

export default function Paywall() {
  const params = useLocalSearchParams<{ source?: string; headline?: string; peek?: string }>();
  const headline = params.headline || t('plus.defaultHeadline');
  const { isPlus } = usePlus();
  const retention = useRetention();
  const drops = useDrops(retention?.state ?? null);
  const [plans, setPlans] = useState<Record<PlanId, Plan>>(FALLBACK_PLANS);
  const [picked, setPicked] = useState<PlanId>('yearly');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const hasStore = storeReady();
  const locale = language() === 'nl' ? 'nl-NL' : 'en-US';

  useEffect(() => {
    storePlans().then((p) => {
      if (p) setPlans((prev) => ({ yearly: p.yearly ?? prev.yearly, monthly: p.monthly ?? prev.monthly }));
    });
  }, []);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/home' as Href));
  const yearly = plans.yearly;
  const monthly = plans.monthly;
  const saving = yearlySaving(yearly, monthly);

  const purchase = async () => {
    if (!hasStore) {
      // Dev builds without a store key: the button only switches the dev flag.
      await setDevEntitlement(true);
      router.replace('/plus-welcome' as Href);
      return;
    }
    setBusy(true);
    setNote(null);
    const result = await buy(picked);
    setBusy(false);
    if (result === 'plus') {
      await setStoreEntitlement(true);
      router.replace('/plus-welcome' as Href);
    } else if (result === 'failed') setNote(t('plus.paywall.failed'));
  };

  const restoreNow = async () => {
    setBusy(true);
    const result = await restore();
    setBusy(false);
    if (result === null) setNote(t('plus.paywall.restoreFailed'));
    else if (result) {
      await setStoreEntitlement(true);
      setNote(t('plus.paywall.restored'));
    } else setNote(t('plus.paywall.restoreNone'));
  };

  const peek = () => {
    if (params.peek && drops.peek(params.peek)) close();
  };

  const web = Platform.OS === 'web';
  const sellable = hasStore || __DEV__;

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scroll} bounces={false}>
        <View style={styles.header}>
          <PixelSparkles />
          <SafeAreaView edges={['top']} style={styles.headerInner}>
            <View style={styles.headerTop}>
              <Pressable accessibilityRole="button" accessibilityLabel={t('plus.close')} hitSlop={8} onPress={close} style={styles.close}>
                <Icon name="close" color={jobs.plus.on} size={22} stroke={2.6} />
              </Pressable>
            </View>
            <View style={styles.badge}>
              <GameIcon name="hourglass" size={56} />
            </View>
            <Label variant="headline" color={jobs.plus.on} style={styles.center}>
              {t('plus.title')}
            </Label>
            <Label variant="title" color={jobs.plus.on} style={styles.center}>
              {headline}
            </Label>
          </SafeAreaView>
        </View>

        <View style={styles.body}>
          {isPlus ? (
            <Label variant="body" style={styles.center}>
              {t('plus.paywall.member')}
            </Label>
          ) : null}

          <Label variant="headline">{t('plus.paywall.compare')}</Label>
          <CompareTable />

          {!isPlus ? (
            <>
              <View style={styles.plans}>
                <PlanCard
                  plan={yearly}
                  picked={picked === 'yearly'}
                  onPick={() => setPicked('yearly')}
                  title={t('plus.paywall.yearly')}
                  price={t('plus.paywall.perYear', { price: yearly.priceString })}
                  weekly={t('plus.paywall.perWeek', { price: money(weeklyPrice(yearly), yearly.currency, locale) })}
                  badge={saving > 0 ? t('plus.paywall.save', { pct: saving }) : undefined}
                />
                <PlanCard
                  plan={monthly}
                  picked={picked === 'monthly'}
                  onPick={() => setPicked('monthly')}
                  title={t('plus.paywall.monthly')}
                  price={t('plus.paywall.perMonth', { price: monthly.priceString })}
                  terms={monthly.intro ? t('plus.paywall.introTerms', { intro: monthly.intro.priceString, price: monthly.priceString }) : undefined}
                />
              </View>
              <Label variant="caption" color={colors.textSecondary} style={styles.center}>
                {/* The monthly card writes out its own intro terms. */}
                {picked === 'yearly' ? t('plus.paywall.yearlyTerms', { price: yearly.priceString }) : t('plus.paywall.perMonth', { price: monthly.priceString })}
              </Label>
              {sellable && !hasStore ? (
                <Label variant="caption" color={colors.textTertiary} style={styles.center}>
                  {t('plus.paywall.devNote')}
                </Label>
              ) : null}
              {note ? (
                <Label variant="caption" color={colors.textSecondary} style={styles.center}>
                  {note}
                </Label>
              ) : null}
              {!isPlus && params.peek && drops.offer !== 'none' ? (
                <View style={styles.peek}>
                  <GameIcon name="drop" size={32} />
                  <View style={{ flex: 1, gap: 2 }}>
                    {drops.offer === 'available' ? (
                      <>
                        <Pressable accessibilityRole="button" onPress={peek} hitSlop={6}>
                          <Label variant="headline" color={jobs.drops.text} style={{ textDecorationLine: 'underline' }}>
                            {t('plus.peek.offer', { cost: PEEK_COST })}
                          </Label>
                        </Pressable>
                        <Label variant="caption" color={colors.textSecondary}>
                          {t('plus.peek.offerHelp')}
                        </Label>
                      </>
                    ) : (
                      <Label variant="caption" color={colors.textSecondary}>
                        {drops.offer === 'used' ? t('plus.peek.used') : t('plus.peek.short', { cost: PEEK_COST, balance: drops.balance })}
                      </Label>
                    )}
                  </View>
                </View>
              ) : null}
              <Label variant="micro" color={colors.textTertiary} style={styles.center}>
                {t('plus.paywall.renew')}
              </Label>
            </>
          ) : (
            <Button label={t('plus.close')} variant="outline" onPress={close} />
          )}

          <View style={styles.links}>
            {!web ? <TextLink label={t('plus.paywall.restore')} onPress={restoreNow} /> : null}
            <TextLink label={t('plus.paywall.terms')} onPress={() => WebBrowser.openBrowserAsync(TERMS_URL)} />
            <TextLink
              label={t('plus.paywall.privacy')}
              onPress={() => (PRIVACY_URL ? WebBrowser.openBrowserAsync(PRIVACY_URL) : router.push('/onboarding/privacy' as Href))}
            />
          </View>
        </View>
      </ScrollView>
      {/* The main action stays in view while the page scrolls. */}
      {!isPlus ? (
        <SafeAreaView edges={['bottom']} style={styles.footer}>
          {sellable ? (
            <Button label={busy ? t('plus.paywall.busy') : hasStore ? t('plus.paywall.buy') : t('plus.paywall.devBuy')} job="plus" disabled={busy} onPress={purchase} />
          ) : (
            <Label variant="body" style={styles.center}>
              {t('plus.paywall.web')}
            </Label>
          )}
        </SafeAreaView>
      ) : null}
    </View>
  );
}

/**
 * One plan. The billed amount is the biggest price text on the page; the
 * weekly price, where given, sits right under it, smaller, in the accent.
 */
function PlanCard({
  plan,
  picked,
  onPick,
  title,
  price,
  weekly,
  badge,
  terms,
}: {
  plan: Plan;
  picked: boolean;
  onPick: () => void;
  title: string;
  price: string;
  weekly?: string;
  badge?: string;
  terms?: string;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: picked }}
      accessibilityLabel={[title, price, weekly, badge, terms].filter(Boolean).join(', ')}
      onPress={onPick}
      style={[styles.plan, picked && styles.planPicked]}
      key={plan.id}
    >
      {badge ? (
        <View style={styles.save}>
          <Label variant="micro" color={jobs.points.on} style={{ fontWeight: '900' }}>
            {badge.toLocaleUpperCase()}
          </Label>
        </View>
      ) : null}
      <View style={styles.planHead}>
        <View style={[styles.radio, picked && styles.radioOn]}>{picked ? <View style={styles.radioDot} /> : null}</View>
        <Label variant="headline" color={picked ? jobs.plus.text : colors.text}>
          {title}
        </Label>
      </View>
      <Label variant="title" style={{ fontWeight: '900' }}>
        {price}
      </Label>
      {weekly ? (
        <Label variant="caption" color={jobs.plus.text} style={{ fontWeight: '800' }}>
          {weekly}
        </Label>
      ) : null}
      {terms ? (
        <Label variant="caption" color={colors.textSecondary}>
          {terms}
        </Label>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  scroll: { flexGrow: 1 },
  header: { borderBottomLeftRadius: radius.hero, borderBottomRightRadius: radius.hero, backgroundColor: jobs.plus.fill, borderBottomWidth: 6, borderBottomColor: jobs.plus.lip, overflow: 'hidden' },
  sparkle: { position: 'absolute', backgroundColor: '#ffffff' },
  headerInner: { paddingHorizontal: space(3), paddingBottom: space(4), gap: space(1), alignItems: 'center', width: '100%', maxWidth: MAX_CONTENT, alignSelf: 'center' },
  headerTop: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'flex-start', paddingTop: space(1) },
  close: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: withAlpha('#ffffff', 0.22) },
  badge: { width: 96, height: 96, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: jobs.plus.on },
  center: { textAlign: 'center' },
  body: { padding: space(3), gap: space(2.5), width: '100%', maxWidth: MAX_CONTENT, alignSelf: 'center' },
  peek: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), padding: space(2), borderRadius: radius.card, backgroundColor: jobs.drops.tint, borderWidth: 2, borderColor: withAlpha(jobs.drops.fill, 0.35) },
  plans: { gap: space(1.5) },
  plan: { borderRadius: radius.card, borderWidth: 2, borderColor: colors.hairline, padding: space(2), gap: 2, backgroundColor: colors.base },
  planPicked: { borderColor: jobs.plus.fill, borderWidth: 3, backgroundColor: withAlpha(jobs.plus.fill, 0.05) },
  planHead: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  radio: { width: 22, height: 22, borderRadius: radius.pill, borderWidth: 2, borderColor: colors.hairline, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: jobs.plus.fill },
  radioDot: { width: 12, height: 12, borderRadius: radius.pill, backgroundColor: jobs.plus.fill },
  save: { position: 'absolute', top: -12, right: space(2), paddingHorizontal: space(1), paddingVertical: 2, borderRadius: radius.pill, backgroundColor: jobs.points.fill },
  footer: { paddingHorizontal: space(3), paddingTop: space(1.5), paddingBottom: space(1.5), borderTopWidth: 2, borderTopColor: colors.hairline, backgroundColor: colors.canvas, width: '100%', maxWidth: MAX_CONTENT, alignSelf: 'center' },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space(2), paddingBottom: space(2) },
});
