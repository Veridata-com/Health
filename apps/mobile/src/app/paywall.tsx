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
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GameIcon } from '@/components/GameIcon';
import { Icon } from '@/components/icons';
import { AccentSurface, Button, Label, MAX_CONTENT, TextLink } from '@/components/ui';
import { intlLocale, language, t } from '@/i18n';
import { openPrivacy, openTerms } from '@/legal';
import { CompareTable } from '@/plus/components';
import { setDevEntitlement, setStoreEntitlement, storeReady } from '@/plus/entitlementSource';
import { FALLBACK_PLANS, money, weeklyPrice, yearlySaving } from '@/plus/pricing';
import type { Plan, PlanId } from '@/plus/pricing';
import { buy, restore, storePlans } from '@/plus/purchases';
import { useDrops } from '@/plus/useDrops';
import { usePlus } from '@/plus/usePlus';
import { PEEK_COST } from '@/retention/drops';
import { useRetention } from '@/retention/useRetention';
import { brand, colors, radius, space, withAlpha } from '@/theme';



export default function Paywall() {
  const params = useLocalSearchParams<{ source?: string; headline?: string; peek?: string }>();
  const headline = params.headline || t('plus.defaultHeadline');
  const { isPlus } = usePlus();
  const retention = useRetention();
  const drops = useDrops(retention?.state ?? null);
  const hasStore = storeReady();
  // Prices only ever come from the store. A dev build without a store key
  // shows the spec's prices so the page can be seen; a release build never
  // shows a price the store did not give.
  const [plans, setPlans] = useState<Record<PlanId, Plan> | null>(!hasStore && __DEV__ ? FALLBACK_PLANS : null);
  const [loading, setLoading] = useState(hasStore);
  const [picked, setPicked] = useState<PlanId>('yearly');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const locale = intlLocale(language(), 'US');

  const loadPlans = useCallback(() => {
    if (!hasStore) return;
    setLoading(true);
    storePlans().then((p) => {
      setLoading(false);
      if (p?.yearly && p.monthly) setPlans({ yearly: p.yearly, monthly: p.monthly });
    });
  }, [hasStore]);
  useEffect(loadPlans, [loadPlans]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/home' as Href));
  const saving = plans ? yearlySaving(plans.yearly, plans.monthly) : 0;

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
  const sellable = (hasStore || __DEV__) && plans !== null;

  return (
    <AccentSurface.Provider value>
      <View style={styles.screen}>
        <StatusBar style="dark" />
        <ScrollView contentContainerStyle={styles.scroll} bounces={false}>
          <SafeAreaView edges={['top']} style={styles.header}>
            <View style={styles.headerTop}>
              <Pressable accessibilityRole="button" accessibilityLabel={t('plus.close')} hitSlop={8} onPress={close} style={styles.close}>
                <Icon name="close" color={INK} size={22} stroke={2.6} />
              </Pressable>
            </View>
            <View style={styles.badge}>
              <GameIcon name="hourglass" size={56} />
            </View>
            <Label variant="headline" color={INK} style={styles.center}>
              {t('plus.title')}
            </Label>
            <Label variant="title" color={INK} style={styles.center}>
              {headline}
            </Label>
          </SafeAreaView>

          <View style={styles.body}>
            {isPlus ? (
              <Label variant="body" color={INK} style={styles.center}>
                {t('plus.paywall.member')}
              </Label>
            ) : null}

            <View style={styles.sheet}>
              <Label variant="headline">{t('plus.paywall.compare')}</Label>
              <CompareTable />
            </View>

            {!isPlus && !plans ? (
              <View style={styles.status}>
                <Label variant="body" color={INK} style={styles.center}>
                  {loading ? t('plus.paywall.loading') : web ? t('plus.paywall.web') : hasStore ? t('plus.paywall.pricesFailed') : t('plus.paywall.unavailable')}
                </Label>
                {!loading && hasStore ? <TextLink center label={t('plus.paywall.retry')} onPress={loadPlans} /> : null}
                {note ? (
                  <Label variant="caption" color={INK} style={styles.center}>
                    {note}
                  </Label>
                ) : null}
              </View>
            ) : null}
            {!isPlus && plans ? (
              <>
                <View accessibilityRole="radiogroup" style={styles.plans}>
                  <PlanCard
                    plan={plans.yearly}
                    picked={picked === 'yearly'}
                    onPick={() => setPicked('yearly')}
                    title={saving > 0 ? `${t('plus.paywall.yearly')} · ${t('plus.paywall.save', { pct: saving })}` : t('plus.paywall.yearly')}
                    price={t('plus.paywall.perYear', { price: plans.yearly.priceString })}
                    weekly={t('plus.paywall.perWeek', { price: money(weeklyPrice(plans.yearly), plans.yearly.currency, locale) })}
                  />
                  <PlanCard
                    plan={plans.monthly}
                    picked={picked === 'monthly'}
                    onPick={() => setPicked('monthly')}
                    title={t('plus.paywall.monthly')}
                    price={t('plus.paywall.perMonth', { price: plans.monthly.priceString })}
                    terms={plans.monthly.intro ? t('plus.paywall.introTerms', { intro: plans.monthly.intro.priceString, price: plans.monthly.priceString }) : undefined}
                  />
                </View>
                <Label variant="caption" color={INK} style={styles.center}>
                  {/* The monthly card writes out its own intro terms. */}
                  {picked === 'yearly' ? t('plus.paywall.yearlyTerms', { price: plans.yearly.priceString }) : t('plus.paywall.perMonth', { price: plans.monthly.priceString })}
                </Label>
                {!hasStore ? (
                  <Label variant="caption" color={INK} style={styles.center}>
                    {t('plus.paywall.devNote')}
                  </Label>
                ) : null}
                {note ? (
                  <Label variant="caption" color={INK} style={styles.center}>
                    {note}
                  </Label>
                ) : null}
                {!isPlus && params.peek && drops.offer !== 'none' ? (
                  <View style={styles.peek}>
                    <GameIcon name="drop" size={32} />
                    <View style={{ flex: 1, gap: 2 }}>
                      {drops.offer === 'available' ? (
                        <>
                          <TextLink label={t('plus.peek.offer', { cost: PEEK_COST })} onPress={peek} />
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
                <Label variant="micro" color={INK} style={styles.center}>
                  {t('plus.paywall.renew')}
                </Label>
              </>
            ) : (
              <Button label={t('plus.close')} variant="outline" onPress={close} />
            )}

            <View style={styles.links}>
              {!web ? <TextLink label={t('plus.paywall.restore')} onPress={restoreNow} /> : null}
              <TextLink label={t('plus.paywall.terms')} onPress={openTerms} />
              <TextLink label={t('plus.paywall.privacy')} onPress={openPrivacy} />
            </View>
          </View>
        </ScrollView>
        {/* The one main action stays in view while the page scrolls, with room around it. */}
        {!isPlus ? (
          <SafeAreaView edges={['bottom']} style={styles.footer}>
            {/* No price, no buy button: the page above says why. */}
            <Button label={busy ? t('plus.paywall.busy') : hasStore ? t('plus.paywall.buy') : t('plus.paywall.devBuy')} disabled={busy || !sellable} onPress={purchase} />
          </SafeAreaView>
        ) : null}
      </View>
    </AccentSurface.Provider>
  );
}

/**
 * One plan: the billed amount first and biggest, then the plan's name, then
 * the weekly price or intro terms, smaller. The picked plan is the only
 * highlighted thing on the page: a warm-white card with a Night edge.
 */
function PlanCard({
  plan,
  picked,
  onPick,
  title,
  price,
  weekly,
  terms,
}: {
  plan: Plan;
  picked: boolean;
  onPick: () => void;
  title: string;
  price: string;
  weekly?: string;
  terms?: string;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: picked }}
      accessibilityLabel={[price, title, weekly, terms].filter(Boolean).join(', ')}
      onPress={onPick}
      style={[styles.plan, picked && styles.planPicked]}
      key={plan.id}
    >
      <View style={styles.planHead}>
        <Label variant="title" color={INK} style={{ flex: 1 }}>
          {price}
        </Label>
        <View style={[styles.radio, picked && styles.radioOn]}>{picked ? <View style={styles.radioDot} /> : null}</View>
      </View>
      <Label variant="headline" color={INK}>
        {title}
      </Label>
      {weekly ? (
        <Label variant="caption" color={picked ? colors.textSecondary : INK}>
          {weekly}
        </Label>
      ) : null}
      {terms ? (
        <Label variant="caption" color={picked ? colors.textSecondary : INK}>
          {terms}
        </Label>
      ) : null}
    </Pressable>
  );
}

/** Night, for every word and edge on the Sand background. */
const INK = brand.night;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: brand.sand },
  scroll: { flexGrow: 1 },
  header: { paddingHorizontal: space(3), paddingBottom: space(2), gap: space(1), alignItems: 'center', width: '100%', maxWidth: MAX_CONTENT, alignSelf: 'center' },
  headerTop: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'flex-start', paddingTop: space(1) },
  close: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: withAlpha(INK, 0.1) },
  badge: { width: 96, height: 96, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: brand.warmWhite },
  center: { textAlign: 'center' },
  body: { padding: space(3), paddingTop: space(1), gap: space(2.5), width: '100%', maxWidth: MAX_CONTENT, alignSelf: 'center' },
  sheet: { gap: space(1.5), padding: space(2), borderRadius: radius.card, backgroundColor: brand.warmWhite },
  peek: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), padding: space(2), borderRadius: radius.card, backgroundColor: brand.warmWhite },
  plans: { gap: space(1.5) },
  status: { gap: space(1), paddingVertical: space(2), alignItems: 'center' },
  plan: { borderRadius: radius.card, borderWidth: 2, borderColor: withAlpha(INK, 0.25), padding: space(2), gap: 2 },
  planPicked: { borderColor: INK, borderWidth: 3, backgroundColor: brand.warmWhite },
  planHead: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  radio: { width: 24, height: 24, borderRadius: radius.pill, borderWidth: 2, borderColor: withAlpha(INK, 0.4), alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: INK },
  radioDot: { width: 12, height: 12, borderRadius: radius.pill, backgroundColor: INK },
  footer: { paddingHorizontal: space(3), paddingTop: space(2.5), paddingBottom: space(2), backgroundColor: brand.sand, width: '100%', maxWidth: MAX_CONTENT, alignSelf: 'center' },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space(2), paddingBottom: space(2) },
});
