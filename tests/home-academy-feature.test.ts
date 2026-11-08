import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { translateData, translateSource } from '../scripts/localize-source.mjs';
import type { SiteLocale } from '../src/i18n/locales.ts';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));
type State = { lastVisitedId: string | null; context?: unknown; readIds: string[]; storageAvailable?: boolean };

async function homeFixture(locale: SiteLocale = 'ko') {
  const { loadBindings, transformSync } = require('next/dist/build/swc');
  await loadBindings();
  const dictionary = locale === 'ko' ? {} : JSON.parse(readFileSync(path.join(root, `src/i18n/messages/${locale}.json`), 'utf8'));
  let state: State = { lastVisitedId: null, readIds: [] };
  const cache = new Map<string, Record<string, unknown>>();
  // These independent home regions do not select the reading destination.
  const independent: Record<string, string[]> = {
    'latest-academy-video-link.tsx': ['LatestAcademyVideoLink'],
    'home-search.tsx': ['HomeSearch'], 'home-journey.tsx': ['HomeJourney', 'HomeJourneyWord'],
    'academy-video-shortcuts.tsx': ['AcademyRecentVideoLink'], 'presence-status.tsx': ['PresenceStatus'],
    'content-library-summary.tsx': ['ContentLibrarySummary'], 'published-video-list.tsx': ['PublishedVideoList'],
    'community-contact.tsx': ['CommunityContact'],
    'site-help-video.tsx': ['SiteHelpVideo', 'SiteHelpVideoLauncher'],
  };
  const load = (file: string): Record<string, unknown> => {
    if (file.endsWith('.css')) return { __esModule: true, default: new Proxy({}, { get: (_target, key) => String(key) }) };
    if (cache.has(file)) return cache.get(file)!;
    if (file.endsWith('/use-academy-resume.ts')) return { useAcademyResume: () => ({ ...state, storageAvailable: state.storageAvailable !== false }) };
    if (file.endsWith('/use-reading-progress.ts')) return { useReadingProgress: () => ({ readIds: state.readIds, storageAvailable: state.storageAvailable !== false }) };
    if (path.basename(file) === 'site-help-video.tsx') return { SiteHelpVideo: ({ children }: { children: import('react').ReactNode }) => children, SiteHelpVideoLauncher: () => null };
    if (independent[path.basename(file)]) return Object.fromEntries(independent[path.basename(file)].map(name => [name, () => null]));
    const source = readFileSync(file, 'utf8');
    if (file.endsWith('.json')) return (locale === 'ko' ? JSON.parse(source) : translateData(JSON.parse(source), locale, dictionary)) as Record<string, unknown>;
    const relative = path.relative(root, file);
    const translated = relative.startsWith('src/i18n/') ? source : translateSource(source, { locale, file: relative, dictionary });
    const { code } = transformSync(translated, {
      filename: file,
      jsc: { parser: { syntax: 'typescript', tsx: file.endsWith('.tsx') }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' },
      module: { type: 'commonjs' },
    });
    const module = { exports: {} as Record<string, unknown> };
    cache.set(file, module.exports);
    vm.runInNewContext(code, { URL, URLSearchParams, process, module, exports: module.exports, require: (id: string) => {
      if (id === 'next/navigation') return { usePathname: () => locale === 'ko' ? '/' : `/${locale}`, useSearchParams: () => new URLSearchParams(), useRouter: () => ({ push: () => { throw new Error('SSR cannot navigate'); } }) };
      if (!id.startsWith('@/') && !id.startsWith('.')) return require(id);
      const target = id.startsWith('@/') ? path.join(root, 'src', id.slice(2)) : path.resolve(path.dirname(file), id);
      const resolved = [target, `${target}.tsx`, `${target}.ts`].find(candidate => existsSync(candidate));
      assert.ok(resolved, `Resolve real home reading dependency ${id}`);
      return load(resolved);
    } });
    return module.exports;
  };
  const Home = load(path.join(root, 'src/app/page.tsx')).default as ComponentType;
  return (next: State) => {
    state = next;
    const html = renderToStaticMarkup(createElement(Home));
    const feature = html.match(/<a\b[^>]*class="[^"]*hero-feature[^"]*"[^>]*>[\s\S]*?<\/a>/)?.[0];
    assert.ok(feature, 'The initial HTML contains the existing large Academy link');
    return { html, feature, recent: html.match(/<a\b[^>]*class="[^"]*home-recent-learning[^"]*"[^>]*>[\s\S]*?<\/a>/)?.[0] };
  };
}

test('the existing large home card and compact link agree on the selected introductory destination', async () => {
  const render = await homeFixture();
  for (const [lastVisitedId, readIds, target, step, episode] of [
    ['01', ['01'], '02', '2/3', '06'], ['02', ['01', '02'], '05', '3/3', '02'],
  ] as const) {
    const { feature, recent } = render({ lastVisitedId, readIds: [...readIds], context: { id: lastVisitedId, topic: 'overview' } });
    assert.ok(feature.includes(`href="/academy/${target}?learning=overview#lesson-summary"`));
    assert.ok(recent?.includes(`href="/academy/${target}?learning=overview#lesson-summary"`));
    assert.ok(feature.includes(`입문 ${step}`));
    assert.ok(feature.includes(`EP.${episode}`), 'Video identity follows the selected lesson rather than its path position');
  }
});

test('fresh and unavailable-storage home keep the original first lesson and portrait in server HTML', async () => {
  const render = await homeFixture();
  for (const storageAvailable of [true, false]) {
    const { feature, recent } = render({ lastVisitedId: null, readIds: [], storageAvailable });
    assert.ok(feature.includes('href="/academy/01?learning=overview#lesson-summary"'));
    assert.ok(feature.includes('오디세이, 어떤 프로젝트인가요?'));
    assert.ok(feature.includes('한 손을 펼쳐 학습을 안내하는 오세이'));
    assert.equal((feature.match(/<img\b/g) ?? []).length, 1);
    assert.equal(recent, undefined);
  }
  const inMemory = render({ lastVisitedId: '04', readIds: ['01'], storageAvailable: false });
  assert.ok(inMemory.feature.includes('href="/academy/04#lesson-summary"'));
  assert.ok(inMemory.recent?.includes('href="/academy/04#lesson-summary"'));
});

test('home guide and completion cards have accurate destinations without stale lesson video metadata', async () => {
  const render = await homeFixture();
  const guide = render({ lastVisitedId: '05', readIds: ['05'], context: { id: '05', topic: 'nodes' } });
  assert.ok(guide.feature.includes('href="/guides/node-basics?learning=nodes"'));
  assert.ok(guide.recent?.includes('href="/guides/node-basics?learning=nodes"'));
  assert.doesNotMatch(guide.feature, /data-home-video-episode|id="home-video-language"/);
  const completed = render({ lastVisitedId: '05', readIds: ['01', '02', '05'], context: { id: '05', topic: 'overview' } });
  assert.ok(completed.feature.includes('href="/start#participation-checklist"'));
  assert.ok(completed.recent?.includes('href="/start#participation-checklist"'));
  const allRead = render({ lastVisitedId: '08', readIds: ['01', '02', '03', '04', '05', '06', '07', '08'] });
  assert.ok(allRead.feature.includes('href="/academy"'));
  assert.ok(allRead.recent?.includes('href="/academy"'));
  assert.doesNotMatch(allRead.feature, /data-home-video-episode|id="home-video-language"/);
});

test('all seven generated homes keep native labels and exactly one locale prefix in selected links', async () => {
  for (const [locale, introductory] of [['ko', '입문'], ['en', 'Introduction'], ['zh-CN', '入门'], ['ja', '入門'], ['es', 'Introducción'], ['id', 'Pengantar'], ['vi', 'Nhập môn']] as const) {
    const render = await homeFixture(locale);
    const prefix = locale === 'ko' ? '' : `/${locale}`;
    const { feature, recent } = render({ lastVisitedId: '01', readIds: ['01'], context: { id: '01', topic: 'overview' } });
    assert.ok(feature.includes(`href="${prefix}/academy/02?learning=overview#lesson-summary"`), locale);
    assert.ok(recent?.includes(`href="${prefix}/academy/02?learning=overview#lesson-summary"`), locale);
    assert.ok(feature.includes(`${introductory} 2/3`), locale);
    if (locale !== 'ko') assert.doesNotMatch(feature, /[가-힣]/);
  }
});
