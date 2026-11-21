import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';
import { lessons } from '../src/data/academy.ts';
import type { Guide } from '../src/data/content.ts';
import { faqs } from '../src/data/faq-catalog.ts';
import { questionSearchTopic } from '../src/i18n/search-intents.ts';
import { filterGuides, type GuideFilters } from '../src/lib/guide-filters.ts';
import { createSearchIndex, relatedSearches, searchContent, type SearchResult } from '../src/lib/global-search.ts';
import { matchesQuery } from '../src/lib/search.ts';
import { foreignLocales, translateData, translateSource } from '../scripts/localize-source.mjs';

const guides: Guide[] = JSON.parse(readFileSync(fileURLToPath(new URL('../src/data/guides.json', import.meta.url)), 'utf8'));
const index = createSearchIndex({ guides, lessons, faqs });
const defaults: GuideFilters = { q: '', stage: 'all', topic: 'all', sort: 'recommended', recent: false, saved: false };
const cases = {
  ko: ['가입 방법', '뭐하는 곳'],
  en: ['how do I sign up', 'what is this site about'],
  'zh-CN': ['怎么注册', '这个网站是做什么的'],
  ja: ['登録方法', 'このサイトは何ですか'],
  es: ['cómo me registro', 'de qué trata este sitio'],
  id: ['bagaimana cara mendaftar', 'situs ini tentang apa'],
  vi: ['làm sao để đăng ký', 'trang web này nói về điều gì'],
};
const negatives = { ko: ' 아니다', en: ' not', 'zh-CN': ' 不', ja: ' ではない', es: ' no', id: ' bukan', vi: ' không' };
const destinations = [
  [['guide-signup-guide', '/guides/signup-guide'], ['page-start', '/start'], ['faq-8', '/support#faq-8']],
  [['guide-project-overview', '/guides/project-overview'], ['page-about', '/about'], ['lesson-01', '/academy/01#lesson-summary'], ['qa-project-structure', '/support#qa-project-structure']],
] as const;

// Removing one bounded phrase must make its real guide/page/FAQ destination disappear.
test('beginner registration and site-purpose questions reach existing authored destinations', () => {
  for (const [position, questions] of [['가입 방법', '어떻게 가입해요'], ['뭐하는 곳', '여기는 뭐하는 곳인가요']].entries()) {
    for (const question of questions) {
      for (const q of [question, `  ${question}？！  `]) {
        const results = searchContent(index, q);
        for (const [id, href] of destinations[position]) {
          assert.equal(results.find(item => item.id === id)?.href, href, `${q}: ${id}`);
        }
        assert.deepEqual(filterGuides(guides, { ...defaults, q }, null).map(guide => guide.id), [position === 0 ? 'signup-guide' : 'project-overview']);
        assert.deepEqual(relatedSearches(index, q), [], 'recognized questions need no replacement query');
        for (const result of results) {
          const source = index.find(item => item.id === result.id)!;
          assert.deepEqual({ ...result, href: source.href }, source, 'intent expansion preserves authored text and identities');
        }
      }
    }
  }
});

test('beginner question aliases keep added numbers, negatives and unknown conditions strict in every language', () => {
  for (const [locale, questions] of Object.entries(cases)) {
    for (const question of questions) {
      for (const suffix of [' zzzz', ' 99999', ' ９９９９９', ' EP99', ' EP05-2', ' 제99편', negatives[locale as keyof typeof negatives]]) {
        const q = question + suffix;
        assert.equal(questionSearchTopic(q), undefined, q);
        assert.deepEqual(searchContent(index, q), [], q);
        assert.deepEqual(filterGuides(guides, { ...defaults, q }, null), [], q);
        if (suffix !== ' zzzz') assert.deepEqual(relatedSearches(index, q), [], q);
      }
    }
  }
  for (const q of ['가입 방법 말고', '뭐하는 곳이 아닌가요', 'how do I not sign up', '这个网站不是做什么的', 'このサイトではないですか', 'de qué no trata este sitio', 'bagaimana cara tidak mendaftar', 'làm sao để không đăng ký']) {
    assert.equal(questionSearchTopic(q), undefined, q);
    assert.deepEqual(searchContent(index, q), [], q);
    assert.deepEqual(filterGuides(guides, { ...defaults, q }, null), [], q);
    assert.deepEqual(relatedSearches(index, q), [], q);
  }
});

test('native beginner questions retain the same source IDs and local routes in all six translated builds', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'osey-beginner-question-'));
  const sources = [
    'src/lib/global-search.ts', 'src/lib/academy-search.ts', 'src/lib/guide-filters.ts', 'src/lib/search.ts', 'src/lib/academy-videos.ts', 'src/lib/safety.ts',
    'src/data/stockfi.ts', 'src/data/beginner-learning-summary.ts', 'src/data/node-learning-summary.ts', 'src/data/glossary.ts', 'src/data/bitcoin-academy.ts', 'src/data/site-help-videos.ts',
    'src/i18n/search-intents.ts', 'src/i18n/search-normalization.ts', 'src/i18n/site-help-entry.ts', 'src/i18n/osey-game.ts', 'src/i18n/moonlight-search.ts', 'src/i18n/dubai-summit.ts', 'src/i18n/site-help-current-guide.ts',
  ];
  try {
    for (const locale of foreignLocales) {
      const dictionary = JSON.parse(readFileSync(fileURLToPath(new URL(`../src/i18n/messages/${locale}.json`, import.meta.url)), 'utf8'));
      for (const file of sources) {
        const target = join(directory, locale, file);
        await mkdir(dirname(target), { recursive: true });
        const source = readFileSync(fileURLToPath(new URL(`../${file}`, import.meta.url)), 'utf8');
        await writeFile(target, file.startsWith('src/i18n/') ? source : translateSource(source, { locale, file, dictionary }));
      }
      const model = await import(pathToFileURL(join(directory, locale, 'src/lib/global-search.ts')).href);
      const filters = await import(pathToFileURL(join(directory, locale, 'src/lib/guide-filters.ts')).href);
      const content = translateData({ guides, lessons, faqs }, locale, dictionary) as { guides: Guide[]; lessons: typeof lessons; faqs: typeof faqs };
      const localized = model.createSearchIndex(content);
      for (const [position, q] of cases[locale as keyof typeof cases].entries()) {
        const results: SearchResult[] = model.searchContent(localized, q);
        for (const [id, href] of destinations[position]) assert.equal(results.find(item => item.id === id)?.href, `/${locale}${href}`, `${locale}: ${q}: ${id}`);
        assert.ok(results.every(item => !/[가-힣]/u.test(item.title)), locale);
        const found: Guide[] = filters.filterGuides(content.guides, { ...defaults, q }, null);
        assert.ok(found.some(guide => guide.id === (position === 0 ? 'signup-guide' : 'project-overview')), `${locale}: ${q}: intended guide`);
        const guideIndex = localized.filter((item: SearchResult) => item.kind === dictionary['가이드']);
        assert.deepEqual(found.map(guide => guide.id).sort(), model.searchContent(guideIndex, q).map((item: SearchResult) => item.id.replace(/^guide-/, '')).sort(), `${locale}: global and library guide results agree`);
        for (const suffix of [' zzzz', ' 99999', ' ９９９９９', ' EP99']) {
          assert.deepEqual(model.searchContent(localized, q + suffix), [], `${locale}: ${q}${suffix}`);
          assert.deepEqual(filters.filterGuides(content.guides, { ...defaults, q: q + suffix }, null), [], `${locale}: ${q}${suffix}`);
        }
        for (const suffix of [' not', negatives[locale as keyof typeof negatives]]) {
          const negative = q + suffix;
          assert.equal(questionSearchTopic(negative), undefined, `${locale}: ${negative}`);
          const negativeResults: SearchResult[] = model.searchContent(localized, negative);
          // Literal AND matches can include a negative word already present in
          // authored copy; incomplete questions must never add intent-only IDs.
          assert.ok(negativeResults.every(item => matchesQuery(`${item.title} ${item.description} ${item.text}`, negative)), `${locale}: ${negative}: no intent expansion`);
          assert.deepEqual(filters.filterGuides(content.guides, { ...defaults, q: negative }, null).map((guide: Guide) => guide.id).sort(), model.searchContent(guideIndex, negative).map((item: SearchResult) => item.id.replace(/^guide-/, '')).sort(), `${locale}: ${negative}: library/global parity`);
          assert.deepEqual(model.relatedSearches(localized, negative), [], `${locale}: ${negative}: no replacement query`);
        }
      }
    }
  } finally { await rm(directory, { recursive: true, force: true }); }
});
