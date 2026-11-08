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
import { BITCOIN_PROGRESS_KEY, createBitcoinProgressStore } from '../src/lib/bitcoin-progress.ts';
import type { SiteLocale } from '../src/i18n/locales.ts';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));
const chapters = [
  ['btc-money-and-trust', 'money-and-trust', '돈의 기록과 신뢰'],
  ['btc-what-is-bitcoin', 'what-is-bitcoin', '비트코인의 기본 원리'],
  ['btc-blocks-miners-and-nodes', 'blocks-miners-and-nodes', '블록·채굴자·노드의 역할'],
  ['btc-wallets-and-keys', 'wallets-and-keys', '지갑과 개인키의 역할'],
  ['btc-transactions-and-fees', 'transactions-and-fees', '거래 기록과 수수료 확인'],
  ['btc-lightning-payments', 'lightning-payments', '라이트닝 결제의 구조와 조건'],
  ['btc-risks-and-scams', 'risks-and-scams', '손실 위험과 사기 예방'],
  ['btc-reading-and-verifying', 'reading-and-verifying', '자료를 읽고 직접 확인하는 법'],
] as const;
type OdysseyState = { lastVisitedId: string | null; readIds: string[]; context?: unknown };

async function homeFixture(locale: SiteLocale = 'ko', server = false) {
  const { loadBindings, transformSync } = require('next/dist/build/swc');
  await loadBindings();
  const dictionary = locale === 'ko' ? {} : JSON.parse(readFileSync(path.join(root, `src/i18n/messages/${locale}.json`), 'utf8'));
  let raw: string | null = null;
  let blocked = false;
  let odyssey: OdysseyState = { lastVisitedId: null, readIds: [] };
  const accessedKeys: string[] = [];
  const store = createBitcoinProgressStore(() => ({
    getItem: key => { accessedKeys.push(key); if (blocked) throw new Error('Storage blocked'); return raw; },
    setItem: () => { throw new Error('Rendering Home must not write progress'); },
  }));
  const cache = new Map<string, Record<string, unknown>>();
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
    // Client-state cases use the real store's normalized snapshot; server cases use the real hook.
    if (!server && file.endsWith('/bitcoin-use-progress.ts')) return { useBitcoinProgress: () => store.getSnapshot() };
    if (file.endsWith('/use-academy-resume.ts')) return { useAcademyResume: () => ({ ...odyssey, storageAvailable: true }) };
    if (file.endsWith('/use-reading-progress.ts')) return { useReadingProgress: () => ({ readIds: odyssey.readIds, storageAvailable: true }) };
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
      assert.ok(resolved, `Resolve real Home dependency ${id}`);
      return load(resolved);
    } });
    return module.exports;
  };
  const Home = load(path.join(root, 'src/app/page.tsx')).default as ComponentType;
  return (record: unknown = null, options: { blocked?: boolean; odyssey?: OdysseyState } = {}) => {
    raw = typeof record === 'string' ? record : record === null ? null : JSON.stringify(record);
    blocked = options.blocked ?? false;
    odyssey = options.odyssey ?? { lastVisitedId: null, readIds: [] };
    accessedKeys.length = 0;
    if (!server) store.refresh();
    const html = renderToStaticMarkup(createElement(Home));
    const choices = html.match(/<nav\b[^>]*data-home-course-choices[^>]*>[\s\S]*?<\/nav>/)?.[0];
    assert.ok(choices, 'Home retains its course-choice navigation');
    const bitcoin = choices.match(/<a\b[^>]*class="bitcoinChoice"[^>]*>[\s\S]*?<\/a>/)?.[0];
    assert.ok(bitcoin, 'The single existing Bitcoin link keeps its class');
    const feature = html.match(/<a\b[^>]*class="[^"]*hero-feature[^"]*"[^>]*>[\s\S]*?<\/a>/)?.[0];
    assert.ok(feature);
    return { bitcoin, choices, feature, accessedKeys: [...accessedKeys] };
  };
}

test('server HTML and fresh or blocked client state keep the original Bitcoin course entry', async () => {
  for (const server of [true, false]) {
    const render = await homeFixture('ko', server);
    for (const blocked of [true, false]) {
      const { bitcoin, choices, accessedKeys } = render(null, { blocked });
      assert.ok(bitcoin.includes('href="/academy/bitcoin"'));
      assert.ok(bitcoin.includes('돈·지갑·거래를 8편의 글로 배워요'));
      assert.equal((bitcoin.match(/<a\b/g) ?? []).length, 1);
      assert.equal((choices.match(/<a\b/g) ?? []).length, 2);
      assert.ok(bitcoin.includes('<strong>비트코인 기초</strong>'));
      assert.ok(bitcoin.includes('aria-hidden="true"'));
      assert.deepEqual(accessedKeys, server ? [] : [BITCOIN_PROGRESS_KEY]);
    }
  }
});

test('returning readers see the selected unread chapter title and reading destination', async () => {
  const render = await homeFixture();
  for (const [record, slug, title] of [
    [{ readIds: [], lastVisitedId: 'btc-wallets-and-keys' }, 'wallets-and-keys', '지갑과 개인키의 역할'],
    [{ readIds: ['btc-money-and-trust', 'btc-what-is-bitcoin'], lastVisitedId: 'btc-what-is-bitcoin' }, 'blocks-miners-and-nodes', '블록·채굴자·노드의 역할'],
    [{ readIds: ['btc-money-and-trust'], lastVisitedId: null }, 'what-is-bitcoin', '비트코인의 기본 원리'],
  ] as const) {
    const { bitcoin } = render(record);
    assert.ok(bitcoin.includes(`href="/academy/bitcoin/${slug}#bitcoin-summary"`));
    assert.ok(bitcoin.includes('이어 읽기'));
    assert.ok(bitcoin.includes(title));
    assert.ok(!bitcoin.includes('돈·지갑·거래를 8편의 글로 배워요'));
  }
});

test('completed readers continue into topic teaching with a matching visible label', async () => {
  const render = await homeFixture();
  const { bitcoin } = render({ readIds: chapters.map(([id]) => id), lastVisitedId: 'btc-reading-and-verifying' });
  assert.ok(bitcoin.includes('href="/academy/bitcoin#bitcoin-topic-list"'));
  assert.ok(bitcoin.includes('8편 읽음 · 주제별 더 배우기'));
  assert.ok(!bitcoin.includes('이어 읽기'));
});

test('invalid records fall back to the hub while mixed records use only a valid chapter', async () => {
  const render = await homeFixture();
  for (const record of [
    '{broken', [], { readIds: 'btc-money-and-trust', lastVisitedId: 1 },
    { readIds: ['01', 'javascript:alert(1)'], lastVisitedId: 'https://example.com' },
    { readIds: ['../../support'], lastVisitedId: '/academy/bitcoin/wallets-and-keys' },
  ]) {
    const { bitcoin } = render(record);
    assert.ok(bitcoin.includes('href="/academy/bitcoin"'));
    assert.ok(bitcoin.includes('돈·지갑·거래를 8편의 글로 배워요'));
  }
  const { bitcoin } = render({ readIds: ['01', 'btc-money-and-trust', 'btc-money-and-trust'], lastVisitedId: 'javascript:alert(1)' });
  assert.ok(bitcoin.includes('href="/academy/bitcoin/what-is-bitcoin#bitcoin-summary"'));
});

test('Bitcoin and ODYSSEY continuation selections remain independent on Home', async () => {
  const render = await homeFixture();
  const odyssey = { lastVisitedId: '01', readIds: ['01'], context: { id: '01', topic: 'overview' } };
  const record = { readIds: [], lastVisitedId: 'btc-wallets-and-keys' };
  const fresh = render();
  const bitcoinOnly = render(record);
  const both = render(record, { odyssey });
  assert.equal(fresh.feature, bitcoinOnly.feature);
  assert.equal(bitcoinOnly.bitcoin, both.bitcoin);
  assert.ok(both.feature.includes('href="/academy/02?learning=overview#lesson-summary"'));
  assert.deepEqual(both.accessedKeys, [BITCOIN_PROGRESS_KEY]);
});

test('all seven locales retain hub SSR, translated selected titles, and one locale prefix', async () => {
  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const) {
    const prefix = locale === 'ko' ? '' : `/${locale}`;
    const dictionary = locale === 'ko' ? {} : JSON.parse(readFileSync(path.join(root, `src/i18n/messages/${locale}.json`), 'utf8'));
    const renderServer = await homeFixture(locale, true);
    assert.ok(renderServer().bitcoin.includes(`href="${prefix}/academy/bitcoin"`), locale);
    const render = await homeFixture(locale);
    for (const [id, slug, title] of chapters) {
      const { bitcoin } = render({ readIds: [], lastVisitedId: id });
      assert.ok(bitcoin.includes(`href="${prefix}/academy/bitcoin/${slug}#bitcoin-summary"`), `${locale}: ${slug}`);
      assert.ok(bitcoin.includes(locale === 'ko' ? title : dictionary[title]), `${locale}: translated selected title`);
      if (locale !== 'ko') assert.doesNotMatch(bitcoin, /[가-힣]/, locale);
    }
    const completed = render({ readIds: chapters.map(([id]) => id), lastVisitedId: null }).bitcoin;
    assert.ok(completed.includes(`href="${prefix}/academy/bitcoin#bitcoin-topic-list"`), locale);
    if (locale !== 'ko') assert.doesNotMatch(completed, /[가-힣]/, locale);
  }
});
