import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { createElement, type ComponentType, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { SiteLocale } from '../src/i18n/locales.ts';
import { translateData, translateSource } from '../scripts/localize-source.mjs';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));
const componentFile = path.join(root, 'src/components/bot-computing-schedule-notice.tsx');
const sourceHref = '/sources/odyssey-notice-005-bot-distribution-global-2026-11-08.png';
const pendingCycles = '표 이후 집계·지급 주기는 본사 확인 후 안내합니다.';
const locales: SiteLocale[] = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'];
const expectedRows = [
  [null, '2026-11-15', '2026-11-16', '2026-11-17'],
  ['2026-11-16', '2026-11-20', '2026-11-21', '2026-11-22'],
  ['2026-11-21', '2026-11-25', '2026-11-26', '2026-11-27'],
  ['2026-11-26', '2026-11-30', '2026-12-01', '2026-12-02'],
  ['2026-12-01', '2026-12-05', '2026-12-06', '2026-12-07'],
  ['2026-12-06', '2026-12-10', '2026-12-11', '2026-12-12'],
] as const;

async function fixture(locale: SiteLocale = 'ko') {
  assert.ok(existsSync(componentFile), 'the BOT schedule notice can be rendered by public pages');
  const { loadBindings, transformSync } = require('next/dist/build/swc');
  await loadBindings();
  const cache = new Map<string, Record<string, unknown>>();
  const dictionary = locale === 'ko' ? {} : JSON.parse(readFileSync(path.join(root, `src/i18n/messages/${locale}.json`), 'utf8'));
  const load = (file: string): Record<string, unknown> => {
    if (file.endsWith('.css')) return { __esModule: true, default: new Proxy({}, { get: (_target, key) => String(key) }) };
    if (cache.has(file)) return cache.get(file)!;
    const original = readFileSync(file, 'utf8');
    const authored = !file.startsWith(path.join(root, 'src/i18n/'));
    if (file.endsWith('.json')) return (locale === 'ko' ? JSON.parse(original) : translateData(JSON.parse(original), locale, dictionary)) as Record<string, unknown>;
    const source = locale !== 'ko' && authored ? translateSource(original, { locale, file: path.relative(root, file), dictionary }) : original;
    const { code } = transformSync(source, {
      filename: file,
      jsc: { parser: { syntax: 'typescript', tsx: file.endsWith('.tsx') }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' },
      module: { type: 'commonjs' },
    });
    const module = { exports: {} as Record<string, unknown> };
    cache.set(file, module.exports);
    vm.runInNewContext(code, { process, URL, URLSearchParams, module, exports: module.exports, require: (id: string) => {
      if (id === 'next/navigation') return { usePathname: () => '/nodes', useSearchParams: () => new URLSearchParams(), useRouter: () => ({ push: () => { throw new Error('SSR cannot initiate navigation'); } }) };
      if (!id.startsWith('@/') && !id.startsWith('.')) return require(id);
      const target = id.startsWith('@/') ? path.join(root, 'src', id.slice(2)) : path.resolve(path.dirname(file), id);
      const resolved = [target, `${target}.tsx`, `${target}.ts`, `${target}.json`].find(candidate => existsSync(candidate));
      assert.ok(resolved, `Resolve real dependency ${id}`);
      return load(resolved);
    } });
    return module.exports;
  };
  return load;
}

type NoticeProps = { locale: SiteLocale; id?: string; compact?: boolean; foldSchedule?: boolean };

// A shifted cutoff, missing row, or payout substituted for rewards would misstate the source.
test('seven-language schedule renders the six supplied rows and revised original source', async () => {
  const load = await fixture();
  const Notice = load(componentFile).BotComputingScheduleNotice as ComponentType<NoticeProps>;
  for (const locale of locales) {
    const html = renderToStaticMarkup(createElement(Notice, { locale }));
    const rows = [...html.matchAll(/<tr\b[^>]*data-subscription-end[^>]*>[\s\S]*?<\/tr>/gu)];
    assert.equal(rows.length, 6, locale);
    for (let index = 0; index < expectedRows.length; index++) {
      const [start, end, distributed, rewards] = expectedRows[index];
      const row = rows[index][0];
      if (start) assert.ok(row.includes(`data-subscription-start="${start}"`), `${locale}: subscription start`);
      else assert.doesNotMatch(row, /data-subscription-start/u, `${locale}: no invented first start date`);
      assert.ok(row.includes(`data-subscription-end="${end}"`), `${locale}: subscription end`);
      assert.ok(row.includes(`data-distributed-at="${distributed}"`), `${locale}: distribution`);
      assert.ok(row.includes(`data-rewards-from="${rewards}"`), `${locale}: rewards`);
      assert.match(row, new RegExp(`<td[^>]*data-bot-distribution[^>]*>[\\s\\S]*?<time dateTime="${distributed}"`, 'u'));
      assert.match(row, new RegExp(`<td[^>]*data-bot-rewards[^>]*>[\\s\\S]*?<time dateTime="${rewards}"`, 'u'));
    }
    assert.match(html, /dateTime="2026-11-08"/u, `${locale}: publication date is explicit`);
    assert.match(html, /ODYSSEY\[2026\]005/u, `${locale}: document identity`);
    assert.match(html, /<caption[^>]*>[\s\S]*?2026/u, `${locale}: dates have an explicit year`);
    const source = html.match(/<a\b[^>]*data-bot-schedule-source[^>]*>[\s\S]*?<\/a>/u)?.[0] ?? '';
    assert.ok(source.includes(`href="${sourceHref}"`), `${locale}: supplied image`);
    assert.match(source, /target="_blank"/u);
    assert.match(html, /data-media-language="ko"/u);
    assert.match(html, /PNG/u);
    assert.doesNotMatch(html, /25%|20%|2026-11-01/u, `${locale}: benefit-rate history stays in its own notice`);
    assert.doesNotMatch(html, /2026-12-(?:1[3-9]|2\d|3[01])/u, `${locale}: no extrapolated dates`);
    if (locale === 'ko') assert.match(rows[0][0], /11월 15일<\/time>\s*까지/u);
    else assert.doesNotMatch(html.replace(/<[^>]*>/gu, ''), /[가-힣]/u, locale);
  }
});

// A link to the older image cannot substantiate the latest inclusive cutoff.
test('the supplied November 16 text is independently inspectable beside the earlier image in every schedule mode and language', async () => {
  const load = await fixture();
  const Notice = load(componentFile).BotComputingScheduleNotice as ComponentType<NoticeProps>;
  for (const locale of locales) {
    for (const mode of [{}, { compact: true }, { foldSchedule: true }]) {
      const html = renderToStaticMarkup(createElement(Notice, { locale, ...mode }));
      const excerpt = html.match(/<details\b[^>]*data-bot-provided-notice[^>]*>[\s\S]*?<\/details>/u)?.[0] ?? '';
      assert.ok(excerpt, `${locale}: supplied text remains accessible in ${JSON.stringify(mode)}`);
      assert.equal((excerpt.match(/data-bot-provided-fact=/gu) ?? []).length, 4);
      for (const date of ['2026-11-15', '2026-11-16', '2026-11-17']) assert.ok(excerpt.includes(`dateTime="${date}"`), locale);
      assert.match(excerpt, /data-bot-provided-provenance/u, locale);
      assert.match(excerpt, /data-bot-account-unverified/u, locale);
      assert.match(excerpt, /ODYSSEY DAPP/u, locale);
      assert.doesNotMatch(excerpt, /<a\b|<img\b/u, 'supplied text must not invent a publisher URL or image');
      assert.ok(html.includes(`href="${sourceHref}"`), `${locale}: older image remains separately available`);
      if (locale === 'ko') {
        assert.match(excerpt, /제공받은 공지/u);
        assert.match(excerpt, /ODYSSEY 글로벌 운영부/u);
        assert.match(excerpt, /공개 원문 주소·이미지는 확보하지 못했습니다/u);
        assert.match(excerpt, /개인별 실제 지급을 확인한 것은 아닙니다/u);
      } else assert.doesNotMatch(excerpt.replace(/<[^>]*>/gu, ''), /[가-힣]/u, locale);
    }
  }
});

// Older policy explanations and a general homepage must not look like current answers.
test('five participation records keep current applicability and confirmation pending while separating their sources in all seven languages', async () => {
  for (const locale of locales) {
    const load = await fixture(locale);
    const Start = load(path.join(root, 'src/app/start/page.tsx')).default as ComponentType;
    const html = renderToStaticMarkup(createElement(Start));
    const rows = [...html.matchAll(/<li\b[^>]*data-checklist-item="([^"]+)"[^>]*>[\s\S]*?<\/li>/gu)];
    assert.deepEqual(rows.map(row => row[1]), ['address', 'network', 'referrer', 'subscription', 'withdrawal']);
    assert.equal((html.match(/data-checklist-guide-action=/gu) ?? []).length, 6, locale);
    for (const [, id] of rows) {
      const row = rows.find(candidate => candidate[1] === id)![0];
      assert.match(row, /data-checklist-evidence-status="pending"/u, `${locale}/${id}`);
      for (const field of ['applicability', 'confirmed-at', 'historical-source']) assert.ok(row.includes(`data-checklist-${field}`), `${locale}/${id}/${field}`);
      assert.doesNotMatch(row, /https:\/\//u, `${locale}/${id}: no unverified transaction or contact link`);
      assert.doesNotMatch(row, /<time\b/u, `${locale}/${id}: do not invent a current verification date`);
      if (locale !== 'ko') assert.doesNotMatch(row.replace(/<[^>]*>/gu, ''), /[가-힣]/u, locale);
    }
    assert.equal((html.match(/href="https:\/\/www\.odyssey\.site\/"/gu) ?? []).length, 1, `${locale}: one shared general homepage remains available`);
  }
});

test('Korean schedule reflects the first batch update and defers the unconfirmed cadence', async () => {
  const load = await fixture();
  const Notice = load(componentFile).BotComputingScheduleNotice as ComponentType<NoticeProps>;
  for (const props of [{}, { compact: true }, { foldSchedule: true }]) {
    const html = renderToStaticMarkup(createElement(Notice, { locale: 'ko', ...props }));
    const text = html.replace(/<[^>]*>/gu, '');
    for (const label of ['노드 청약 기간', 'BOT 컴퓨팅 파워 지급일', 'BOT 보상 시작일']) assert.ok(text.includes(label), label);
    assert.match(text, /11월 15일\s*까지/u);
    assert.doesNotMatch(text, /11월 15일\s*이전|첫 구간에 포함되는지는 본사 확인 중/u);
    assert.doesNotMatch(text, /(?:5일\s*단위|매\s*5일|5일마다|매주\s*(?:5일|월요일)|매\s*월요일)/u, 'no promised five-day or Monday recurrence');
    if (!('compact' in props)) assert.ok(text.includes(pendingCycles), 'the public note defers confirmation until headquarters clarifies');
  }
});

// A compact entry must send the visitor to the complete schedule in their language.
test('compact summaries keep first dates visible and link to the localized canonical schedule', async () => {
  const load = await fixture();
  const Notice = load(componentFile).BotComputingScheduleNotice as ComponentType<NoticeProps>;
  for (const locale of locales) {
    const html = renderToStaticMarkup(createElement(Notice, { locale, compact: true }));
    assert.doesNotMatch(html, /<table/u);
    for (const date of ['2026-11-15', '2026-11-16', '2026-11-17']) assert.ok(html.includes(`dateTime="${date}"`), locale);
    assert.ok(html.includes(`href="${locale === 'ko' ? '' : `/${locale}`}/nodes#bot-computing-schedule"`), locale);
    assert.match(html, /data-bot-schedule-source/u);
  }
});

test('the November 16 update confirms the cutoff and explains the DApp account check in all seven languages', async () => {
  const load = await fixture();
  const Notice = load(componentFile).BotComputingScheduleNotice as ComponentType<NoticeProps>;
  const confirmation = {
    ko: /11월 15일까지.*청약을 마친.*1차 지급 대상/u,
    en: /by Nov 15.*first allocation/u,
    'zh-CN': /11月15日（含）.*首批/u,
    ja: /11月15日までに.*初回/u,
    es: /hasta el 15 de nov.*primera asignación/u,
    id: /hingga 15 Nov.*alokasi pertama/u,
    vi: /đến hết ngày 15\/11.*đợt cấp đầu tiên/u,
  };
  for (const locale of locales) {
    for (const props of [{}, { compact: true }, { foldSchedule: true }]) {
      const html = renderToStaticMarkup(createElement(Notice, { locale, ...props }));
      const note = html.match(/<p[^>]*id="bot-computing-schedule-first-period-note"[^>]*>(.*?)<\/p>/u);
      assert.ok(note, `${locale}: the boundary needs an explicit note`);
      assert.match(note[1], confirmation[locale], `${locale}: the November 15 cutoff is inclusive`);
      assert.match(html, /data-bot-first-batch[^>]*>[^<]*<time dateTime="2026-11-16"/u, `${locale}: distinct first batch source date`);
      assert.match(html, /data-bot-account-check[^>]*>[^<]*ODYSSEY DApp/u, `${locale}: use the DApp account to check allocation`);
      const notePosition = html.indexOf(note[0]);
      if ('compact' in props) {
        assert.ok(notePosition < html.indexOf('href="', html.indexOf('data-bot-schedule-preview')), locale);
      } else {
        assert.ok(notePosition < html.indexOf('<table'), locale);
        assert.match(html, /<table[^>]*aria-describedby="bot-computing-schedule-first-period-note"/u);
      }
    }
  }
});

test('the reading-sources guide links notice 005 from its source list', async () => {
  const load = await fixture();
  const Guide = load(path.join(root, 'src/app/guides/[id]/page.tsx')).default as (props: { params: Promise<{ id: string }> }) => Promise<ReactNode>;
  const html = renderToStaticMarkup(await Guide({ params: Promise.resolve({ id: 'reading-sources' }) }));
  const footer = html.match(/<aside[^>]*id="guide-source"[^>]*>[\s\S]*?<\/aside>/u)?.[0] ?? '';
  const notice = [...footer.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/gu)].find(([link]) => link.includes(`href="${sourceHref}"`))?.[0] ?? '';
  assert.match(notice, /ODYSSEY\[2026\]005.*이전 공고 원문 보기/u);
  assert.match(footer, /<time dateTime="2026-11-08"/u);
  assert.match(notice, /target="_blank"/u);
  assert.match(footer, /data-media-language="ko"[\s\S]*?PNG/u);
});

// Folding keeps the page concise without requiring client JavaScript to read the evidence.
test('folded full schedule is a native disclosure with all rows rendered on the server', async () => {
  const load = await fixture();
  const Notice = load(componentFile).BotComputingScheduleNotice as ComponentType<NoticeProps>;
  const html = renderToStaticMarkup(createElement(Notice, { locale: 'ko', foldSchedule: true }));
  const details = html.match(/<details\b[^>]*data-bot-schedule-disclosure[^>]*>[\s\S]*?<\/details>/u)?.[0] ?? '';
  assert.ok(details, 'native disclosure exists');
  assert.doesNotMatch(details.split('>')[0], /\bopen/u);
  assert.match(details, /<summary/u);
  assert.equal((details.match(/data-subscription-end=/gu) ?? []).length, 6);
  assert.match(html, /id="bot-computing-schedule"[^>]*tabindex="-1"/u);
});

// Missing an actual route consumer would leave the accurate notice undiscoverable.
test('nodes, relevant guides, academy 05 and the FAQ answer expose one correctly scoped schedule', async () => {
  const load = await fixture();
  const Nodes = load(path.join(root, 'src/app/nodes/page.tsx')).default as ComponentType;
  const nodes = renderToStaticMarkup(createElement(Nodes));
  assert.equal((nodes.match(/id="bot-computing-schedule"/gu) ?? []).length, 1);
  assert.match(nodes, /data-bot-schedule-disclosure/u);
  assert.match(nodes, /id="node-policy"/u, 'the historical benefit-rate comparison remains present');

  const Guide = load(path.join(root, 'src/app/guides/[id]/page.tsx')).default as (props: { params: Promise<{ id: string }> }) => Promise<ReactNode>;
  for (const id of ['node-basics', 'node-purchase', 'computing-power', 'node-conditions', 'rewards-and-withdrawals']) {
    const html = renderToStaticMarkup(await Guide({ params: Promise.resolve({ id }) }));
    assert.equal((html.match(/data-bot-computing-schedule=/gu) ?? []).length, 1, id);
    if (id === 'computing-power') assert.match(html, /data-bot-schedule-table/u);
    else assert.match(html, /data-bot-schedule-compact/u);
  }
  const unrelated = renderToStaticMarkup(await Guide({ params: Promise.resolve({ id: 'oneai-overview' }) }));
  assert.doesNotMatch(unrelated, /data-bot-computing-schedule/u);

  const Academy = load(path.join(root, 'src/app/academy/[id]/page.tsx')).default as (props: { params: Promise<{ id: string }> }) => Promise<ReactNode>;
  const lesson = renderToStaticMarkup(await Academy({ params: Promise.resolve({ id: '05' }) }));
  assert.equal((lesson.match(/data-bot-computing-schedule=/gu) ?? []).length, 1);

  const Faq = load(path.join(root, 'src/components/faq-panel.tsx')).FaqPanel as ComponentType;
  const faq = renderToStaticMarkup(createElement(Faq));
  const answer = faq.match(/<details\b[^>]*id="qa-node-benefit-start"[\s\S]*?<\/details>/u)?.[0] ?? '';
  assert.match(answer, /<\/summary>[\s\S]*?data-bot-computing-schedule/u, 'the schedule belongs to the answer, not the question preview');
  assert.equal((faq.match(/data-bot-computing-schedule=/gu) ?? []).length, 1);
});
