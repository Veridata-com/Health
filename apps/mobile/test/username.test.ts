/**
 * Usernames: the rules, the word filter, the suggestions and the step after
 * the quiz.
 */
import { describe, expect, it } from 'vitest';
import en from '../src/i18n/locales/en.json';
import nl from '../src/i18n/locales/nl.json';
import es from '../src/i18n/locales/es.json';
import { nextAfter } from '../src/profile/flow';
import { cleanUsername, isBlocked, suggestUsernames, themesFor, usernameProblem } from '../src/profile/username';
import type { SuggestionWords } from '../src/profile/username';

const wordsFrom = (table: typeof en): SuggestionWords =>
  Object.fromEntries(
    Object.entries(table.username.themes).map(([k, v]) => [k, { first: v.first.split(' '), second: v.second.split(' ') }]),
  ) as SuggestionWords;

describe('username rules', () => {
  it('accepts letters, accents, digits and underscores', () => {
    for (const ok of ['Mila', 'Zoë_88', 'Ölçer', 'abc', 'a'.repeat(20), 'Łukasz', '  Mila  ']) expect(usernameProblem(ok)).toBeNull();
  });
  it('trims and counts characters, not bytes', () => {
    expect(cleanUsername('  Mila ')).toBe('Mila');
    expect(usernameProblem('Zoë')).toBeNull();
    expect(usernameProblem('Zoë')).toBeNull();
  });
  it('names the problem', () => {
    expect(usernameProblem('ab')).toBe('short');
    expect(usernameProblem('   ab  ')).toBe('short');
    expect(usernameProblem('a'.repeat(21))).toBe('long');
    expect(usernameProblem('mila smit')).toBe('chars');
    expect(usernameProblem('mila-smit')).toBe('chars');
    expect(usernameProblem('mila!')).toBe('chars');
    expect(usernameProblem('FuckYou')).toBe('blocked');
  });
});

describe('word filter', () => {
  it('blocks swearing and slurs in English and Dutch', () => {
    for (const bad of ['fuck', 'SleepyShit', 'kanker', 'Klootzak99', 'tyfuslijer', 'Dick', 'big_dick', 'BigDick', 'ass', 'kut', 'Hoer', 'wankers']) {
      expect(isBlocked(bad), bad).toBe(true);
    }
  });
  it('blocks swearing and slurs in Spanish', () => {
    for (const bad of ['mierda', 'Pendejo22', 'cabrón', 'Maricón', 'gilipollas', 'Puta', 'big_puto', 'Verga', 'HijoDePuta', 'Culero_1']) {
      expect(isBlocked(bad), bad).toBe(true);
    }
  });
  it('sees through leetspeak, accents and repeated letters', () => {
    for (const bad of ['FUUUUCK', 'fuuuuck', 'sh1t', '5h1t', 'fück', 'kank3r', 'b1tch', 'D1ck', '455', 'cuuunt', 'k4nk3r_lol', 'f_u_c_k', 'N1ggaa']) {
      expect(isBlocked(bad), bad).toBe(true);
    }
  });
  it('lets innocent names through', () => {
    for (const ok of ['Cassandra', 'Dickens', 'Scunthorpe', 'Peacock', 'Cumberland', 'Assen', 'Catering', 'Hoera', 'Lulu', 'Pikachu', 'Niger', 'Nigel', 'Swanky', 'Shiitake', 'Yoshitaka', 'Classic', 'Mila', 'Therapist', 'Computadora', 'Zorro', 'Cono', 'Disputa', 'Película', 'Vergara']) {
      expect(isBlocked(ok), ok).toBe(false);
    }
  });
});

describe('suggestions', () => {
  const sleeper = { age: 34, sleepHours: 8, walkingDays: 5, fruitVeg: '>=5' };
  const words = wordsFrom(en);

  it('are three different names that pass the rules', () => {
    for (const table of [en, nl, es]) {
      for (let roll = 0; roll < 40; roll++) {
        const names = suggestUsernames(sleeper, wordsFrom(table as typeof en), roll);
        expect(names).toHaveLength(3);
        expect(new Set(names).size).toBe(3);
        for (const n of names) expect(usernameProblem(n), n).toBeNull();
      }
    }
  });
  it('stay the same for the same answers and change with the dice', () => {
    expect(suggestUsernames(sleeper, words)).toEqual(suggestUsernames({ ...sleeper }, words));
    expect(suggestUsernames(sleeper, words, 1)).not.toEqual(suggestUsernames(sleeper, words, 0));
  });
  it('follow the answers', () => {
    expect(themesFor(sleeper)).toEqual(['sleep', 'steps', 'greens']);
    expect(themesFor({ sleepHours: 5, walkingDays: 1 })).toEqual([]);
    const [first] = suggestUsernames({ sleepHours: 8 }, words);
    expect(words.sleep.first.some((w) => first?.startsWith(w))).toBe(true);
    for (const n of suggestUsernames({}, words)) expect(words.calm.first.some((w) => n.startsWith(w))).toBe(true);
  });
  it('use no blocked words', () => {
    for (const table of [en, nl, es]) {
      for (const theme of Object.values(wordsFrom(table as typeof en))) {
        for (const w of [...theme.first, ...theme.second]) expect(isBlocked(w), w).toBe(false);
      }
    }
  });
});

describe('the step after the quiz', () => {
  it('goes to support first when it applies, then the username, then computing', () => {
    expect(nextAfter('quiz', { needsSupport: true, hasName: false })).toBe('/support');
    expect(nextAfter('quiz', { needsSupport: true, hasName: true })).toBe('/support');
    expect(nextAfter('quiz', { needsSupport: false, hasName: false })).toBe('/username');
    expect(nextAfter('quiz', { needsSupport: false, hasName: true })).toBe('/computing');
    expect(nextAfter('support', { needsSupport: true, hasName: false })).toBe('/username');
    expect(nextAfter('support', { needsSupport: true, hasName: true })).toBe('/computing');
  });
});
