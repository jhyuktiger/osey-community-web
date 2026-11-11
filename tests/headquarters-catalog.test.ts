import test from 'node:test';
import assert from 'node:assert/strict';
import { createSearchIndex, searchContent } from '../src/lib/global-search.ts';
import { parseFaqBrowseState } from '../src/lib/faq-browse-state.ts';

test('search uses a question stable identity and indexes alternate questions once', () => {
  const content = { guides: [], lessons: [], faqs: [{ id: 'qa-activation', group: '가입·구독', q: '100 USDT로 무엇을 할 수 있나요?', a: '계정 활성화 기준이며 노드는 포함되지 않습니다.', aliases: ['백 달러로 노드를 살 수 있나요?'], legacyIds: ['faq-6'] }] };
  const index = createSearchIndex(content);
  const found = searchContent(index, '백 달러로 노드를 살 수 있나요?');
  assert.equal(found.length, 1);
  assert.equal(found[0].id, 'qa-activation');
  assert.equal(found[0].href, '/support#qa-activation');
});

const catalog = await import('../src/data/faq-catalog.ts').catch(() => null);

test('a source answer resolves through its stable identity and every old FAQ destination remains published', () => {
  assert.ok(catalog, 'a shared FAQ catalog is available');
  assert.equal(catalog.resolveFaq('qa-project-structure')?.id, 'qa-project-structure');
  for (let n = 1; n <= 20; n++) assert.ok(catalog.resolveFaq(`faq-${n}`), `faq-${n}`);
  for (const id of ['faq-0', 'faq-21', 'faq-01', 'qa-unknown', '#faq-1', ' faq-1', 'faq-1\n', '%66aq-1', '__proto__']) assert.equal(catalog.resolveFaq(id), null, id);
});

test('legacy identities survive sorting and duplicate old answers become aliases rather than duplicate results', () => {
  assert.ok(catalog);
  const legacy = [
    { id: 'faq-2', q: 'Old second', a: 'Second', group: '프로젝트', related: 'project-overview' },
    { id: 'faq-1', q: 'Old first', a: 'First', group: '프로젝트', related: 'project-overview' },
  ];
  const edited = [{ id: 'qa-main', q: 'Edited', a: 'Answer', group: '프로젝트', related: 'project-overview', aliases: [], sourceIds: [], sources: [], lessons: [] }];
  const result = catalog.buildFaqCatalog(legacy, edited, { 'faq-1': 'qa-main' });
  assert.deepEqual(result.map(item => item.id), ['qa-main', 'faq-2']);
  assert.deepEqual(result[0].legacyIds, ['faq-1']);
  assert.ok(result[0].aliases.includes('Old first'));
});

test('new source fragments are bounded, can reopen after Back and reject unpublished targets', () => {
  const result = parseFaqBrowseState({ query: '', category: '전체', openIds: ['qa-project-structure', 'qa-unknown'], hashId: 'qa-project-structure', originId: 'qa-project-structure' });
  assert.deepEqual(result?.openIds, ['qa-project-structure']);
  assert.equal(result?.hashId, 'qa-project-structure');
  assert.equal(result?.originId, 'qa-project-structure');
});

test('ordinary withdrawal and activation questions find the specific answer without dropping added qualifiers', () => {
  assert.ok(catalog);
  const index = createSearchIndex({ guides: [], lessons: [], faqs: catalog.faqs });
  assert.ok(searchContent(index, '돈 언제 뺄 수 있어요').some(item => item.id === 'qa-staking-principal-release'));
  assert.ok(searchContent(index, '가입비').some(item => item.id === 'qa-faq-03-01'));
  assert.deepEqual(searchContent(index, '돈 언제 뺄 수 있어요 999'), []);
});

test('the old supply-versus-stock question is the node-supply answer alias and produces one FAQ result', () => {
  assert.ok(catalog);
  assert.equal(catalog.resolveFaq('faq-10')?.id, 'qa-node-price-supply');
  const index = createSearchIndex({ guides: [], lessons: [], faqs: catalog.faqs });
  assert.deepEqual(searchContent(index, '남은 수량').filter(item => item.kind === 'FAQ').map(item => item.id), ['qa-node-price-supply']);
});

test('FAQ search exposes the subject without historical return and referral figures', () => {
  assert.ok(catalog);
  const index = createSearchIndex({ guides: [], lessons: [], faqs: catalog.faqs });
  for (const [id, query, figure] of [
    ['qa-faq-08-05', '노드 구매 추천 보상', /(?:5\s*%|50\s*USDT)/i],
    ['qa-faq-08-04', '해시파워 추천 보상', /5\s*[~–-]\s*30\s*%/],
    ['qa-faq-09-11', '노드 원금 회수', /2\s*[~–-]\s*3\s*개월/],
    ['qa-faq-11-02', '예상 수익', /3\s*[~–-]\s*4\s*(?:개월|배)/],
    ['qa-faq-06-08', '예상 수익', /5\s*[~–-]\s*10\s*%/],
    ['qa-faq-07-01', '스테이킹 기간', /0\.15\s*[~–-]\s*0\.25\s*%/],
  ] as const) {
    const answer = catalog.resolveFaq(id);
    const result = searchContent(index, query, null).find(item => item.id === id);
    assert.ok(answer && result, id);
    assert.equal(result.href, `/support#${id}`);
    assert.doesNotMatch([answer.q, answer.a, answer.caution, result.text, ...(result.sources || [])].join(' '), figure, id);
    assert.match(answer.detail || '', figure, id);
    assert.match(answer.detail || '', /2026년 10월/, id);
  }
});

test('published FAQs retain anchors while withholding listing and equity claims', () => {
  assert.ok(catalog);
  for (const id of ['qa-project-structure', 'qa-node-benefit-comparison', 'qa-faq-09-08', 'qa-faq-10-01', 'qa-faq-10-02', 'qa-faq-10-03', 'qa-faq-10-04', 'qa-faq-10-05', 'qa-faq-11-05']) {
    const answer = catalog.resolveFaq(id);
    assert.ok(answer, id);
    assert.doesNotMatch([answer.q, answer.a, answer.detail, answer.caution, ...answer.aliases].join(' '), /FBAC|나스닥|300억|1,000억|일일 1%|지분 환산|2027년 9월|100~200%|V4~V10 회원|2026년 연말/, id);
  }
});
