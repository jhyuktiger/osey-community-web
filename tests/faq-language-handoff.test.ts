import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { languageHref, LOCALES } from '../src/i18n/locales.ts';
import { faqGroupOrder } from '../src/data/faq-catalog.ts';
import { FAQ_BROWSE_STATE_KEY, parseFaqBrowseState } from '../src/lib/faq-browse-state.ts';

const api = await import('../src/i18n/faq-language-handoff.ts').catch(() => null);
const labels = (locale: string) => {
  const keys = ['전체', ...faqGroupOrder];
  if (locale === 'ko') return keys;
  const dictionary = JSON.parse(readFileSync(new URL(`../src/i18n/messages/${locale}.json`, import.meta.url), 'utf8'));
  return keys.map(key => dictionary[key]);
};
function storageFixture() {
  const values = new Map<string, string>();
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {
    sessionStorage: { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value), removeItem: (key: string) => values.delete(key) },
  } });
  return values;
}

test('FAQ language changes keep bounded browsing state in every language pair without changing a search return URL', () => {
  assert.ok(api);
  storageFixture();
  for (const source of LOCALES) for (const target of LOCALES.filter(locale => locale !== source)) {
    const current = `${source === 'ko' ? '' : '/' + source}/support?${new URLSearchParams({ from: `${source === 'ko' ? '' : '/' + source}/search?q=BOT&shown=48` })}#qa-node-benefit-start`;
    const destination = languageHref(current, target);
    for (const [index, category] of labels(source).entries()) {
      const state = { query: 'BOT', category, view: 'all', openIds: ['qa-node-benefit-start'], originId: null, hashId: 'qa-node-benefit-start' };
      api.rememberFaqLanguageHandoff(current, destination, { [FAQ_BROWSE_STATE_KEY]: state }, source, target, 1000);
      assert.deepEqual(api.takeFaqLanguageHandoff(destination, target, 2000), { ...state, category: labels(target)[index] });
      assert.equal(api.takeFaqLanguageHandoff(destination, target, 2000), null, 'one use only');
    }
  }
  delete (globalThis as { window?: unknown }).window;
});

test('same-language choices, unrelated destinations, expired records and malformed browser state never restore', () => {
  assert.ok(api);
  const values = storageFixture();
  const state = { [FAQ_BROWSE_STATE_KEY]: { query: '', category: '노드', view: 'featured', openIds: [], originId: null, hashId: null } };
  api.rememberFaqLanguageHandoff('/support', '/en/support', state, 'ko', 'en', 1000);
  api.discardFaqLanguageHandoff('/en/about');
  assert.equal(api.takeFaqLanguageHandoff('/en/support', 'en', 2000), null);
  api.rememberFaqLanguageHandoff('/support', '/en/support', state, 'ko', 'en', 1000);
  assert.equal(api.takeFaqLanguageHandoff('/en/support', 'en', 62000), null);
  for (const invalid of [null, {}, { query: 'x'.repeat(161), category: '노드' }, { query: 'BOT\u0000', category: '노드' }, { query: 'BOT', category: 'not published' }]) {
    api.rememberFaqLanguageHandoff('/support', '/en/support', { [FAQ_BROWSE_STATE_KEY]: invalid }, 'ko', 'en', 1000);
    assert.equal(api.takeFaqLanguageHandoff('/en/support', 'en', 2000), null);
  }
  api.rememberFaqLanguageHandoff('/support', '/support', state, 'ko', 'ko', 1000);
  assert.equal(values.size, 0);
  delete (globalThis as { window?: unknown }).window;
});

test('storage denial leaves language navigation usable and preserves existing FAQ parser validation', () => {
  assert.ok(api);
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { get sessionStorage() { throw new Error('Storage denied'); } } });
  assert.doesNotThrow(() => api.rememberFaqLanguageHandoff('/support', '/en/support', {}, 'ko', 'en'));
  assert.equal(api.takeFaqLanguageHandoff('/en/support', 'en'), null);
  assert.equal(parseFaqBrowseState({ query: 'BOT', category: '노드', view: 'all', openIds: ['not-published'], originId: 'not-published', hashId: null })?.openIds.length, 0);
  delete (globalThis as { window?: unknown }).window;
});
