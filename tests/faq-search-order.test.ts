import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { faqs, faqGroupOrder, type SiteFaq } from '../src/data/faq-catalog.ts';
import { questionSearchTopic, searchTopicIds } from '../src/i18n/search-intents.ts';
import { matchesQuery } from '../src/lib/search.ts';
import { prioritizeFaqSearchResults } from '../src/lib/faq-search-order.ts';
import { translateData } from '../scripts/localize-source.mjs';

// The existing panel predicate is the membership baseline, before ordering.
function eligible(catalog: readonly SiteFaq[], query: string, category = '전체', view = 'featured') {
  const topic = questionSearchTopic(query);
  const intended: readonly string[] = topic ? searchTopicIds[topic] : [];
  return catalog.filter(faq => {
    const answers = faq.searchScope === 'summary' ? [faq.a] : [faq.a, faq.detail || '', faq.caution || ''];
    return (category === '전체' || faq.group === category) &&
      (query.trim() || category !== '전체' || view === 'all' || faq.featured) &&
      (matchesQuery([faq.q, ...answers, faq.group, ...faq.aliases].join(' '), query) || intended.includes(faq.id) || faq.legacyIds?.some(id => intended.includes(id)));
  });
}

test('withdrawal titles precede incidental answer mentions while each tier keeps document order', () => {
  const results = prioritizeFaqSearchResults(eligible(faqs, '출금'), '출금');
  assert.deepEqual(results.map(faq => faq.id), [
    'qa-reward-withdrawal', 'qa-staking-principal-release', 'faq-18',
    // Notice 005 explains that BOT timing is separate from cash withdrawal;
    // this answer-body match belongs after the direct withdrawal questions.
    'qa-node-benefit-start',
    'qa-circuit-breaker', 'qa-faq-05-07', 'qa-staking-reward-funding',
    'qa-faq-07-01', 'qa-faq-07-07', 'qa-faq-08-04', 'faq-16',
  ]);
  const scheduleAnswer = results.find(faq => faq.id === 'qa-node-benefit-start')!;
  assert.equal(matchesQuery(scheduleAnswer.q, '출금'), false);
  assert.equal(scheduleAnswer.aliases.some(alias => matchesQuery(alias, '출금')), false);
  assert.equal(matchesQuery(scheduleAnswer.detail || '', '출금'), true);
});

test('blank queries preserve browse order and frozen inputs retain their object identities', () => {
  const input = Object.freeze(eligible(faqs, '', '전체', 'all').map(faq => Object.freeze({ ...faq, aliases: Object.freeze([...faq.aliases]) })));
  const before = [...input];
  for (const query of ['', '   ', '출금']) {
    const result = prioritizeFaqSearchResults(input, query);
    assert.notEqual(result, input);
    assert.deepEqual(input, before);
    assert.ok(result.every(faq => input.includes(faq)));
    if (!query.trim()) assert.deepEqual(result, before);
  }
});

test('all query tokens must match a single title or alias to earn direct priority', () => {
  const input = [
    { id: 'split', q: '100 USDT', aliases: ['중도 해지'] },
    { id: 'alias', q: '다른 제목', aliases: ['100 USDT 중도 해지'] },
    { id: 'title', q: '100 USDT 중도 해지', aliases: [] },
    { id: 'partial', q: '100 USDT', aliases: [] },
  ];
  assert.deepEqual(prioritizeFaqSearchResults(input, '100 USDT 중도 해지').map(faq => faq.id), ['alias', 'title', 'split', 'partial']);
});

test('only complete recognized questions prioritize canonical and legacy intent IDs', () => {
  const input = [
    { id: 'incidental', q: '다른 제목', aliases: [] },
    { id: 'qa-staking-principal-release', q: '원금', aliases: [] },
    { id: 'canonical-cost', q: '비용', aliases: [], legacyIds: ['faq-6'] },
  ];
  assert.deepEqual(prioritizeFaqSearchResults(input, '돈 언제 뺄 수 있어요').map(faq => faq.id), ['qa-staking-principal-release', 'incidental', 'canonical-cost']);
  assert.deepEqual(prioritizeFaqSearchResults(input, '가입 비용').map(faq => faq.id), ['canonical-cost', 'incidental', 'qa-staking-principal-release']);
  for (const query of ['돈 언제 뺄 수 있어요 99999', '돈 언제 뺄 수 있어요 아니다', '가입 비용 99999', '가입 비용 not']) {
    assert.deepEqual(prioritizeFaqSearchResults(input, query), input, query);
  }
});

test('ordering preserves existing category, featured, numeric, negative and no-result membership', () => {
  const queries = ['', ' ', '출금', '100 USDT', '360일', '돈 언제 뺄 수 있어요', '가입 비용', '노드가 뭐예요', '돈 언제 뺄 수 있어요 99999', '노드가 뭐예요 아니다', 'not a node', 'zzzz', ...faqs.flatMap(faq => [faq.q, ...faq.aliases])];
  for (const category of ['전체', ...faqGroupOrder]) {
    for (const view of ['featured', 'all']) {
      for (const query of queries) {
        const before = eligible(faqs, query, category, view);
        const after = prioritizeFaqSearchResults(before, query);
        assert.deepEqual([...after].map(faq => faq.id).sort(), before.map(faq => faq.id).sort(), `${category}/${view}/${query}`);
        assert.ok(after.every(faq => before.includes(faq)));
      }
    }
  }
  assert.deepEqual(eligible(faqs, '돈 언제 뺄 수 있어요 99999'), []);
  assert.deepEqual(eligible(faqs, '노드가 뭐예요 아니다'), []);
});

test('actual translated titles and aliases remain direct matches with unchanged membership', () => {
  for (const locale of ['en', 'zh-CN', 'ja', 'es', 'id', 'vi']) {
    const dictionary = JSON.parse(readFileSync(new URL(`../src/i18n/messages/${locale}.json`, import.meta.url), 'utf8'));
    const catalog = translateData(faqs, locale, dictionary) as SiteFaq[];
    const target = catalog.find(faq => faq.id === 'qa-reward-withdrawal')!;
    assert.notEqual(target.q, faqs.find(faq => faq.id === target.id)!.q, locale);
    for (const query of [target.q, ...target.aliases]) {
      const before = eligible(catalog, query);
      const after = prioritizeFaqSearchResults(before, query);
      assert.ok(after.includes(target), `${locale}: ${query}`);
      assert.deepEqual(after.map(faq => faq.id).sort(), before.map(faq => faq.id).sort());
      const incidental = { ...target, id: 'incidental', q: 'zzzz', aliases: [] };
      assert.deepEqual(prioritizeFaqSearchResults([incidental, target], query).map(faq => faq.id), [target.id, 'incidental']);
    }
  }
});
