import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { nodeBenefitPolicy } from '../src/data/node-policy.ts';
import { nodePolicyComparisonLabels } from '../src/i18n/node-policy-comparison-labels.ts';
import type { SiteLocale } from '../src/i18n/locales.ts';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));
const latestHref = '/sources/odyssey-node-benefits-postponement-notice.jpg';
const originalHref = '/sources/odyssey-node-benefits-notice-2026-10-16.png';

async function fixture() {
  const { loadBindings, transformSync } = require('next/dist/build/swc');
  await loadBindings();
  const cache = new Map<string, Record<string, unknown>>();
  const load = (file: string): Record<string, unknown> => {
    if (file.endsWith('.css')) return { __esModule: true, default: new Proxy({}, { get: (_target, key) => String(key) }) };
    if (cache.has(file)) return cache.get(file)!;
    const source = readFileSync(file, 'utf8');
    if (file.endsWith('.json')) return JSON.parse(source);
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

// A stale effective date or reuse of the October source would publish the wrong policy.
test('policy keeps the postponed effective date separate from the original notice history', () => {
  const policy = nodeBenefitPolicy as typeof nodeBenefitPolicy & { originalEffectiveFrom?: string; originalNotice?: { announcedAt: string; sourceHref: string } };
  assert.equal(policy.effectiveFrom, '2026-11-08');
  assert.equal(policy.effectiveLabel, '2026.11.08');
  assert.equal(policy.originalEffectiveFrom, '2026-11-01');
  assert.equal(policy.announcedAt, null, 'the supplied postponement image has no visible publication date');
  assert.equal(policy.sourceHref, latestHref);
  assert.equal(policy.originalNotice?.announcedAt, '2026-10-16');
  assert.equal(policy.originalNotice?.sourceHref, originalHref);
});

// Both folded and expanded views must present the current date, while preserving a truthful source trail.
test('seven-locale comparison renders November 8 and puts the October notice in the existing history disclosure', async () => {
  const load = await fixture();
  const Comparison = load(path.join(root, 'src/i18n/node-policy-comparison.tsx')).NodePolicyComparison as ComponentType<{ locale: SiteLocale; foldSource: boolean }>;
  for (const locale of Object.keys(nodePolicyComparisonLabels) as SiteLocale[]) {
    for (const foldSource of [false, true]) {
      const html = renderToStaticMarkup(createElement(Comparison, { locale, foldSource }));
      const intro = html.split('<table')[0];
      assert.match(intro, /<time dateTime="2026-11-08">2026\.11\.08<\/time>/u, locale);
      assert.match(intro, /<time dateTime="2026-11-01">2026\.11\.01<\/time>/u, locale);
      const details = html.match(/<details\b[\s\S]*?<\/details>/u)?.[0] ?? '';
      assert.ok(details.includes(`href="${originalHref}"`), `${locale}: history source is inside details`);
      assert.match(details, /2026-10-16/u);
      const primary = html.match(new RegExp(`<a\\b[^>]*href="${latestHref}"[^>]*>[\\s\\S]*?<\\/a>`, 'u'))?.[0] ?? '';
      assert.ok(primary, `${locale}: new source link`);
      assert.doesNotMatch(primary, /No\.002|10\.16|제002/u, `${locale}: latest link must not borrow the older title`);
      assert.match(html, /JPEG/u);
      assert.match(html, /PNG/u);
      assert.equal((html.match(/<td>25%<\/td><td>20%<\/td>/gu) ?? []).length, 2, `${locale}: both computing benefits`);
      assert.ok(html.includes(nodePolicyComparisonLabels[locale].rateNote));
      if (locale !== 'ko') assert.doesNotMatch(html.replace(/<[^>]*>/gu, ''), /[가-힣]/u, locale);
    }
  }
});

// FAQ answers must not leave readers with November 1 as the current effective date.
test('FAQ policy line presents the revised date before the original date in every locale', async () => {
  const load = await fixture();
  const Line = load(path.join(root, 'src/i18n/faq-policy-line.tsx')).FaqPolicyLine as ComponentType<{ locale: SiteLocale }>;
  for (const locale of Object.keys(nodePolicyComparisonLabels) as SiteLocale[]) {
    const html = renderToStaticMarkup(createElement(Line, { locale }));
    assert.ok(html.indexOf('2026-11-08') >= 0 && html.indexOf('2026-11-08') < html.indexOf('2026-11-01'), locale);
    assert.match(html, /25% → 20%/u);
  }
});

// The learning summary is another public consumer; moving history cannot relabel the new source.
test('node learning summary displays the postponement and retains the original source under technical details', async () => {
  const load = await fixture();
  const Summary = load(path.join(root, 'src/components/node-learning-summary.tsx')).NodeLearningSummary as ComponentType;
  const html = renderToStaticMarkup(createElement(Summary));
  const policySection = html.match(/<section\b[^>]*data-node-policy-change[^>]*>[\s\S]*?<\/section>/u)?.[0] ?? '';
  assert.match(policySection, /2026-11-08/u);
  assert.match(policySection, /2026-11-01/u);
  assert.ok(policySection.includes(`href="${latestHref}"`));
  assert.doesNotMatch(policySection, /No\.002|제002호/u);
  const details = html.match(/<details\b[^>]*data-technical-details[^>]*>[\s\S]*?<\/details>/u)?.[0] ?? '';
  assert.ok(details.includes(`href="${originalHref}"`));
  assert.match(details, /2026\.10\.16/u);
});

// A shared href with the wrong title sends users to a different document than promised.
test('FAQ source actions keep latest and historical notice labels paired with their own files', async () => {
  const load = await fixture();
  const FaqPanel = load(path.join(root, 'src/components/faq-panel.tsx')).FaqPanel as ComponentType;
  const html = renderToStaticMarkup(createElement(FaqPanel));
  const entries: string[] = [];
  const stack: { start: number; nodePolicyQuestion: boolean }[] = [];
  // FAQ answers can contain native disclosures. End an answer only when its
  // matching closing tag is reached, so its later source links stay in scope.
  for (const tag of html.matchAll(/<\/?details\b[^>]*>/gu)) {
    if (tag[0].startsWith('<details')) {
      stack.push({ start: tag.index, nodePolicyQuestion: /\bid="qa-node-benefit-[^"]*"/u.test(tag[0]) });
    } else {
      const opening = stack.pop();
      assert.ok(opening, 'rendered FAQ disclosures have matching opening tags');
      if (opening.nodePolicyQuestion) entries.push(html.slice(opening.start, tag.index + tag[0].length));
    }
  }
  assert.equal(stack.length, 0, 'rendered FAQ disclosures have matching closing tags');
  assert.ok(entries.length > 0, 'at least one node-policy question is in the real featured answers');
  assert.ok(entries.some(entry => entry.includes('id="qa-node-benefit-start"')), 'the answer with the nested provided-notice disclosure is checked');
  for (const entry of entries) {
    const actions = [...entry.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gu)];
    const latest = actions.find(([, href]) => href === latestHref);
    const original = actions.find(([, href]) => href === originalHref);
    assert.ok(latest && original);
    assert.match(latest[2], /시행 연기/u);
    assert.doesNotMatch(latest[2], /No\.002|2026\.10\.16/u);
    assert.match(original[2], /No\.002.*2026\.10\.16/u);
    assert.match(entry, /2026-11-08/u);
  }
});

test('guide source footer links both notices with the matching labels', async () => {
  const load = await fixture();
  const GuidePage = load(path.join(root, 'src/app/guides/[id]/page.tsx')).default as (props: { params: Promise<{ id: string }> }) => Promise<import('react').ReactNode>;
  for (const id of ['node-basics', 'node-conditions', 'computing-power', 'update-check', 'reading-sources']) {
    const html = renderToStaticMarkup(await GuidePage({ params: Promise.resolve({ id }) }));
    const footer = html.match(/<aside\b[^>]*id="guide-source"[\s\S]*?<\/aside>/u)?.[0] ?? '';
    const actions = [...footer.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gu)];
    const latest = actions.find(([, href]) => href === latestHref);
    const original = actions.find(([, href]) => href === originalHref);
    assert.ok(latest && original, id);
    assert.match(latest[2], /시행 연기/u, id);
    assert.doesNotMatch(latest[2], /2026\.10\.16/u, id);
    assert.match(original[2], /2026\.10\.16/u, id);
  }
});

// A correct detail page does not compensate for a stale homepage entry or search description.
test('home entry and node metadata communicate the revised chronology', async () => {
  const load = await fixture();
  const Home = load(path.join(root, 'src/app/page.tsx')).default as ComponentType;
  const html = renderToStaticMarkup(createElement(Home));
  const quickPaths = html.match(/<div class="quick-paths">[\s\S]*?<\/section>/u)?.[0] ?? '';
  assert.match(quickPaths, /공지상 적용일 2026\.11\.08/u);
  assert.match(quickPaths, /25% → 20%/u);
  assert.doesNotMatch(quickPaths, /2026\.11\.01 신규 가입/u);
  const metadata = load(path.join(root, 'src/app/nodes/page.tsx')).metadata as { description: string };
  assert.match(metadata.description, /11월 1일에서 11월 8일로 연기/u);
});
