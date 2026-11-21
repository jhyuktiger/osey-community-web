import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { translateSource } from '../scripts/localize-source.mjs';
import type { SiteLocale } from '../src/i18n/locales.ts';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));
type Route = { pathname: string; search: string; suspended?: boolean };
type LessonPage = (props: { params: Promise<{ id: string }> }) => Promise<ReturnType<typeof createElement>>;

async function lessonFixture(locale: SiteLocale = 'ko') {
  const { loadBindings, transformSync } = require('next/dist/build/swc');
  await loadBindings();
  const dictionary = locale === 'ko' ? {} : JSON.parse(readFileSync(path.join(root, `src/i18n/messages/${locale}.json`), 'utf8'));
  const route: Route = { pathname: '/academy/05', search: '' };
  const cache = new Map<string, Record<string, unknown>>();
  const load = (file: string): Record<string, unknown> => {
    if (file.endsWith('.css')) return {};
    if (file.endsWith('.json')) return JSON.parse(readFileSync(file, 'utf8'));
    if (cache.has(file)) return cache.get(file)!;
    const relative = path.relative(root, file);
    const source = readFileSync(file, 'utf8');
    const translated = relative.startsWith('src/i18n/') ? source : translateSource(source, { locale, file: relative, dictionary });
    const { code } = transformSync(translated, {
      filename: file,
      jsc: { parser: { syntax: 'typescript', tsx: file.endsWith('.tsx') }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' },
      module: { type: 'commonjs' },
    });
    const module = { exports: {} as Record<string, unknown> };
    cache.set(file, module.exports);
    vm.runInNewContext(code, { URL, URLSearchParams, module, exports: module.exports, require: (id: string) => {
      // Only supply URL state; the page, stage, headings and navigation stay real.
      if (id === 'next/navigation') return {
        usePathname: () => route.pathname,
        useSearchParams: () => { if (route.suspended) throw new Promise(() => {}); return new URLSearchParams(route.search); },
        notFound: () => { throw new Error('Unexpected missing lesson'); },
      };
      if (!id.startsWith('@/') && !id.startsWith('.')) return require(id);
      const target = id.startsWith('@/') ? path.join(root, 'src', id.slice(2)) : path.resolve(path.dirname(file), id);
      const resolved = [target, `${target}.tsx`, `${target}.ts`].find(candidate => existsSync(candidate));
      assert.ok(resolved, `Resolve real lesson dependency ${id}`);
      return load(resolved);
    } });
    return module.exports;
  };
  const Page = load(path.join(root, 'src/app/academy/[id]/page.tsx')).default as LessonPage;
  return {
    async render(id: string, search = '', pathname = `${locale === 'ko' ? '' : `/${locale}`}/academy/${id}`, suspended = false) {
      Object.assign(route, { pathname, search, suspended });
      return renderToStaticMarkup(await Page({ params: Promise.resolve({ id }) }));
    },
  };
}

const text = (html: string) => html.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '');
const stage = (html: string) => html.match(/<p\b[^>]*data-lesson-entry-stage="overview"[^>]*>([\s\S]*?)<\/p>/)?.[1];
const reading = (html: string) => html.match(/data-reading-stage="overview"[^>]*>([\s\S]*?)<\/span><\/p>/)?.[1];
const navigation = (html: string) => html.match(/<nav\b[^>]*data-learning-path="overview"[^>]*>([\s\S]*?)<\/nav>/)?.[1];

// Leaving the full-library 05/08 above a selected three-step path must fail.
test('selected introductory pages render the same primary step at entry, reading and next action', async () => {
  const fixture = await lessonFixture();
  for (const [id, expected] of [['01', '입문 1/3'], ['02', '입문 2/3'], ['05', '입문 3/3']]) {
    const html = await fixture.render(id, 'learning=overview');
    assert.equal(text(stage(html) ?? ''), expected, `page entry ${id}`);
    assert.ok(text(reading(html) ?? '').includes(expected), `reading ${id}`);
    assert.ok(text(navigation(html) ?? '').includes(expected), `next-action ${id}`);
    assert.equal((html.match(/<h1\b/g) ?? []).length, 1, 'The title remains outside the suspended URL label');
    assert.ok(text(html).includes(`학습 가이드 ${id} / 08`), 'The original labeled library identity remains available');
  }
});

test('ordinary, malformed, duplicate, other-topic and other-locale entry contexts keep library identity', async () => {
  const fixture = await lessonFixture();
  for (const [id, query, pathname] of [
    ['05', '', '/academy/05'], ['05', 'learning=unknown', '/academy/05'],
    ['05', 'learning=overview&learning=overview', '/academy/05'],
    ['05', 'learning=overview&learning=nodes', '/academy/05'],
    ['05', 'learning=%ZZ', '/academy/05'], ['05', 'learning=nodes', '/academy/05'],
    ['05', 'learning=overview', '/en/academy/05'], ['03', 'learning=overview', '/academy/03'],
  ]) {
    const html = await fixture.render(id, query, pathname);
    assert.equal(stage(html), undefined, `${pathname}?${query}`);
    assert.ok(text(html).includes(`학습 가이드 ${id} / 08`));
    assert.equal((html.match(/<h1\b/g) ?? []).length, 1);
    if (query === 'learning=nodes') assert.ok(text(html).includes('3개 중 1번째'), 'Specialist progress retains its original label');
  }
});

test('all seven generated locale pages share introductory position without changing publication identity', async () => {
  for (const [locale, label] of [
    ['ko', '입문'], ['en', 'Introduction'], ['zh-CN', '入门'], ['ja', '入門'],
    ['es', 'Introducción'], ['id', 'Pengantar'], ['vi', 'Nhập môn'],
  ] as const) {
    const fixture = await lessonFixture(locale);
    for (const [id, index, episode] of [['01', '1', '01'], ['02', '2', '06'], ['05', '3', '02']]) {
      const html = await fixture.render(id, 'learning=overview');
      assert.equal(text(stage(html) ?? ''), `${label} ${index}/3`, locale);
      assert.ok(text(reading(html) ?? '').includes(`${label} ${index}/3`), locale);
      assert.ok(text(navigation(html) ?? '').includes(`${label} ${index}/3`), locale);
      assert.ok(text(html).includes(`EP.${episode}`), 'Published video identity is independent from the introductory step');
      if (locale !== 'ko') assert.doesNotMatch(text(stage(html) ?? ''), /[가-힣]/);
    }
    for (const query of ['', 'learning=overview&learning=overview', 'learning=overview%00', 'learning=nodes']) {
      const html = await fixture.render('05', query);
      assert.equal(stage(html), undefined, `${locale}: ${query}`);
      assert.equal(reading(html), undefined, `${locale}: ${query}`);
      assert.equal(navigation(html), undefined, `${locale}: ${query}`);
      assert.match(text(html), /05 \/ 08/, 'The original full-guide position remains labeled');
      assert.equal((html.match(/<h1\b/g) ?? []).length, 1);
    }
  }
});

test('the same page updates introductory labels when URL context changes and SSR fallback preserves its title and identity', async () => {
  const fixture = await lessonFixture();
  const ordinaryTitle = (await fixture.render('05')).match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1];
  for (const query of ['learning=overview', '', 'learning=nodes', 'learning=overview&learning=overview', 'learning=overview']) {
    const html = await fixture.render('05', query);
    assert.equal(stage(html) ? text(stage(html)!) : null, query === 'learning=overview' ? '입문 3/3' : null);
    assert.equal(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1], ordinaryTitle);
  }
  const html = await fixture.render('05', 'learning=overview', '/academy/05', true);
  assert.equal(stage(html), undefined, 'Suspended URL state cannot invent an introductory position');
  assert.ok(text(html).includes('학습 가이드 05 / 08'));
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1);
  assert.equal(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1], ordinaryTitle);
});

// An unprefixed or context-carrying destination would strand translated readers
// or keep them in the three-part path instead of opening the full curriculum.
test('only the final introductory step offers an unfiltered locale-specific full curriculum while retaining its checklist', async () => {
  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const) {
    const fixture = await lessonFixture(locale);
    const prefix = locale === 'ko' ? '' : `/${locale}`;
    const html = await fixture.render('05', 'learning=overview');
    const nav = navigation(html) ?? '';
    const more = nav.match(/<a\b[^>]*data-learning-path-more[^>]*>[\s\S]*?<\/a>/)?.[0];
    assert.ok(more, `${locale}: terminal overview offers further learning`);
    assert.ok(more.includes(`href="${prefix}/academy#curriculum-title"`), `${locale}: opens the full unfiltered curriculum`);
    assert.ok(nav.includes(`href="${prefix}/start#participation-checklist"`), `${locale}: retains the primary checklist action`);
    if (locale !== 'ko') assert.doesNotMatch(text(more), /[가-힣]/);
    for (const [id, query] of [['01', 'learning=overview'], ['02', 'learning=overview'], ['05', ''], ['05', 'learning=nodes']]) {
      assert.doesNotMatch(await fixture.render(id, query), /data-learning-path-more/, `${locale}: ${id}?${query}`);
    }
  }
});


test('video and reading continuations use distinct labels with their real destinations and one sequence note', async () => {
  const fixture = await lessonFixture();
  const html = await fixture.render('01');
  const readingNav = html.match(/<nav\b[^>]*class="lesson-pagination"[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? '';
  const videoNav = html.match(/<nav\b[^>]*data-footer-video-navigation="01"[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? '';
  assert.ok(readingNav.includes('href="/academy/02#lesson-summary"'), 'Reading continues to the OneAI guide');
  assert.ok(text(readingNav).includes('다음 읽을 글'));
  assert.ok(text(readingNav).includes('OneAI'));
  assert.ok(videoNav.includes('href="/academy/05#video-02"'), 'Published EP.02 remains the node video');
  assert.ok(text(videoNav).includes('다음 영상'));
  assert.ok(text(videoNav).includes('노드'));
  assert.doesNotMatch(text(readingNav), /다음 학습 가이드 · \d+/);
  assert.equal((html.match(/data-academy-sequence-note/g) ?? []).length, 1, 'Explain the two sequences only once where they meet');
  assert.ok(text(html).includes('영상은 공개 순서로, 글은 학습 순서로 이어집니다.'));

  const middle = await fixture.render('05');
  const middleReading = middle.match(/<nav\b[^>]*class="lesson-pagination"[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? '';
  assert.ok(text(middleReading).includes('이전 읽을 글'));
  assert.ok(text(middleReading).includes('다음 읽을 글'));
  assert.ok(middleReading.includes('href="/academy/04#lesson-summary"'));
  assert.ok(middleReading.includes('href="/academy/06#lesson-summary"'));
});
