/**
 * The last step before the result: choose a username. Three suggestions come
 * from the quiz answers, and the dice rolls new ones. With ?edit=1 the same
 * screen changes the name from Settings and goes back there.
 */
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Button, Label, Screen } from '@/components/ui';
import { t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { useLanguage } from '@/i18n/LanguageProvider';
import { saveUsername, useUsername } from '@/profile/useUsername';
import { suggestUsernames, usernameProblem } from '@/profile/username';
import type { SuggestionWords, Theme } from '@/profile/username';
import { useQuiz } from '@/quiz/store';
import { colors, fontFamily, jobs, radius, space, withAlpha } from '@/theme';

const THEMES: Theme[] = ['sleep', 'steps', 'greens', 'calm'];

/** The suggestion words in the current language. */
function suggestionWords(): SuggestionWords {
  const list = (key: string) => t(key as StringKey).split(' ');
  return Object.fromEntries(THEMES.map((th) => [th, { first: list(`username.themes.${th}.first`), second: list(`username.themes.${th}.second`) }])) as SuggestionWords;
}

export default function Username() {
  const edit = useLocalSearchParams<{ edit?: string }>().edit === '1';
  const { answers } = useQuiz();
  const { language } = useLanguage();
  const { name, loaded } = useUsername();
  const [typed, setTyped] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [blurred, setBlurred] = useState(false);
  const [roll, setRoll] = useState(0);
  const [saving, setSaving] = useState(false);
  // The language is a dependency because the suggestion words come from it.
  const suggestions = useMemo(() => suggestUsernames(answers, suggestionWords(), roll), [answers, roll, language]);

  // Someone who already has a name goes straight on; it was asked before.
  if (!edit && loaded && name && !saving) return <Redirect href="/computing" />;

  const value = typed ?? (edit ? (name ?? '') : '');
  const problem = value.trim() ? usernameProblem(value) : null;
  // "Too short" waits until the person leaves the field; the rest shows at once.
  const shown = problem && (problem !== 'short' || blurred) ? problem : null;
  const valid = value.trim() !== '' && problem === null;

  const submit = async () => {
    if (!valid || saving) return;
    setSaving(true);
    await saveUsername(value);
    if (edit) router.back();
    else router.replace('/computing');
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen
        chapter="you"
        footer={<Button job="primary" label={edit ? t('username.save') : t('username.continue')} disabled={!valid || saving} onPress={submit} />}
      >
        <View style={{ gap: space(1) }}>
          <Label variant="display">{edit ? t('username.editTitle') : t('username.title')}</Label>
          <Label variant="body" color={colors.textSecondary}>
            {edit ? t('username.editSubtitle') : t('username.subtitle')}
          </Label>
        </View>

        <View style={{ gap: space(1) }}>
          <TextInput
            accessibilityLabel={t('username.input')}
            placeholder={t('username.input')}
            placeholderTextColor={colors.textTertiary}
            value={value}
            onChangeText={setTyped}
            onFocus={() => setFocused(true)}
            onBlur={() => {
              setFocused(false);
              setBlurred(true);
            }}
            onSubmitEditing={submit}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            maxLength={40}
            returnKeyType="done"
            style={[styles.input, { borderColor: shown ? colors.risk : focused ? jobs.drops.fill : colors.hairline }]}
          />
          <Label variant="caption" color={shown ? colors.risk : colors.textSecondary} style={shown ? { fontWeight: '800' } : undefined}>
            {shown ? t(`username.errors.${shown}`) : t('username.rules')}
          </Label>
        </View>

        <View style={{ gap: space(1.5) }}>
          <Label variant="caption" color={colors.textSecondary} style={{ fontWeight: '800' }}>
            {t('username.suggestions')}
          </Label>
          <View style={styles.pills}>
            {suggestions.map((s) => (
              <Suggestion key={s} label={s} chosen={s === value.trim()} onPress={() => setTyped(s)} />
            ))}
            <Dice
              onPress={() => {
                Haptics.selectionAsync();
                setRoll((r) => r + 1);
              }}
            />
          </View>
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

function Suggestion({ label, chosen, onPress }: { label: string; chosen: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: chosen }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        chosen && { borderColor: jobs.drops.fill, backgroundColor: jobs.drops.tint },
        pressed && { transform: [{ translateY: 2 }], borderBottomWidth: 2 },
      ]}
    >
      <Label variant="headline" color={chosen ? jobs.drops.text : colors.text}>
        {label}
      </Label>
    </Pressable>
  );
}

/** A die face drawn from three pips, as the button that rolls new suggestions. */
function Dice({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('username.dice')}
      onPress={onPress}
      hitSlop={space(1)}
      style={({ pressed }) => [styles.dice, pressed && { transform: [{ translateY: 2 }], borderBottomWidth: 2 }]}
    >
      {(['flex-start', 'center', 'flex-end'] as const).map((at) => (
        <View key={at} style={[styles.pip, { alignSelf: at }]} />
      ))}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 64,
    borderRadius: radius.input,
    borderWidth: 2,
    paddingHorizontal: space(2),
    fontSize: 24,
    fontFamily: fontFamily(800),
    color: colors.text,
    backgroundColor: colors.base,
    // The border shows focus; the browser's own outline would cover it.
    outlineStyle: 'solid',
    outlineWidth: 0,
  },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space(1), alignItems: 'center' },
  pill: {
    borderRadius: radius.pill,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.hairline,
    paddingHorizontal: space(2),
    paddingVertical: space(1),
    backgroundColor: colors.base,
  },
  dice: {
    width: 48,
    height: 48,
    borderRadius: radius.inner,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: withAlpha(jobs.drops.fill, 0.5),
    backgroundColor: jobs.drops.tint,
    padding: space(1),
    justifyContent: 'space-between',
  },
  pip: { width: 8, height: 8, borderRadius: 4, backgroundColor: jobs.drops.fill },
});
