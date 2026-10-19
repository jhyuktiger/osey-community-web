import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { LOCALES } from '../src/i18n/locales.ts';

test('remembered language only resumes a clean root entry and never overrides a shared address or Back', async () => {
  const { preferredEntryHref } = await import('../src/i18n/language-preference.ts');
  for (const locale of LOCALES) {
    assert.equal(preferredEntryHref('/', locale, 'navigate', LOCALES), locale === 'ko' ? null : '/' + locale);
  }
  for (const value of [null, '', '//example.com', 'constructor', 'en?redirect=evil', 'EN']) {
    assert.equal(preferredEntryHref('/', value, 'navigate', LOCALES), null);
  }
  for (const url of ['/en', '/ja/academy/01', '/guides/node-basics', '/?q=node', '/#home-next-title']) {
    assert.equal(preferredEntryHref(url, 'es', 'navigate', LOCALES), null);
  }
  assert.equal(preferredEntryHref('/', 'es', 'back_forward', LOCALES), null);
});

test('pre-paint preference script uses the same safe root rules and tolerates unavailable storage', async () => {
  const { languagePreferenceBootstrap, LANGUAGE_PREFERENCE_KEY } = await import('../src/i18n/language-preference.ts');
  const run = (path: string, saved: unknown, type = 'navigate', blocked = false) => {
    const target: string[] = [];
    vm.runInNewContext(languagePreferenceBootstrap(), {
      location: { pathname: path, search: '', hash: '', replace: (url: string) => target.push(url) },
      performance: { getEntriesByType: () => [{ type }] },
      localStorage: { getItem: (key: string) => { assert.equal(key, LANGUAGE_PREFERENCE_KEY); if (blocked) throw Error('blocked'); return saved; } },
    });
    return target;
  };
  assert.deepEqual(run('/', 'id'), ['/id']);
  assert.deepEqual(run('/en/academy/01', 'id'), []);
  assert.deepEqual(run('/', 'id', 'back_forward'), []);
  assert.deepEqual(run('/', '//evil.example'), []);
  assert.deepEqual(run('/', 'id', 'navigate', true), []);
});
