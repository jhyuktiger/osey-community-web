import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';
import { translateSource } from '../scripts/localize-source.mjs';
import { LOCALES, languageHref, type SiteLocale } from '../src/i18n/locales.ts';

type Model = typeof import('../src/lib/search-return.ts');
const require = createRequire(import.meta.url);
const aliases = ['#bitcoin-answer', '#bitcoin-continue'];
const slugs = [
  'money-and-trust', 'what-is-bitcoin', 'blocks-miners-and-nodes', 'wallets-and-keys',
  'transactions-and-fees', 'lightning-payments', 'risks-and-scams', 'reading-and-verifying',
];
const prefixFor = (locale: SiteLocale) => locale === 'ko' ? '' : `/${locale}`;
const swc = require('next/dist/build/swc');
await swc.loadBindings();
const localizedCode = new Map<SiteLocale, string>();
for (const locale of LOCALES) {
  const file = 'src/lib/search-return.ts';
  const source = translateSource(readFileSync(new URL('../src/lib/search-return.ts', import.meta.url), 'utf8'), { locale, file, dictionary: {} });
  localizedCode.set(locale, swc.transformSync(source, {
    filename: file, jsc: { parser: { syntax: 'typescript' }, target: 'es2022' }, module: { type: 'commonjs' },
  }).code);
}

function fixture(locale: SiteLocale) {
  const location = { pathname: `${prefixFor(locale)}/search`, search: '?q=bitcoin&shown=48', hash: '' };
  const browser = { location, history: { state: {}, replaceState(state: object) { this.state = state; } }, addEventListener() {} };
  const module = { exports: {} as Model };
  vm.runInNewContext(localizedCode.get(locale)!, {
    module, exports: module.exports, window: browser, URL, URLSearchParams,
    require: (id: string) => id.endsWith('search-origin.ts') ? require('../src/i18n/search-origin.ts') : id.endsWith('osey-game.ts') ? require('../src/i18n/osey-game.ts') : require(id),
  });
  return {
    model: module.exports,
    navigate(href: string) {
      const url = new URL(href, 'https://osey.app');
      location.pathname = url.pathname; location.search = url.search; location.hash = url.hash;
    },
  };
}

// Dropping an approved in-article hash, or preserving it as the result href,
// loses the actual search result identity and prevents explicit restoration.
test('Bitcoin in-article returns restore the canonical result in all seven generated locales', () => {
  for (const locale of LOCALES) for (const slug of slugs) for (const hash of aliases) {
    const prefix = prefixFor(locale);
    const pathname = `${prefix}/academy/bitcoin/${slug}`;
    const target = `${prefix}/search?q=bitcoin&shown=48`;
    const search = '?' + new URLSearchParams({ from: target });
    const href = `${pathname}${search}#bitcoin-summary`;
    const resultIds = [`search-page-result-btc-${slug}`, `search-page-result-btc-${slug}-reading`];
    const selected = { target, id: resultIds[0], href, scrollY: 1250, offset: 310 };
    const f = fixture(locale);
    assert.deepEqual(f.model.getSearchDetailReturn(pathname, search, hash), { target, href, resultIds }, `${locale}: ${slug}${hash}`);

    f.model.rememberSearchPosition(selected);
    f.navigate(`${pathname}${search}${hash}`);
    f.model.requestSearchDetailRestore(pathname, search, hash);
    f.navigate(target);
    assert.deepEqual(JSON.parse(JSON.stringify(f.model.takeSearchRestore(target, [{ id: selected.id, href }]))), selected, 'same-tab return keeps the original result coordinates');

    for (const id of resultIds) {
      const fresh = fixture(locale);
      fresh.navigate(`${pathname}${search}${hash}`);
      fresh.model.requestSearchDetailRestore(pathname, search, hash);
      fresh.navigate(target);
      assert.deepEqual(JSON.parse(JSON.stringify(fresh.model.takeSearchRestore(target, [{ id, href }]))), { target, id, href }, 'fresh return finds the matching canonical result action');
    }
    assert.equal(f.model.searchResultHref(`${pathname}${hash}`, target), `${pathname}${hash}`, 'aliases do not become new search result destinations');
  }
});

test('all 49 language pairs keep Bitcoin search context and the actual in-article anchor', () => {
  for (const source of LOCALES) for (const target of LOCALES) for (const hash of aliases) {
    const path = '/academy/bitcoin/money-and-trust';
    const from = `${prefixFor(source)}/search?q=bitcoin&shown=48`;
    const current = `${prefixFor(source)}${path}?${new URLSearchParams({ from })}${hash}`;
    const translated = new URL(languageHref(current, target), 'https://osey.app');
    assert.equal(translated.pathname, `${prefixFor(target)}${path}`);
    assert.equal(translated.searchParams.get('from'), `${prefixFor(target)}/search?q=bitcoin&shown=48`, `${source} → ${target}${hash}`);
    assert.equal(translated.hash, hash, 'language changes keep the visible reading position');
    assert.equal(languageHref(languageHref(current, target), source), current, 'round trip retains the exact original context');
    const f = fixture(target);
    assert.equal(f.model.getSearchDetailReturn(translated.pathname, translated.search, translated.hash)?.href, `${prefixFor(target)}${path}?${new URLSearchParams({ from: `${prefixFor(target)}/search?q=bitcoin&shown=48` })}#bitcoin-summary`);
  }
});

test('Bitcoin aliases do not admit unknown fragments, unpublished paths or malformed origins', () => {
  for (const locale of LOCALES) {
    const prefix = prefixFor(locale);
    const pathname = `${prefix}/academy/bitcoin/money-and-trust`;
    const target = `${prefix}/search?q=bitcoin&shown=48`;
    const search = '?' + new URLSearchParams({ from: target });
    const cases = [
      [pathname, search, ''], [pathname, search, '#bitcoin-unknown'],
      [pathname, search, '#bitcoin-answer-extra'], [pathname, search, '#Bitcoin-answer'],
      [pathname, search, '#bitcoin-answer%20'], [pathname, search, '#%62itcoin-answer'],
      [`${prefix}/academy/bitcoin/unpublished`, search, '#bitcoin-answer'],
      [`${pathname}/`, search, '#bitcoin-continue'],
      [`${prefix}/academy/bitcoin/topics/utxo-and-privacy`, search, '#bitcoin-answer'],
      [`${prefix}/academy/01`, search, '#bitcoin-continue'],
      [pathname, search.replace('?from=', '?%66rom='), '#bitcoin-answer'],
      [pathname, `${search}&${search.slice(1)}`, '#bitcoin-continue'],
      [pathname, `${search}&learning=bitcoin`, '#bitcoin-answer'],
      [pathname, '?' + new URLSearchParams({ from: `${prefixFor(locale === 'ko' ? 'en' : 'ko')}/search?q=bitcoin` }), '#bitcoin-answer'],
      [pathname, '?' + new URLSearchParams({ from: 'https://osey.app/search?q=bitcoin' }), '#bitcoin-continue'],
      [pathname, '?' + new URLSearchParams({ from: `${prefix}/search?q=a&q=b` }), '#bitcoin-answer'],
      [pathname, '?' + new URLSearchParams({ from: `${prefix}/search?shown=25` }), '#bitcoin-continue'],
    ];
    for (const [path, query, hash] of cases) {
      const current = `${path}${query}${hash}`;
      const f = fixture(locale);
      assert.equal(f.model.getSearchDetailReturn(path, query, hash), null, current);
      f.navigate(current);
      f.model.requestSearchDetailRestore(path, query, hash);
      f.navigate(target);
      assert.equal(f.model.takeSearchRestore(target, []), null, current);
      for (const language of LOCALES) assert.equal(new URL(languageHref(current, language), 'https://osey.app').searchParams.has('from'), false, `${current} → ${language}`);
    }
  }
});
