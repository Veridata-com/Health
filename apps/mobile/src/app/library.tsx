/**
 * The sources library: every study row the app uses, searchable by study,
 * habit or cause.
 */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Linking, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Label, TextLink } from '@/components/ui';
import { causeText, exposureText, isModelFactor, SOURCE_ROWS, sexText } from '@/data/sources';
import type { SourceRow } from '@/data/sources';
import { num, t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { colors, radius, space } from '@/theme';
import { useMarkVisit } from '@/retention/useRetention';

const digits = (v: number) => (v >= 10 ? 1 : 2);
const shown = SOURCE_ROWS.filter((r) => r.usedInModel && r.rr !== null && isModelFactor(r.factor));

function searchText(r: SourceRow): string {
  return [r.citation, t(`factors.${r.factor}.name` as StringKey), causeText(r.cause), r.exposure, String(r.year ?? '')].join(' ').toLowerCase();
}

export default function Library() {
  useMarkVisit('sources');
  const [query, setQuery] = useState('');
  const index = useMemo(() => shown.map((r) => ({ r, text: searchText(r) })), []);
  const rows = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return index.filter(({ text }) => words.every((w) => text.includes(w))).map(({ r }) => r);
  }, [index, query]);

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Label variant="display">{t('library.title')}</Label>
        <TextInput
          value={query}
          onChangeText={setQuery}
          accessibilityLabel={t('library.search')}
          placeholder={t('library.search')}
          placeholderTextColor={colors.textTertiary}
          style={styles.input}
          autoCorrect={false}
        />
        <Label variant="caption" color={colors.textSecondary}>
          {t('library.count', { count: rows.length, total: shown.length })}
        </Label>
      </View>
      <FlatList
        data={rows}
        keyExtractor={(r) => r.id}
        contentContainerStyle={styles.list}
        renderItem={({ item: r }) => (
          <View style={styles.row}>
            <Label variant="caption" color={colors.textSecondary}>
              {`${t(`factors.${r.factor}.name` as StringKey)} · ${r.citation}`}
            </Label>
            <Label variant="body">{exposureText(r)}</Label>
            <Label variant="caption" color={colors.textSecondary}>
              {t('sources.who', { sex: sexText(r.sex), cause: causeText(r.cause) })}
            </Label>
            <Label variant="headline">{t('sources.rr', { rr: num(r.rr as number, digits(r.rr as number)) })}</Label>
            {r.low !== null && r.high !== null && r.ciLevel !== null ? (
              <Label variant="caption" color={colors.textSecondary}>
                {t('sources.interval', { ci: r.ciLevel, low: num(r.low, digits(r.low)), high: num(r.high, digits(r.high)) })}
              </Label>
            ) : null}
            <Label variant="caption" color={colors.textSecondary}>
              {`${t('sources.grade', { grade: r.grade })}. ${t('sources.where', { location: r.location })}`}
            </Label>
            <TextLink label={t('sources.open')} onPress={() => Linking.openURL(r.link)} />
          </View>
        )}
      />
      <View style={styles.footer}>
        <Button label={t('common.back')} onPress={() => router.back()} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.base },
  header: { padding: space(3), gap: space(1.5) },
  input: { minHeight: 48, borderRadius: radius.inner, backgroundColor: colors.surface1, color: colors.text, paddingHorizontal: space(2), fontSize: 17 },
  list: { paddingHorizontal: space(3), gap: space(2), paddingBottom: space(3) },
  row: { gap: space(0.5), padding: space(2), borderRadius: radius.inner, borderWidth: 1, borderColor: colors.hairline },
  footer: { paddingHorizontal: space(3), paddingBottom: space(2) },
});
