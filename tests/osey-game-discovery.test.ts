import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { createElement, type ComponentType, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { translateData, translateSource } from '../scripts/localize-source.mjs';
import { createSearchIndex, searchContent } from '../src/lib/global-search.ts';
import type { SiteLocale } from '../src/i18n/locales.ts';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));
const locales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const;

// The real views and navigation render here; only independent feature regions
// and browser-only control state are omitted from this server-render fixture.
async function fixture(locale: SiteLocale) {
  const { loadBindings, transformSync } = require('next/dist/build/swc');
  await loadBindings();
  const dictionary = locale === 'ko' ? {} : JSON.parse(readFileSync(path.join(root, `src/i18n/messages/${locale}.json`), 'utf8'));
  const prefix = locale === 'ko' ? '' : `/${locale}`;
  let pathname = prefix || '/', mobileOpen = false, headerState = 0;
  const cache = new Map<string, Record<string, unknown>>();
  const independent: Record<string, string[]> = {
    'global-search.tsx': ['GlobalSearch'], 'theme-picker.tsx': ['ThemePicker'],
    'language-switcher.tsx': ['LanguageSwitcher'], 'site-help-library-link.tsx': ['SiteHelpLibraryLink'],
    'home-academy-feature.tsx': ['HomeAcademyFeature'], 'home-bitcoin-course-choice.tsx': ['HomeBitcoinCourseChoice'],
    'home-search.tsx': ['HomeSearch'], 'home-journey.tsx': ['HomeJourney', 'HomeJourneyWord'],
    'home-recent-learning.tsx': ['HomeRecentLearning'], 'academy-video-shortcuts.tsx': ['AcademyRecentVideoLink'],
    'latest-academy-video-link.tsx': ['LatestAcademyVideoLink'], 'presence-status.tsx': ['PresenceStatus'],
    'content-library-summary.tsx': ['ContentLibrarySummary'], 'community-contact.tsx': ['CommunityContact'],
    'academy-library.tsx': ['AcademyLibrary'], 'academy-resume.tsx': ['AcademyResume'],
    'project-reading-update.tsx': ['ProjectReadingUpdate'], 'search-result-restore.tsx': ['SearchResultRestore'],
  };
  const load = (file: string): Record<string, unknown> => {
    if (file.endsWith('.css')) return { __esModule: true, default: new Proxy({}, { get: (_target, key) => String(key) }) };
    if (cache.has(file)) return cache.get(file)!;
    if (independent[path.basename(file)]) return Object.fromEntries(independent[path.basename(file)].map(name => [name, () => null]));
    if (path.basename(file) === 'published-video-list.tsx') return { PublishedVideoList: ({ id }: { id: string }) => createElement('div', { id }) };
    if (path.basename(file) === 'site-help-video.tsx') return { SiteHelpVideo: ({ children }: { children: ReactNode }) => children, SiteHelpVideoLauncher: () => null };
    const source = readFileSync(file, 'utf8');
    if (file.endsWith('.json')) return (locale === 'ko' ? JSON.parse(source) : translateData(JSON.parse(source), locale, dictionary)) as Record<string, unknown>;
    const relative = path.relative(root, file);
    const translated = relative.startsWith('src/i18n/') ? source : translateSource(source, { locale, file: relative, dictionary });
    const { code } = transformSync(translated, { filename: file,
      jsc: { parser: { syntax: 'typescript', tsx: file.endsWith('.tsx') }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' },
      module: { type: 'commonjs' },
    });
    const module = { exports: {} as Record<string, unknown> };
    cache.set(file, module.exports);
    vm.runInNewContext(code, { URL, URLSearchParams, process, module, exports: module.exports, require: (id: string) => {
      if (id === 'react' && relative === 'src/components/header.tsx') {
        const react = require(id);
        return { ...react, useState: (initial: unknown) => { const pair = react.useState(initial); return [headerState++ === 0 ? mobileOpen : pair[0], pair[1]]; } };
      }
      if (id === 'next/navigation') return { usePathname: () => pathname, useSearchParams: () => new URLSearchParams(), useRouter: () => ({ push: () => { throw new Error('Server rendering cannot navigate'); } }) };
      // Mark framework links so the test can distinguish full-document anchors.
      if (id === 'next/link') return { __esModule: true, default: ({ children, prefetch, onNavigate, ...props }: Record<string, unknown>) => createElement('a', { ...props, 'data-next-link': '' }, children as ReactNode) };
      if (id === 'next/image') return { __esModule: true, default: ({ priority, preload, fill, unoptimized, ...props }: Record<string, unknown>) => createElement('img', props) };
      if (!id.startsWith('@/') && !id.startsWith('.')) return require(id);
      const target = id.startsWith('@/') ? path.join(root, 'src', id.slice(2)) : path.resolve(path.dirname(file), id);
      const resolved = [target, `${target}.tsx`, `${target}.ts`].find(candidate => existsSync(candidate));
      assert.ok(resolved, `Resolve real game discovery dependency ${id}`);
      return load(resolved);
    } });
    return module.exports;
  };
  return {
    prefix,
    render(relative: string, name = 'default', props: Record<string, unknown> = {}) {
      const Component = load(path.join(root, relative))[name] as ComponentType<Record<string, unknown>>;
      return renderToStaticMarkup(createElement(Component, props));
    },
    header(open = false) { mobileOpen = open; headerState = 0; return this.render('src/components/header.tsx', 'Header'); },
    bindings: load,
  };
}

test('game search offers one standalone leisure destination without an Academy course identity', () => {
  const index = createSearchIndex({ guides: [], lessons: [], faqs: [] });
  for (const query of ['게임', '출항!오세이호', '세계 여행', 'game']) {
    const results = searchContent(index, query);
    assert.equal(results.filter(item => item.id === 'page-game').length, 1, query);
    const game = results.find(item => item.id === 'page-game')!;
    assert.equal(game.href, '/game?lang=ko');
    assert.equal(game.kind, '페이지');
    assert.equal(game.readingHref, undefined);
    assert.equal(game.videoHref, undefined);
    assert.equal(game.courseLabel, undefined);
  }
});

test('all seven generated menus and home shortcuts use native anchors and the matching game language', async () => {
  for (const locale of locales) {
    const page = await fixture(locale);
    const expected = `/game?lang=${locale === 'zh-CN' ? 'zh' : locale}`;
    for (const [open, count] of [[false, 1], [true, 2]] as const) {
      const menu = page.header(open);
      const links = menu.match(new RegExp(`<a\\b[^>]*href="${expected.replace('?', '\\?')}"[^>]*>[^<]*`, 'g')) || [];
      assert.equal(links.length, count, `${locale} menu`);
      for (const link of links) assert.doesNotMatch(link, /data-next-link|prefetch/);
      const desktop = menu.match(/<nav class="desktop-nav"[\s\S]*?<\/nav>/)?.[0] || '';
      assert.ok(desktop.indexOf(`${page.prefix}/guides`) < desktop.indexOf(expected));
      assert.ok(desktop.indexOf(expected) < desktop.indexOf(`${page.prefix}/support`));
    }
    const home = page.render('src/app/page.tsx');
    const game = home.match(/<a\b[^>]*data-osey-game-entry="hero"[\s\S]*?<\/a>/)?.[0];
    assert.ok(game, locale);
    assert.ok(game.includes(`href="${expected}"`), locale);
    assert.doesNotMatch(game, /data-next-link|<(?:img|video|audio|iframe)\b/);
    const actions = home.match(/<div class="hero-actions">[\s\S]*?<\/div>/)?.[0];
    assert.ok(actions?.includes(`href="${page.prefix}/academy/01?learning=overview#lesson-summary"`), locale);
    assert.equal((actions?.match(/data-home-primary-learning/g) || []).length, 1, `${locale}: the learning destination remains the primary action`);
    assert.ok(actions?.includes('href="#home-learning"'), locale);
    assert.doesNotMatch(actions!, /data-osey-game-entry="hero"/, 'The game cannot change the primary start/course row width');
    assert.equal((home.match(/data-osey-game-entry="hero"/g) || []).length, 1, locale);
    assert.ok(home.indexOf('data-home-content-panel') < home.indexOf('data-home-play'), locale);
    assert.ok(home.indexOf('id="home-stockfi"') < home.indexOf('data-osey-game-entry="hero"'), locale);
    assert.match(home, /<aside\b[^>]*data-home-play[\s\S]*data-osey-game-entry="hero"[\s\S]*<\/aside>/);
    if (locale !== 'ko') assert.doesNotMatch(game, /[가-힣]/);
  }
});

test('the Moonlight Beach shortcut follows the game and links directly to the beach in every locale', async () => {
  for (const locale of locales) {
    const page = await fixture(locale);
    const home = page.render('src/app/page.tsx');
    const entries = home.match(/<a\b[^>]*data-moonlight-entry="home"[\s\S]*?<\/a>/g) || [];
    assert.equal(entries.length, 1, locale);
    assert.match(entries[0], /href="\/sea"/);
    assert.doesNotMatch(entries[0], /data-next-link|prefetch/);
    assert.ok(home.indexOf('data-osey-game-entry="hero"') < home.indexOf(entries[0]), locale);
    assert.ok(home.indexOf('id="home-stockfi"') < home.indexOf(entries[0]), locale);
    assert.match(home, /<aside\b[^>]*data-home-play[\s\S]*data-moonlight-entry="home"[\s\S]*<\/aside>/);
    if (locale !== 'ko') assert.doesNotMatch(entries[0], /[가-힣]/);
  }
});

test('Academy game entry follows the published videos while leaving its learning content first', async () => {
  for (const locale of locales) {
    const page = await fixture(locale);
    const html = page.render('src/app/academy/page.tsx');
    const game = html.match(/<section\b[^>]*data-osey-game-entry="card"[\s\S]*?<\/section>/)?.[0];
    assert.ok(game, locale);
    assert.ok(html.indexOf('id="academy-published-videos"') < html.indexOf('data-osey-game-entry="card"'));
    assert.ok(html.indexOf('data-osey-game-entry="card"') < html.indexOf('academy-channel'));
    assert.doesNotMatch(game, /data-next-link|<(?:img|video|audio|iframe)\b/);
    if (locale !== 'ko') assert.doesNotMatch(game, /[가-힣]/);
  }
});

test('full search uses a native game result without appending the visitor search query', async () => {
  for (const locale of locales) {
    const page = await fixture(locale);
    const html = page.render('src/app/search/search-page-content.tsx', 'SearchPageContent', { query: 'game', ready: false });
    const game = html.match(/<a\b[^>]*id="search-page-result-page-game"[^>]*>/)?.[0];
    assert.ok(game, locale);
    assert.ok(game.includes(`href="/game?lang=${locale === 'zh-CN' ? 'zh' : locale}"`));
    assert.doesNotMatch(game, /data-next-link|from=|q=|prefetch/);
  }
});

test('full search uses the standalone Moonlight Beach anchor in every language', async () => {
  for (const locale of locales) {
    const page = await fixture(locale);
    const html = page.render('src/app/search/search-page-content.tsx', 'SearchPageContent', { query: 'Moonlight Beach', ready: false });
    const beach = html.match(/<a\b[^>]*id="search-page-result-page-moonlight"[^>]*>/)?.[0];
    assert.ok(beach, locale);
    assert.match(beach, /href="\/sea"/);
    assert.doesNotMatch(beach, /data-next-link|from=|q=|lang=|prefetch/);
  }
});

test('game destination validation accepts only canonical local language routes', async () => {
  const file = path.join(root, 'src/i18n/osey-game.ts');
  assert.ok(existsSync(file), 'The shared game contract exists');
  const page = await fixture('ko');
  const { isOseyGameHref } = page.bindings(file) as { isOseyGameHref: (href: string) => boolean };
  for (const lang of ['ko', 'en', 'zh', 'ja', 'es', 'id', 'vi']) assert.equal(isOseyGameHref(`/game?lang=${lang}`), true);
  for (const href of ['/game/', '/game?lang=zh-CN', '/game?lang=en&from=/search', '//evil.test/game?lang=en', 'https://evil.test/game?lang=en', '/en/game?lang=en', '/game?lang=en#x', '/game?lang=en\n']) assert.equal(isOseyGameHref(href), false, href);
});

test('site discovery preserves the original game title in each language', async () => {
  const page = await fixture('ko');
  const { oseyGameCopy } = page.bindings(path.join(root, 'src/i18n/osey-game.ts')) as { oseyGameCopy: (locale: SiteLocale) => { title: string } };
  const titles = ['출항! 오세이호', 'Set Sail! OSEY', '起航！OSEY号', '出航！オセイ号', '¡Zarpamos! OSEY', 'Berlayar! OSEY', 'Ra khơi! OSEY'];
  locales.forEach((locale, index) => assert.equal(oseyGameCopy(locale).title, titles[index], locale));
});
