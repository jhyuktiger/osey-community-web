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
import type { SiteLocale } from '../src/i18n/locales.ts';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));

async function fixture(locale: SiteLocale = 'ko') {
  const { loadBindings, transformSync } = require('next/dist/build/swc');
  await loadBindings();
  const dictionary = locale === 'ko' ? {} : JSON.parse(readFileSync(path.join(root, `src/i18n/messages/${locale}.json`), 'utf8'));
  const prefix = locale === 'ko' ? '' : `/${locale}`;
  let pathname = prefix || '/', mobileOpen = false, headerState = 0;
  const cache = new Map<string, Record<string, unknown>>();
  // Only unrelated feature/control regions are omitted. Header navigation,
  // Home's existing hero actions, and the new shortcut render production code.
  const unrelated: Record<string, string[]> = {
    'global-search.tsx': ['GlobalSearch'], 'theme-picker.tsx': ['ThemePicker'],
    'language-switcher.tsx': ['LanguageSwitcher'], 'site-help-library-link.tsx': ['SiteHelpLibraryLink'],
    'home-academy-feature.tsx': ['HomeAcademyFeature'], 'home-bitcoin-course-choice.tsx': ['HomeBitcoinCourseChoice'],
    'home-search.tsx': ['HomeSearch'], 'home-journey.tsx': ['HomeJourney', 'HomeJourneyWord'],
    'home-recent-learning.tsx': ['HomeRecentLearning'], 'academy-video-shortcuts.tsx': ['AcademyRecentVideoLink'],
    'latest-academy-video-link.tsx': ['LatestAcademyVideoLink'], 'presence-status.tsx': ['PresenceStatus'],
    'content-library-summary.tsx': ['ContentLibrarySummary'], 'published-video-list.tsx': ['PublishedVideoList'],
    'community-contact.tsx': ['CommunityContact'],
  };
  const load = (file: string): Record<string, unknown> => {
    if (file.endsWith('.css')) return { __esModule: true, default: new Proxy({}, { get: (_target, key) => String(key) }) };
    if (cache.has(file)) return cache.get(file)!;
    if (unrelated[path.basename(file)]) return Object.fromEntries(unrelated[path.basename(file)].map(name => [name, () => null]));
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
      if (id === 'next/navigation') return { usePathname: () => pathname, useSearchParams: () => new URLSearchParams(), useRouter: () => ({ push: () => { throw new Error('SSR cannot navigate'); } }) };
      if (id === 'next/link' || id === '@/i18n/document-link') return { __esModule: true, default: ({ children, prefetch, onNavigate, ...props }: Record<string, unknown>) => createElement('a', props, children as ReactNode) };
      if (id === 'next/image') return { __esModule: true, default: ({ priority, fill, ...props }: Record<string, unknown>) => createElement('img', props) };
      if (!id.startsWith('@/') && !id.startsWith('.')) return require(id);
      const target = id.startsWith('@/') ? path.join(root, 'src', id.slice(2)) : path.resolve(path.dirname(file), id);
      const resolved = [target, `${target}.tsx`, `${target}.ts`].find(candidate => existsSync(candidate));
      assert.ok(resolved, `Resolve ${id}`);
      return load(resolved);
    } });
    return module.exports;
  };
  const Header = load(path.join(root, 'src/components/header.tsx')).Header as ComponentType;
  const Home = load(path.join(root, 'src/app/page.tsx')).default as ComponentType;
  return {
    prefix,
    header(route: string, open = false) { pathname = prefix + route; mobileOpen = open; headerState = 0; return renderToStaticMarkup(createElement(Header)); },
    home() { pathname = prefix || '/'; return renderToStaticMarkup(createElement(Home)); },
  };
}

test('the existing desktop and mobile Project groups offer one canonical StockFi introduction each', async () => {
  const page = await fixture();
  const desktop = page.header('/');
  assert.equal((desktop.match(/href="\/guides\/stockfi-overview"/g) || []).length, 1);
  assert.match(desktop, /data-project-navigation="desktop"[\s\S]*?StockFi 소개/);
  const mobile = page.header('/', true);
  const group = mobile.match(/<details\b[^>]*data-project-navigation="mobile"[\s\S]*?<\/details>/)?.[0];
  assert.ok(group);
  assert.doesNotMatch(group.split('>')[0], /\sopen(?:\s|=|$)/, 'The five destinations start folded rather than filling the menu');
  assert.equal((group.match(/href="\/guides\/stockfi-overview"/g) || []).length, 1);
  assert.ok(group.includes('StockFi 소개'));
  for (const href of ['/start', '/about', '/nodes', '/staking']) assert.ok(group.includes(`href="${href}"`));
});

test('only the published StockFi guide selects its Project item, keeping other guides in the library', async () => {
  const page = await fixture();
  const stockfi = page.header('/guides/stockfi-overview');
  assert.match(stockfi, /data-project-navigation="desktop" data-project-active="true"/);
  assert.ok(stockfi.match(/<a\b[^>]*href="\/guides\/stockfi-overview"[^>]*>/)?.[0].includes('aria-current="page"'));
  assert.doesNotMatch(page.header('/guides/node-basics'), /data-project-active="true"/);
  assert.doesNotMatch(page.header('/guides/stockfi-overview-extra'), /data-project-active="true"/);
});

test('Home gains one compact reading shortcut after the existing primary hero actions', async () => {
  const page = await fixture();
  const html = page.home();
  const shortcut = html.match(/<div\b[^>]*id="home-stockfi"[\s\S]*?<\/div>/)?.[0];
  assert.ok(shortcut);
  assert.equal((html.match(/id="home-stockfi"/g) || []).length, 1);
  assert.ok(shortcut.includes('href="/guides/stockfi-overview"'));
  assert.ok(shortcut.includes('StockFi 소개'));
  assert.ok(html.includes('data-home-updates'), 'Reading shortcut belongs to the clearly named new-content group');
  assert.ok(html.indexOf('class="hero-actions"') < html.indexOf('id="home-stockfi"'));
  const primary = html.match(/<a\b[^>]*data-home-primary-learning[^>]*>[\s\S]*?<\/a>/)?.[0];
  assert.ok(primary, 'Fresh Home renders its primary learning action');
  assert.ok(primary?.includes('href="/academy/01?learning=overview#lesson-summary"') && primary.includes('입문 3편 시작'), 'Fresh Home keeps a direct introductory learning action');
  assert.ok(html.indexOf(primary) < html.indexOf('id="home-stockfi"'), 'StockFi remains after the actual primary learning action');
  assert.ok(html.includes('href="/about"') && html.includes('프로젝트 소개'));
});

test('all seven generated Home and menu shortcuts keep exactly one locale prefix', async () => {
  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const) {
    const page = await fixture(locale);
    const expected = `${page.prefix}/guides/stockfi-overview`;
    assert.ok(page.header('/guides/stockfi-overview').match(new RegExp(`<a\\b[^>]*href="${expected}"[^>]*>`))?.[0].includes('aria-current="page"'), locale);
    const html = page.home();
    const shortcut = html.match(/<div\b[^>]*id="home-stockfi"[\s\S]*?<\/div>/)?.[0];
    assert.ok(shortcut, locale);
    assert.ok(shortcut.includes(`href="${expected}"`), locale);
    if (locale !== 'ko') assert.doesNotMatch(shortcut, /[가-힣]/);
  }
});
