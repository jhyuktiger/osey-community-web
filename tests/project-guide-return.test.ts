import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { createElement, type ComponentType, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { translateData, translateSource } from '../scripts/localize-source.mjs';
import { languageHref, type SiteLocale } from '../src/i18n/locales.ts';
import { searchOriginDetail } from '../src/i18n/search-origin.ts';
const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '..');
async function fixture(locale: SiteLocale = 'ko', hydrated = true) {
  const swc = require('next/dist/build/swc'); await swc.loadBindings();
  const dictionary = locale === 'ko' ? {} : JSON.parse(readFileSync(path.join(root, `src/i18n/messages/${locale}.json`), 'utf8'));
  let search = new URLSearchParams(), rawSearch = ''; const cache = new Map<string, { exports: Record<string, unknown> }>();
  const load = (file: string): Record<string, unknown> => {
    if (file.endsWith('.css')) return {};
    if (cache.has(file)) return cache.get(file)!.exports;
    const body = readFileSync(path.join(root, file), 'utf8');
    if (file.endsWith('.json')) return (locale === 'ko' ? JSON.parse(body) : translateData(JSON.parse(body), locale, dictionary)) as Record<string, unknown>;
    const source = file.startsWith('src/i18n/') ? body : translateSource(body, { locale, file, dictionary });
    const { code } = swc.transformSync(source, { filename: file, jsc: { parser: { syntax: 'typescript', tsx: file.endsWith('.tsx') }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' }, module: { type: 'commonjs' } });
    const module = { exports: {} as Record<string, unknown> }; cache.set(file, module);
    vm.runInNewContext(code, { module, exports: module.exports, URL, URLSearchParams, window: { location: { get search() { return rawSearch; } } }, require: (id: string) => {
      if (id === 'react' && hydrated && file === 'src/components/guide-return-link.tsx') return { ...require(id), useSyncExternalStore: (_subscribe: unknown, snapshot: () => unknown) => snapshot() };
      if (id === 'next/navigation') return { useSearchParams: () => search, useRouter: () => ({ push() { throw new Error('SSR cannot navigate'); } }) };
      if (id === 'next/link' || id === '@/i18n/document-link') return { __esModule: true, default: ({ children, onNavigate, prefetch, ...props }: Record<string, unknown>) => createElement('a', props, children as ReactNode) };
      if (!id.startsWith('@/') && !id.startsWith('.')) return require(id);
      const target = id.startsWith('@/') ? `src/${id.slice(2)}` : path.posix.normalize(path.posix.join(path.posix.dirname(file), id));
      const resolved = [target, `${target}.ts`, `${target}.tsx`].find(candidate => existsSync(path.join(root, candidate)));
      assert.ok(resolved, `Resolve ${id}`); return load(resolved);
    } });
    return module.exports;
  };
  const ReturnLink = load('src/components/guide-return-link.tsx').GuideReturnLink as ComponentType<{ guideId: string; children: ReactNode }>;
  return { load, dictionary, render(query: string, guideId = 'stockfi-overview') { search = new URLSearchParams(query); rawSearch = query ? `?${query.replace(/^\?/, '')}` : ''; return renderToStaticMarkup(createElement(ReturnLink, { guideId, children: '자료실로 돌아가기' })); } };
}

test('StockFi explicit page return goes back to the declared Academy reading origin', async () => {
  const app = await fixture();
  const html = app.render('reading_origin=academy&reading_q=StockFi');
  assert.ok(html.includes('href="/academy?q=StockFi#stockfi-update"'));
  assert.ok(html.includes('Academy로 돌아가기'));
});


type Handoff = { href: string; kind: string } | null;
type ReturnHelpers = { projectGuideEntryHref: (id: string, current?: string) => string; getProjectGuideReturn: (id: string | undefined, search: string) => Handoff };
const guideId = 'stockfi-overview';
const locales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const;

test('the real seven-locale compiler keeps reading origins, list query/category and lesson parent query', async () => {
  for (const locale of locales) {
    const app = await fixture(locale), helpers = app.load('src/lib/project-guide-return.ts') as ReturnHelpers;
    const prefix = locale === 'ko' ? '' : `/${locale}`;
    const home = prefix || '/';
    const category = locale === 'ko' ? '사업 구상' : app.dictionary['사업 구상'];
    const query = '  스톡파이 &? # 😀  ';
    const list = `${prefix}/academy?${new URLSearchParams({ q: query, category })}`;
    const search = `${prefix}/search?${new URLSearchParams({ q: query, shown: '48' })}`;
    const searchReading = `${prefix}/academy/08?${new URLSearchParams({ from: search })}#stockfi-update`;
    for (const [current, expected, label] of [
      [home, `${home}#home-stockfi`, '홈으로 돌아가기'],
      [`${prefix}/about?private=excluded#roadmap`, `${prefix}/about#stockfi-update`, '프로젝트 소개로 돌아가기'],
      [list, `${list}#stockfi-update`, 'Academy로 돌아가기'],
      [`${prefix}/academy/08?${new URLSearchParams({ from: list, private: 'excluded' })}#video-08`, `${prefix}/academy/08?${new URLSearchParams({ from: list })}#stockfi-update`, '읽던 StockFi 안내로 돌아가기'],
      [`${prefix}/academy/08#stockfi-update`, `${prefix}/academy/08#stockfi-update`, '읽던 StockFi 안내로 돌아가기'],
      [searchReading, searchReading, '읽던 StockFi 안내로 돌아가기'],
    ]) {
      const href = helpers.projectGuideEntryHref(guideId, current);
      const url = new URL(href, 'https://osey.app');
      assert.equal(url.pathname, `${prefix}/guides/stockfi-overview`);
      const returned = helpers.getProjectGuideReturn(guideId, url.search);
      assert.equal(returned?.href, expected, `${locale}: ${current}`);
      if (current === searchReading) {
        const detail = new URL(returned!.href, 'https://osey.app');
        const restore = searchOriginDetail(detail.pathname, detail.search, detail.hash);
        assert.equal(restore?.target, search);
        assert.ok(restore?.resultIds.includes('search-page-result-lesson-08-stockfi-update'));
      }
      assert.ok(!href.includes('private') && !href.includes('excluded'));
      const html = app.render(url.search);
      assert.ok(html.includes(`href="${expected.replaceAll('&', '&amp;')}"`), `${locale}: actual return href`);
      assert.ok(html.includes(locale === 'ko' ? label : app.dictionary[label]), `${locale}: actual destination label`);
    }
  }
});

test('a language switch rebuilds the origin with current routes and canonical category IDs', async () => {
  const ko = await fixture(), source = ko.load('src/lib/project-guide-return.ts') as ReturnHelpers;
  const list = `/academy?${new URLSearchParams({ q: '미국주식', category: '사업 구상' })}`;
  const href = source.projectGuideEntryHref(guideId, `/academy/08?${new URLSearchParams({ from: list })}#stockfi-update`);
  const fromSearch = source.projectGuideEntryHref(guideId, '/academy/08?from=%2Fsearch%3Fq%3DStockFi%26shown%3D48#stockfi-update');
  const encoded = new URL(href, 'https://osey.app').search;
  assert.match(encoded, /reading_category=vision/);
  for (const locale of locales.filter(value => value !== 'ko')) {
    const app = await fixture(locale), helpers = app.load('src/lib/project-guide-return.ts') as ReturnHelpers;
    const localizedList = `/${locale}/academy?${new URLSearchParams({ q: '미국주식', category: app.dictionary['사업 구상'] })}`;
    assert.equal(helpers.getProjectGuideReturn(guideId, encoded)?.href, `/${locale}/academy/08?${new URLSearchParams({ from: localizedList })}#stockfi-update`);
    const translatedGuide = new URL(languageHref(fromSearch, locale), 'https://osey.app');
    const localizedSearch = `/${locale}/search?q=StockFi&shown=48`;
    assert.equal(helpers.getProjectGuideReturn(guideId, translatedGuide.search)?.href, `/${locale}/academy/08?${new URLSearchParams({ from: localizedSearch })}#stockfi-update`);
  }
});

test('unsupported or ambiguous handoffs cannot replace library and other guide returns', async () => {
  const app = await fixture(), helpers = app.load('src/lib/project-guide-return.ts') as ReturnHelpers;
  for (const query of [
    '', 'reading_origin=https://evil.test', 'reading_origin=//evil.test', 'reading_origin=academy/08',
    'reading_origin=academy&reading_origin=about', 'reading%5Forigin=academy', 'reading_origin=acad%65my',
    'reading_origin=academy&reading%5Forigin=about', 'reading_origin=academy&reading_q=a&reading_q=b',
    'reading_origin=academy&reading_q=%FF', 'reading_origin=academy&reading_q=%00',
    'reading_origin=academy&reading_q=' + 'x'.repeat(161), 'reading_origin=academy&reading_q=',
    'reading_origin=academy&reading_category=unknown', 'reading_origin=academy&reading_category=%76ision',
    'reading_origin=academy&reading_list=1', 'reading_origin=lesson-08&reading_list=01',
    'reading_origin=lesson-08&reading_list=%31', 'reading_origin=lesson-08&reading_q=StockFi',
    'reading_origin=about&reading_category=project', 'reading_origin=home&reading_q=StockFi',
    'reading_origin=academy&from=%2Fguides%3Fq%3Dnode',
    'reading_origin=academy&reading_search=%3Fq%3DStockFi',
    'reading_origin=lesson-08&reading_list=1&reading_search=%3Fq%3DStockFi',
    'reading_origin=lesson-08&reading_search=%3Fq%3DStockFi&reading_search=%3Fq%3DStockFi',
    'reading_origin=lesson-08&reading_search=%3Fq%3DStockFi%26shown%3D25',
    'reading_origin=lesson-08&reading_search=%2F%2Fevil.test%2Fsearch',
  ]) {
    assert.equal(helpers.getProjectGuideReturn(guideId, query), null, query);
    const html = app.render(query);
    assert.ok(!html.includes('data-project-guide-return'), query);
    assert.ok(html.includes('href="/guides'), query);
  }
  assert.equal(helpers.getProjectGuideReturn('node-basics', 'reading_origin=academy'), null);
  assert.ok(!app.render('reading_origin=academy', 'node-basics').includes('data-project-guide-return'));
  assert.ok(app.render('from=%2Fguides%3Fq%3Dnode%26view%3Dgrid', 'node-basics').includes('href="/guides?q=node&amp;view=grid"'));
});

test('only actual supported current pages generate a project origin, and SSR remains canonical', async () => {
  const app = await fixture(), helpers = app.load('src/lib/project-guide-return.ts') as ReturnHelpers;
  const canonical = '/guides/stockfi-overview';
  assert.equal(helpers.projectGuideEntryHref(guideId), canonical);
  for (const current of ['https://evil.test', '//evil.test/academy', '/academy/07', '/guides', '/academy/08/../../about', '/academy/%30%38', '/academy?%71=a&q=b', '/academy/08?from=https%3A%2F%2Fevil.test', '/academy/08?from=%2Fguides', '/academy/08?from=%2Facademy&from=%2Facademy', '/academy/08?from=%2Fen%2Fsearch', '/academy/08?from=%2Fsearch%3Fshown%3D25']) {
    assert.equal(helpers.projectGuideEntryHref(guideId, current), canonical, current);
  }
  assert.equal(helpers.projectGuideEntryHref('unknown', '/academy'), '/guides');
  const Entry = app.load('src/components/project-guide-link.tsx').ProjectGuideLink as ComponentType<{guideId:string;children:ReactNode}>;
  const html = renderToStaticMarkup(createElement(Entry, { guideId, children: 'StockFi' }));
  assert.ok(html.includes('href="/guides/stockfi-overview"'));
  assert.ok(html.includes('data-project-guide-entry'));
});


test('the actual server render remains a canonical guide-list fallback before raw URL validation', async () => {
  const app = await fixture('ko', false);
  const html = app.render('reading_origin=academy&reading_q=StockFi');
  assert.ok(html.includes('href="/guides"'));
  assert.ok(!html.includes('data-project-guide-return'));
});
