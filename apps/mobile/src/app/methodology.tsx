/**
 * Methodology, the medical disclaimer, and sources and licenses. Apple's
 * guideline 1.4.1 asks for the data and method behind health claims.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useRef } from 'react';
import type { ReactNode } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import type { ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Label, TextLink } from '@/components/ui';
import licenses from '@/data/licenses.json';
import { num, t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { FULL_RUNS } from '@/model/run';
import { colors, space } from '@/theme';

const STEPS = ['step1', 'step2', 'step3', 'step4', 'step5', 'step6', 'step7', 'step8'] as const;
const GRADES = ['A', 'B', 'C'] as const;
const DATA = [
  { key: 'eurostat', url: 'https://ec.europa.eu/eurostat/about-us/policies/copyright' },
  { key: 'ons', url: 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/' },
  { key: 'cdc', url: 'https://wonder.cdc.gov/datause.html' },
  { key: 'nchs', url: 'https://www.cdc.gov/nchs/products/life_tables.htm' },
  { key: 'ipaq', url: 'https://creativecommons.org/licenses/by/4.0/' },
  { key: 'phq', url: 'https://www.ncbi.nlm.nih.gov/books/NBK92248/' },
] as const;

export default function Methodology() {
  const { section } = useLocalSearchParams<{ section?: string }>();
  const scroll = useRef<ScrollViewInstance>(null);
  const jumped = useRef(false);
  const onY = (id: string, y: number) => {
    if (jumped.current || id !== section) return;
    jumped.current = true;
    scroll.current?.scrollTo({ y: Math.max(0, y - space(2)), animated: false });
  };
  const Section = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
    <View onLayout={(e) => onY(id, e.nativeEvent.layout.y)}>
      <Card>
        <Label variant="title">{title}</Label>
        {children}
      </Card>
    </View>
  );

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView ref={scroll} contentContainerStyle={styles.content}>
        <Label variant="display">{t('results.methodology')}</Label>
        <Section id="method" title={t('method.stepsTitle')}>
          {STEPS.map((s, i) => (
            <Label key={s} variant="body">{`${i + 1}. ${t(`method.${s}` as StringKey, { runs: num(FULL_RUNS) })}`}</Label>
          ))}
        </Section>
        <Section id="grades" title={t('method.gradesTitle')}>
          <Label variant="body">{t('method.bar')}</Label>
          {GRADES.map((g) => (
            <Label key={g} variant="body">{`${g}. ${t(`method.grade${g}` as StringKey)}`}</Label>
          ))}
        </Section>
        <Section id="limits" title={t('method.limitsTitle')}>
          <Label variant="body">{t('method.limit1')}</Label>
          <Label variant="body">{t('method.limit2')}</Label>
          <Label variant="body">{t('method.limit3')}</Label>
        </Section>
        <Section id="disclaimer" title={t('legal.disclaimerTitle')}>
          <Label variant="body">{t('legal.disclaimer')}</Label>
        </Section>
        <Section id="licenses" title={t('legal.licensesTitle')}>
          {DATA.map((d) => (
            <View key={d.key} style={{ gap: space(0.5) }}>
              <Label variant="body">{t(`legal.data.${d.key}` as StringKey)}</Label>
              <TextLink label={t('sources.open')} onPress={() => Linking.openURL(d.url)} />
            </View>
          ))}
          <Label variant="body">{t('legal.studies')}</Label>
          <Label variant="headline">{t('legal.openSource', { count: licenses.length })}</Label>
          {licenses.map((p) => (
            <Label key={`${p.name}@${p.version}`} variant="caption" color={colors.textSecondary}>
              {`${p.name} ${p.version}, ${p.license}`}
            </Label>
          ))}
        </Section>
      </ScrollView>
      <View style={styles.footer}>
        <Button label={t('common.back')} onPress={() => router.back()} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.base },
  content: { padding: space(3), gap: space(3) },
  footer: { paddingHorizontal: space(3), paddingBottom: space(2) },
});
