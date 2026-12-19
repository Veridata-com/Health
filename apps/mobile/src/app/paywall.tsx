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
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GameIcon } from '@/components/GameIcon';
import { Icon } from '@/components/icons';
import { AccentSurface, Button, Label, MAX_CONTENT, TextLink } from '@/components/ui';
import { intlLocale, language, t } from '@/i18n';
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

/** Apple's standard licence, unless the build names its own terms. */
const TERMS_URL = process.env.EXPO_PUBLIC_TERMS_URL ?? 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';
const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL;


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
  const locale = intlLocale(language(), 'US');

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

            {!isPlus ? (
              <>
                <View accessibilityRole="radiogroup" style={styles.plans}>
                  <PlanCard
                    plan={yearly}
                    picked={picked === 'yearly'}
                    onPick={() => setPicked('yearly')}
                    title={saving > 0 ? `${t('plus.paywall.yearly')} · ${t('plus.paywall.save', { pct: saving })}` : t('plus.paywall.yearly')}
                    price={t('plus.paywall.perYear', { price: yearly.priceString })}
                    weekly={t('plus.paywall.perWeek', { price: money(weeklyPrice(yearly), yearly.currency, locale) })}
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
                <Label variant="caption" color={INK} style={styles.center}>
                  {/* The monthly card writes out its own intro terms. */}
                  {picked === 'yearly' ? t('plus.paywall.yearlyTerms', { price: yearly.priceString }) : t('plus.paywall.perMonth', { price: monthly.priceString })}
                </Label>
                {sellable && !hasStore ? (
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
              <TextLink label={t('plus.paywall.terms')} onPress={() => WebBrowser.openBrowserAsync(TERMS_URL)} />
              <TextLink
                label={t('plus.paywall.privacy')}
                onPress={() => (PRIVACY_URL ? WebBrowser.openBrowserAsync(PRIVACY_URL) : router.push('/onboarding/privacy' as Href))}
              />
            </View>
          </View>
        </ScrollView>
        {/* The one main action stays in view while the page scrolls, with room around it. */}
        {!isPlus ? (
          <SafeAreaView edges={['bottom']} style={styles.footer}>
            {sellable ? (
              <Button label={busy ? t('plus.paywall.busy') : hasStore ? t('plus.paywall.buy') : t('plus.paywall.devBuy')} disabled={busy} onPress={purchase} />
            ) : (
              <Label variant="body" color={INK} style={styles.center}>
                {t('plus.paywall.web')}
              </Label>
            )}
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
  plan: { borderRadius: radius.card, borderWidth: 2, borderColor: withAlpha(INK, 0.25), padding: space(2), gap: 2 },
  planPicked: { borderColor: INK, borderWidth: 3, backgroundColor: brand.warmWhite },
  planHead: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  radio: { width: 24, height: 24, borderRadius: radius.pill, borderWidth: 2, borderColor: withAlpha(INK, 0.4), alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: INK },
  radioDot: { width: 12, height: 12, borderRadius: radius.pill, backgroundColor: INK },
  footer: { paddingHorizontal: space(3), paddingTop: space(2.5), paddingBottom: space(2), backgroundColor: brand.sand, width: '100%', maxWidth: MAX_CONTENT, alignSelf: 'center' },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space(2), paddingBottom: space(2) },
});
