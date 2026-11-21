import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { renderToStaticMarkup } from 'react-dom/server';
import { translateData, translateSource } from '../scripts/localize-source.mjs';
import { bitcoinLessons, bitcoinResources, bitcoinCourseTitle } from '../src/data/bitcoin-academy.ts';
import { bitcoinAllSources, bitcoinStudyGuides, bitcoinStudyGroups } from '../src/data/bitcoin-study.ts';
import type { SiteLocale } from '../src/i18n/locales.ts';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));
const locales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const;
type Surface = 'starter' | 'topic' | 'catalogue';

async function renderSourceSurface(surface: Surface, locale: SiteLocale = 'ko', unknown = false, options: { slug?: string; unlinked?: boolean } = {}) {
  const { loadBindings, transformSync } = require('next/dist/build/swc');
  await loadBindings();
  const dictionary = locale === 'ko' ? {} : JSON.parse(readFileSync(path.join(root, `src/i18n/messages/${locale}.json`), 'utf8'));
  const translated = <T,>(value: T): T => locale === 'ko' ? value : translateData(value, locale, dictionary) as T;
  const resources = translated(bitcoinAllSources.map(source => unknown && source.id === 'bitcoin-whitepaper' ? { ...source, originalLanguage: undefined } : source));
  if (options.unlinked) resources.push({ ...resources[0], id: 'unlinked-reference' });
  const cache = new Map<string, Record<string, unknown>>();
  const load = (file: string): Record<string, unknown> => {
    if (file.endsWith('.css')) return { __esModule: true, default: new Proxy({}, { get: (_target, key) => String(key) }) };
    if (cache.has(file)) return cache.get(file)!;
    if (file.endsWith('/data/bitcoin-academy.ts')) return { bitcoinLessons: translated(bitcoinLessons), bitcoinResources: resources.filter(source => bitcoinResources.some(item => item.id === source.id)), bitcoinCourseTitle: translated(bitcoinCourseTitle) };
    if (file.endsWith('/data/bitcoin-study.ts')) return { bitcoinAllSources: resources, bitcoinStudyGuides: translated(bitcoinStudyGuides), bitcoinStudyGroups: translated(bitcoinStudyGroups), bitcoinStudySource: (id: string) => resources.find(source => source.id === id) };
    // Entry focus is exercised by its own behavior tests; this SSR fixture tests actual source markup.
    if (file.endsWith('/bitcoin-reading-entry.tsx')) return { BitcoinReadingEntry: () => null };
    const source = readFileSync(file, 'utf8');
    if (file.endsWith('.json')) return translated(JSON.parse(source));
    const relative = path.relative(root, file);
    const localizedSource = relative.startsWith('src/i18n/') ? source : translateSource(source, { locale, file: relative, dictionary });
    const { code } = transformSync(localizedSource, { filename: file, jsc: { parser: { syntax: 'typescript', tsx: file.endsWith('.tsx') }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' }, module: { type: 'commonjs' } });
    const module = { exports: {} as Record<string, unknown> };
    cache.set(file, module.exports);
    vm.runInNewContext(code, { URL, URLSearchParams, process, module, exports: module.exports, require: (id: string) => {
      if (!id.startsWith('@/') && !id.startsWith('.')) return require(id);
      const target = id.startsWith('@/') ? path.join(root, 'src', id.slice(2)) : path.resolve(path.dirname(file), id);
      const resolved = [target, `${target}.tsx`, `${target}.ts`].find(candidate => existsSync(candidate));
      assert.ok(resolved, id);
      return load(resolved);
    } });
    return module.exports;
  };
  const relative = surface === 'starter' ? '[slug]' : surface === 'topic' ? 'topics/[slug]' : 'resources';
  const Page = load(path.join(root, `src/app/academy/bitcoin/${relative}/page.tsx`)).default as (props: { params: Promise<{ slug: string }> }) => import('react').ReactNode | Promise<import('react').ReactNode>;
  return { html: renderToStaticMarkup(await Page({ params: Promise.resolve({ slug: options.slug ?? (surface === 'starter' ? 'money-and-trust' : 'reading-books-and-research') }) })), resources, dictionary };
}

test('starter, topic and catalogue disclose source language and purpose before opening the external link', async () => {
  for (const surface of ['starter', 'topic', 'catalogue'] as const) {
    const { html, resources } = await renderSourceSurface(surface);
    assert.ok(html.includes('data-media-language="en"'), surface);
    assert.ok(html.includes('원문: 영어'), surface);
    const sourceIds = surface === 'starter' ? bitcoinLessons[0].sourceIds : surface === 'topic' ? bitcoinStudyGuides.find(guide => guide.slug === 'reading-books-and-research')!.sourceIds : resources.map(source => source.id);
    for (const id of sourceIds) {
      const source = resources.find(item => item.id === id)!;
      assert.ok(html.includes(source.description), `${surface}: ${id} purpose`);
      assert.ok(html.includes(`href="${source.url.replaceAll('&', '&amp;')}"`), `${surface}: ${id} unchanged URL`);
    }
    if (surface !== 'starter') assert.ok(html.includes('data-media-language="ko-en"'), surface);
  }
});

test('basic reading fragments share the single visible article title and stage', async () => {
  for (const [index, lesson] of bitcoinLessons.entries()) {
    const { html } = await renderSourceSurface('starter', 'ko', false, { slug: lesson.slug });
    const titles = [...html.matchAll(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/gu)]
      .map(([, text]) => text.replace(/<[^>]*>/gu, ''));
    assert.equal(titles.filter(title => title === lesson.title).length, 1, `${lesson.id}: the visible article title is not repeated`);
    const stage = `${String(index + 1).padStart(2, '0')} / ${String(bitcoinLessons.length).padStart(2, '0')}`;
    assert.equal(html.split(stage).length - 1, 1, `${lesson.id}: the reading stage appears once`);
    const entry = html.match(/<header\b[^>]*id="bitcoin-summary"[^>]*>[\s\S]*?<\/header>/u)?.[0];
    assert.ok(entry, `${lesson.id}: the published summary fragment remains`);
    assert.match(entry, /aria-labelledby="bitcoin-answer"/u);
    assert.match(entry, /<h1\b[^>]*id="bitcoin-answer"[^>]*tabindex="-1"/u);
    assert.ok(entry.includes(lesson.summary), `${lesson.id}: the introductory explanation remains visible`);
    const sectionTitles = [...html.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gu)].map(([, title]) => title.replace(/<[^>]*>/gu, ''));
    for (const section of lesson.sections) assert.ok(sectionTitles.includes(section.heading), `${lesson.id}: section headings follow the sole H1 without skipping a level`);
  }
  for (const topic of bitcoinStudyGuides) {
    const { html } = await renderSourceSurface('topic', 'ko', false, { slug: topic.slug });
    assert.equal((html.match(/<h1\b/gu) || []).length, 1, topic.slug);
    assert.match(html, /<header[^>]*id="topic-summary"[^>]*aria-labelledby="topic-title"/u);
  }
});

test('all seven page languages retain the verified source language rather than relabelling the original', async () => {
  for (const locale of locales) {
    const { html } = await renderSourceSurface('topic', locale);
    assert.ok(html.includes('data-media-language="en"'), locale);
    assert.ok(html.includes('data-media-language="ko-en"'), locale);
    if (locale !== 'ko') assert.doesNotMatch(html, /[가-힣]/, locale);
  }
});

test('unverified source metadata has an explicit honest fallback in every source surface and locale', async () => {
  for (const locale of locales) for (const surface of ['starter', 'topic', 'catalogue'] as const) {
    const { html, dictionary } = await renderSourceSurface(surface, locale, true);
    const text = locale === 'ko' ? '원문 언어 확인 중' : dictionary['원문 언어 확인 중'];
    assert.ok(text && html.includes(text), `${locale}: ${surface}`);
    if (locale !== 'ko') assert.doesNotMatch(html, /[가-힣]/, `${locale}: ${surface}`);
  }
});

test('source cards offer real named explanations with folded multiple choices and no invented match', async () => {
  for (const locale of locales) {
    const { html } = await renderSourceSurface('catalogue', locale, false, { unlinked: true });
    const prefix = locale === 'ko' ? '' : `/${locale}`;
    const card = (id: string) => {
      const value = html.match(new RegExp(`<article\\b[^>]*\\bid="${id}"[^>]*>[\\s\\S]*?<\\/article>`))?.[0];
      assert.ok(value, id); return value;
    };
    const bip = card('bitcoin-hd-wallets');
    assert.ok(bip.includes(`href="${prefix}/academy/bitcoin/topics/custody-and-backups#topic-summary"`), locale);
    assert.ok(!bip.includes('<details'), 'One matching explanation remains a direct link');
    const starter = card('bitcoin-how-it-works');
    assert.ok(starter.includes(`href="${prefix}/academy/bitcoin/money-and-trust#bitcoin-summary"`));
    const multiple = card('bitcoin-whitepaper');
    assert.match(multiple, /<details(?:\s[^>]*)?>/);
    assert.doesNotMatch(multiple, /<details[^>]*\sopen(?:[\s=>])/);
    assert.ok(multiple.includes(`href="${prefix}/academy/bitcoin/money-and-trust#bitcoin-summary"`));
    assert.ok(multiple.includes(`href="${prefix}/academy/bitcoin/topics/money-history#topic-summary"`));
    assert.ok(!multiple.includes('/topics/custody-and-backups'));
    assert.doesNotMatch(card('unlinked-reference'), /<details|href="(?:\/[a-z-]+)?\/academy\/bitcoin/);
    if (locale !== 'ko') assert.doesNotMatch(html, /[가-힣]/, locale);
  }
});

test('only reviewed guides expose optional section evidence with language, date and precise locators', async () => {
  for (const locale of locales) for (const slug of ['custody-and-backups', 'energy-and-mining', 'policy-and-institutions']) {
    const { html } = await renderSourceSurface('topic', locale, false, { slug });
    const details = html.match(/<details\b[^>]*data-topic-evidence[^>]*>[\s\S]*?<\/details>/g) ?? [];
    assert.equal(details.length, 3, `${locale}: ${slug}`);
    for (const detail of details) {
      assert.doesNotMatch(detail, /^<details[^>]*\sopen(?:[\s=>])/);
      assert.ok(detail.includes('data-media-language="en"'));
      assert.ok(detail.includes('2026-11-01'));
      assert.match(detail, /target="_blank"/);
      assert.doesNotMatch(detail, /unavailable-link/);
    }
    if (locale !== 'ko') assert.doesNotMatch(html, /[가-힣]/, `${locale}: ${slug}`);
  }
  assert.ok(!(await renderSourceSurface('topic')).html.includes('data-topic-evidence'), 'Other guides do not acquire empty or unreviewed evidence controls');
});
