import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

type Source = { id: string; chapter: number; number: number; pages: number[]; question: string; answer: string };
type Answer = { id: string; group: string; q: string; a: string; detail?: string; caution?: string; aliases: string[]; sourceIds: string[]; sources: { chapter: number; number: number; page: number }[]; related: string; lessons: string[]; featured?: boolean; status: 'document' | 'planned' | 'check' };
type Provenance = { rawSources: Source[]; editorialMappings: { id: string; sourceIds: string[] }[]; questionCorrections: { sourceId: string; question: string }[] };

async function readOptionalJson(path: string, fallback: unknown) {
  try { return JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8')); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return fallback; throw error; }
}
const answers: Answer[] = await readOptionalJson('../src/data/headquarters-faqs.json', []);
const provenance: Provenance = await readOptionalJson('../assets/content/headquarters-qa-provenance.json', { rawSources: [], editorialMappings: [], questionCorrections: [] });
const groups = ['프로젝트', 'OneAI·구독', '가입·구독', '노드', 'ODS·채굴', '스테이킹', '추천·VIP', '상장·계획'];
function fromSource(id: string) {
  const answer = answers.find((item) => item.sourceIds.includes(id));
  assert.ok(answer, `missing editorial answer for ${id}`);
  return answer;
}
function text(answer: Answer) { return [answer.a, answer.detail, answer.caution].filter(Boolean).join(' '); }

test('80 editorial answers retain 98 source assignments exactly once and eight core entry points', () => {
  assert.equal(answers.length, 80);
  assert.equal(new Set(answers.map((item) => item.id)).size, 80);
  const ids = answers.flatMap((item) => item.sourceIds);
  assert.equal(ids.length, 98);
  assert.equal(new Set(ids).size, 98);
  const expected = [10, 12, 5, 8, 12, 8, 8, 8, 13, 6, 8].flatMap((count, chapter) => Array.from({ length: count }, (_, number) => `hq-${String(chapter + 1).padStart(2, '0')}-${String(number + 1).padStart(2, '0')}`));
  assert.deepEqual([...ids].sort(), expected.sort());
  const featured = answers.filter((item) => item.featured);
  assert.equal(featured.length, 8);
  assert.deepEqual(featured.map((item) => item.group).sort(), [...groups].sort());
});

test('every answer preserves source pages and learning destinations while sensitive source wording stays in the archive', async () => {
  assert.equal(provenance.rawSources.length, 98);
  assert.equal(provenance.editorialMappings.length, 80);
  const rawById = new Map(provenance.rawSources.map((source) => [source.id, source]));
  const corrected = new Map(provenance.questionCorrections.map((item) => [item.sourceId, item.question]));
  const withheldAliases = new Set(['hq-09-02', 'hq-09-08', 'hq-11-02', 'hq-08-01', 'hq-08-04', 'hq-10-01', 'hq-10-02', 'hq-10-03', 'hq-10-04', 'hq-10-05']);
  const guides = JSON.parse(await readFile(new URL('../src/data/guides.json', import.meta.url), 'utf8'));
  const guideIds = new Set(guides.map((item: { id: string }) => item.id));
  for (const answer of answers) {
    assert.match(answer.id, /^qa-[a-z0-9-]+$/);
    assert.ok(groups.includes(answer.group));
    assert.ok(answer.q.trim() && answer.a.trim());
    assert.ok(['document', 'planned', 'check'].includes(answer.status));
    assert.ok(guideIds.has(answer.related), `${answer.id}: unknown guide`);
    assert.ok(answer.lessons.length > 0);
    assert.ok(answer.lessons.every((id) => /^(0[1-8])$/.test(id)), `${answer.id}: unknown lesson`);
    assert.deepEqual(provenance.editorialMappings.find((item) => item.id === answer.id)?.sourceIds, answer.sourceIds);
    const expectedPages = answer.sourceIds.flatMap((id) => {
      const source = rawById.get(id);
      assert.ok(source, `missing raw source ${id}`);
      assert.equal(answer.aliases.includes(corrected.get(id) ?? source.question), !withheldAliases.has(id), `${id}: public source alias`);
      assert.ok(!answer.aliases.includes(source.answer), `${id}: source answer leaked into aliases`);
      return source.pages.map((page) => ({ chapter: source.chapter, number: source.number, page }));
    });
    assert.deepEqual(answer.sources, expectedPages);
    assert.ok(answer.sources.every((source) => Number.isInteger(source.page) && source.page >= 1 && source.page <= 20));
  }
});

test('different circuit-breaker triggers remain separate and visibly unresolved', () => {
  const once = fromSource('hq-05-06');
  const daily = fromSource('hq-11-03');
  assert.equal(once.id, 'qa-circuit-breaker');
  assert.equal(daily.id, 'qa-circuit-breaker-daily');
  assert.deepEqual(once.sourceIds, ['hq-05-06']);
  assert.deepEqual(daily.sourceIds, ['hq-11-03']);
  assert.equal(once.status, 'check');
  assert.equal(daily.status, 'check');
  assert.match(text(once), /한 번에 5%/);
  assert.match(text(daily), /일일.*5%/);
  for (const answer of [once, daily]) assert.match(text(answer), /기준.*확인|확인.*기준/);
});

test('account activation excludes a node and principal release does not imply early cancellation', () => {
  assert.match(text(fromSource('hq-03-01')), /100 USDT/);
  assert.match(text(fromSource('hq-03-01')), /노드.*포함되지/);
  const principal = fromSource('hq-07-03');
  assert.equal(principal.id, fromSource('hq-07-06').id);
  assert.match(principal.a, /2026년 10월.*기간에 걸쳐 원금이 조금씩 풀리고/);
  assert.match(principal.a, /풀린 금액은 T\+1/);
  assert.match(principal.a, /360일 예시에서는 만기 전에 예치 전체를 끝낼 수 없/);
  assert.match(principal.detail ?? '', /540일·720일에 적용되는 일정과 수수료는 최신 공식 안내/);
});

test('reward withdrawal keeps USDT referral exceptions separate from token rewards and principal', () => {
  const withdrawal = fromSource('hq-07-05');
  assert.equal(withdrawal.id, fromSource('hq-06-04').id);
  assert.match(text(withdrawal), /T\+1.*30%/);
  assert.match(text(withdrawal), /T\+15.*15%/);
  assert.match(text(withdrawal), /T\+30.*1%/);
  assert.match(text(withdrawal), /USDT.*T\+1만/);
  assert.match(text(withdrawal), /5~30%.*출금 수수료.*없/);
  assert.match(text(withdrawal), /원금.*보상.*구분|보상.*원금.*구분/);
});

test('node benefits retain both dated rates and do not become cash returns', () => {
  const benefits = text(fromSource('hq-09-02'));
  assert.match(benefits, /10월.*25%/);
  assert.match(benefits, /2026년 11월 8일/);
  assert.match(benefits, /연기/);
  assert.match(benefits, /신규/);
  assert.match(benefits, /25%.*20%/);
  assert.match(benefits, /현금.*수익률.*아/);
  assert.match(benefits, /교육|활동 의무/);
  assert.match(benefits, /Plus|유지/);
});

test('OneAI referral terms require first-year rates, paid subscriptions and renewal', () => {
  const referral = text(fromSource('hq-04-05'));
  for (const pattern of [/첫해/, /50%/, /25%/, /유료 구독/, /갱신/, /매년.*조정/]) assert.match(referral, pattern);
});

test('equity allocation and daily holding incentive claims stay in source provenance', () => {
  const equity = text(fromSource('hq-10-03'));
  const incentive = text(fromSource('hq-10-04'));
  for (const pattern of [/상장 완료 후/, /V4~V10/, /미국 증권사 계좌/, /락업/]) assert.doesNotMatch(equity, pattern);
  for (const pattern of [/상장 후/, /100일/, /일일 1%/]) assert.doesNotMatch(incentive, pattern);
  assert.match(equity, /계약서.*확인/);
  assert.match(incentive, /최신 공지와 계약서/);
});

test('document conflicts cannot silently become confirmed current operating rules', () => {
  for (const id of ['hq-01-08', 'hq-04-01', 'hq-05-09', 'hq-10-06']) assert.equal(fromSource(id).status, 'check', id);
  assert.match(text(fromSource('hq-01-08')), /135만/);
  assert.match(text(fromSource('hq-10-06')), /150만/);
  assert.match(text(fromSource('hq-05-09')), /1\.01\^n/);
  assert.match(text(fromSource('hq-05-09')), /매일 1%.*보상.*아|매일 1%.*수익.*아/);
  assert.match(text(fromSource('hq-04-01')), /API/);
  assert.match(text(fromSource('hq-04-01')), /확인/);
});
