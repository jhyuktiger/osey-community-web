import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { matchesQuery } from '../src/lib/search.ts';
import { withLegacySearchKeywords } from '../src/i18n/search-intents.ts';
import { lessons } from '../src/data/academy.ts';
import { faqs } from '../src/data/faq-catalog.ts';
import { createSearchIndex, searchContent } from '../src/lib/global-search.ts';
import { filterGuides, type GuideFilters } from '../src/lib/guide-filters.ts';

const guides = JSON.parse(readFileSync(new URL('../src/data/guides.json', import.meta.url), 'utf8'));
const index = createSearchIndex({ guides, lessons, faqs });
const filter: GuideFilters = { q: '', stage: 'all', topic: 'all', sort: 'recommended', recent: false, saved: false };
// Result identities recorded from the pre-copy-change authored search corpora.
const previousGuides = ['signup-guide', 'node-basics', 'node-purchase', 'market-connection', 'computing-power', 'reward-weights', 'node-conditions'];
const cases: [string, string[]][] = [
  ['권익은', ['signup-guide', 'market-connection', 'computing-power']],
  ['권익의', ['market-connection', 'computing-power', 'node-conditions']],
  ['DAO 권익 200%', ['node-conditions']],
  ['권익', previousGuides], ['노드 권익', previousGuides],
  ['DAO 권익', ['node-purchase', 'node-conditions']],
  ['주식 권익', ['market-connection', 'reward-weights', 'node-conditions']],
  // Notice 005 adds computing-power timing to the existing node-purchase guide.
  ['컴퓨팅 파워 권익', ['node-basics', 'node-purchase', 'computing-power', 'reward-weights', 'node-conditions']],
];
for (const [query, expected] of cases) {
  test(`legacy keyword keeps actual guide destinations: ${query}`, () => {
    assert.deepEqual(searchContent(index, query).filter(item => item.kind === '가이드').map(item => item.id.replace(/^guide-/, '')).sort(), [...expected].sort());
    assert.deepEqual(filterGuides(guides, { ...filter, q: query }, null).map(item => item.id).sort(), [...expected].sort());
    if (query === '컴퓨팅 파워 권익') {
      assert.deepEqual(searchContent(index, query).filter(item => item.kind === '가이드').map(item => item.id), [
        'guide-computing-power', 'guide-node-basics', 'guide-node-purchase', 'guide-reward-weights', 'guide-node-conditions',
      ], 'the computing-power title retains first priority and body matches retain catalog order');
    }
  });
}
test('legacy keywords keep unknown, numeric, negative and episode qualifiers strict', () => {
  for (const [query] of cases) for (const suffix of [' zzzz', ' 99999', ' 아닌가요', ' EP99']) {
    assert.deepEqual(searchContent(index, query + suffix), []);
    assert.deepEqual(filterGuides(guides, { ...filter, q: query + suffix }, null), []);
  }
});
test('legacy term matches keep authored titles and preview sources clean', () => {
  const results = searchContent(index, '권익');
  assert.ok(results.length);
  for (const item of results) assert.doesNotMatch([item.title, item.description, ...(item.sources || [])].join(' '), /권익/u);
});

// The FAQ panel uses this searchable corpus; answers and aliases remain authored text.
const faqCorpus = (faq: typeof faqs[number]) => withLegacySearchKeywords([faq.q, faq.a, faq.detail || '', faq.caution || '', faq.group, ...faq.aliases].join(' '), faq.id);
test('current FAQ catalog preserves only its prior rights keyword documents', () => {
  const expected = ['qa-faq-03-01', 'qa-faq-04-07'];
  assert.deepEqual(faqs.filter(faq => matchesQuery(faqCorpus(faq), '권익')).map(faq => faq.id).sort(), expected);
  assert.deepEqual(searchContent(index, '권익').filter(item => item.kind === 'FAQ').map(item => item.id).sort(), expected);
  assert.deepEqual(faqs.filter(faq => matchesQuery(faqCorpus(faq), '권익 100 USDT')).map(faq => faq.id), ['qa-faq-03-01']);
  assert.deepEqual(faqs.filter(faq => matchesQuery(faqCorpus(faq), 'OneAI 권익')).map(faq => faq.id), ['qa-faq-04-07']);
  for (const suffix of [' zzzz', ' 99999', ' 아닌가요', ' EP99']) assert.deepEqual(faqs.filter(faq => matchesQuery(faqCorpus(faq), '권익' + suffix)), []);
  // Current answers merged with old IDs must not acquire text from retired answers.
  for (const id of ['qa-node-price-supply', 'qa-node-benefit-comparison']) assert.doesNotMatch(faqCorpus(faqs.find(faq => faq.id === id)!), /권익/u);
});
test('old standalone FAQ corpora retain their own aliases without changing other documents', () => {
  const legacyFaqs = JSON.parse(readFileSync(new URL('../src/data/faqs.json', import.meta.url), 'utf8'));
  const legacyIndex = createSearchIndex({ guides: [], lessons: [], faqs: legacyFaqs });
  assert.deepEqual(searchContent(legacyIndex, '권익').map(item => item.id).sort(), ['faq-11', 'faq-9']);
  assert.equal(withLegacySearchKeywords('혜택과 권리', 'guide-unrelated'), '혜택과 권리');
});
