import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';
import { getActiveNavigationHref } from '../src/lib/header-active-navigation.ts';
import { foreignLocales, translateSource } from '../scripts/localize-source.mjs';

const hrefs = ['/', '/about', '/nodes', '/staking', '/academy', '/academy/bitcoin', '/guides', '/support', '/dashboard'];

// Returning the first prefix match would highlight Academy on Bitcoin pages.
test('Bitcoin hub lessons and sources select only the longest matching navigation route', () => {
  for (const pathname of ['/academy/bitcoin', '/academy/bitcoin/01', '/academy/bitcoin/sources', '/academy/bitcoin/']) {
    assert.equal(getActiveNavigationHref(pathname, hrefs, '/'), '/academy/bitcoin', pathname);
    assert.equal(getActiveNavigationHref(pathname, [...hrefs].reverse(), '/'), '/academy/bitcoin', pathname);
  }
  assert.equal(getActiveNavigationHref('/academy', hrefs, '/'), '/academy');
  assert.equal(getActiveNavigationHref('/academy/01', hrefs, '/'), '/academy');
});

// A plain startsWith would misclassify false route prefixes as section pages.
test('section matches require a slash boundary and Home matches only its own path', () => {
  for (const pathname of ['/academy-extra', '/nodes-extra', '/supporter', '/unknown']) {
    assert.equal(getActiveNavigationHref(pathname, hrefs, '/'), undefined, pathname);
  }
  assert.equal(getActiveNavigationHref('/academy/bitcoin-extra', hrefs, '/'), '/academy');
  assert.equal(getActiveNavigationHref('/', hrefs, '/'), '/');
  assert.equal(getActiveNavigationHref('/dashboard', hrefs, '/'), '/dashboard');
  assert.equal(getActiveNavigationHref('/dashboard/preview', hrefs, '/'), '/dashboard');
});

// The source compiler rewrites root path literals too, so the helper must use
// the supplied localized Home href rather than assuming every root is '/'.
test('generated locale navigation keeps nested routes exclusive without marking localized Home everywhere', () => {
  const source = readFileSync(new URL('../src/lib/header-active-navigation.ts', import.meta.url), 'utf8');
  const fixture = `${source}\nexport function activeFixture(pathname: string) {\n  const hrefs = ['/', '/about', '/academy', '/academy/bitcoin', '/guides', '/dashboard'];\n  return getActiveNavigationHref(pathname === '/share/osey' ? '/' : pathname, hrefs, '/');\n}`;
  for (const locale of ['ko', ...foreignLocales]) {
    const generated = translateSource(fixture, { locale, file: 'src/lib/header-active-navigation.ts' });
    const executable = stripTypeScriptTypes(generated).replace(/^export /gm, '');
    const active = new Function(`${executable}\nreturn activeFixture;`)() as (pathname: string) => string | undefined;
    const prefix = locale === 'ko' ? '' : `/${locale}`;
    const home = prefix || '/';
    assert.equal(active(home), home, locale);
    assert.equal(active(`${prefix}/share/osey`), home, locale);
    assert.equal(active(`${prefix}/academy/bitcoin/08`), `${prefix}/academy/bitcoin`, locale);
    assert.equal(active(`${prefix}/academy/bitcoin/sources`), `${prefix}/academy/bitcoin`, locale);
    assert.equal(active(`${prefix}/academy/08`), `${prefix}/academy`, locale);
    assert.equal(active(`${prefix}/academy-extra`), undefined, locale);
    assert.equal(active(`${prefix}/unknown`), undefined, locale);
    assert.equal(active(`${prefix}ish/academy`), undefined, locale);
  }
});
