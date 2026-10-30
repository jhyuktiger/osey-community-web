import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lessons } from '../src/data/academy.ts';
import { bitcoinLessons, bitcoinResources } from '../src/data/bitcoin-academy.ts';
import { getPublishedVideos } from '../src/lib/academy-videos.ts';
import { createSearchIndex, searchContent } from '../src/lib/global-search.ts';
import { indexingMetadata } from '../src/lib/indexing-policy.ts';
import { normalizeReadingProgress, toggleReadingProgress } from '../src/lib/reading-progress.ts';

const index = createSearchIndex({ guides: [], lessons, faqs: [], bitcoinLessons, bitcoinResources });
const teaching = (slug: string) => {
  const lesson = bitcoinLessons.find(item => item.slug === slug);
  assert.ok(lesson, slug);
  return [lesson.summary, ...lesson.sections.flatMap(section => [section.heading, ...section.paragraphs]), lesson.example].join(' ');
};

test('all eight Bitcoin lessons resolve distinct reading destinations and public metadata without joining the video catalogue', () => {
  const expectedSlugs = [
    'money-and-trust', 'what-is-bitcoin', 'blocks-miners-and-nodes', 'wallets-and-keys',
    'transactions-and-fees', 'lightning-payments', 'risks-and-scams', 'reading-and-verifying',
  ];
  assert.deepEqual(bitcoinLessons.map(item => item.slug), expectedSlugs);
  const legacyIds = new Set(lessons.map(item => item.id));
  const resultIds = new Set(index.map(item => item.id));
  assert.equal(resultIds.size, index.length, 'hub, resources, videos and both course identities must never collide');
  for (const lesson of bitcoinLessons) {
    assert.equal(lesson.id, `btc-${lesson.slug}`);
    assert.equal(legacyIds.has(lesson.id), false);
    const result = searchContent(index, lesson.title).find(item => item.id === lesson.id);
    assert.ok(result, lesson.slug);
    assert.equal(result.href, `/academy/bitcoin/${lesson.slug}#bitcoin-summary`);
    assert.equal(result.courseLabel, '비트코인 기초');
    assert.equal(result.videoHref, undefined);
    assert.equal(result.videoEpisode, undefined);
    assert.deepEqual(indexingMetadata(`/academy/bitcoin/${lesson.slug}`, 'https://osey.app', 'public-guides').robots, { index: true, follow: true });
    assert.deepEqual(searchContent(index, `EP1 ${lesson.title}`), []);
  }
  assert.deepEqual(getPublishedVideos(lessons).map(item => item.episodeLabel), ['01', '02', '03', '04', '05', '05-1', '06', '07', '08']);
});

test('Bitcoin IDs cannot alter the existing ODYSSEY reading progress or restored lesson identities', () => {
  const mixedIds = ['05', ...bitcoinLessons.map(item => item.id), '01', '05'];
  assert.deepEqual(normalizeReadingProgress(mixedIds), ['01', '05']);
  for (const lesson of bitcoinLessons) assert.deepEqual(toggleReadingProgress(['01', '05'], lesson.id), ['01', '05']);
  assert.deepEqual(lessons.map(item => item.id), ['01', '02', '03', '04', '05', '06', '07', '08']);
});

test('every lesson source resolves to a public primary reference and quiz answers stay within their options', () => {
  const byId = new Map(bitcoinResources.map(resource => [resource.id, resource]));
  assert.equal(byId.size, bitcoinResources.length);
  assert.equal(new Set(bitcoinResources.map(resource => resource.url)).size, bitcoinResources.length);
  for (const resource of bitcoinResources) {
    const url = new URL(resource.url);
    assert.equal(url.protocol, 'https:', resource.id);
    assert.equal(url.username + url.password, '', resource.id);
    assert.match(resource.checkedAt, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(Number.isNaN(Date.parse(resource.checkedAt)), false, resource.id);
    assert.ok(resource.publisher.trim() && resource.description.trim() && resource.rightsNote.trim(), resource.id);
    assert.doesNotMatch(resource.url, /odyssey|\.pdf.*(?:token|secret)=/i);
  }
  for (const lesson of bitcoinLessons) {
    assert.ok(lesson.sourceIds.length > 0, lesson.slug);
    assert.equal(new Set(lesson.sourceIds).size, lesson.sourceIds.length, lesson.slug);
    for (const sourceId of lesson.sourceIds) assert.equal(byId.get(sourceId)?.kind, 'official', `${lesson.slug}: ${sourceId}`);
    assert.ok(Number.isInteger(lesson.check.correct) && lesson.check.correct >= 0 && lesson.check.correct < lesson.check.options.length, lesson.slug);
    assert.equal(new Set(lesson.check.options).size, lesson.check.options.length, lesson.slug);
    assert.ok(lesson.check.explanation.trim(), lesson.slug);
    assert.ok(Number.isInteger(lesson.minutes) && lesson.minutes > 0, lesson.slug);
  }
  assert.doesNotMatch(JSON.stringify({ bitcoinLessons, bitcoinResources }), /\bV5\b/, 'the Bitcoin course must not use ODYSSEY policy sources');
});

test('the authored Bitcoin unit and fee examples retain consistent arithmetic and qualified supply rules', () => {
  const units = teaching('what-is-bitcoin');
  assert.match(units, /1 BTC는 100,000,000사토시/);
  assert.match(units, /약 2,100만 BTC/);
  const unitExample = units.match(/0\.(\d{8}) BTC와 ([\d,]+)사토시/);
  assert.ok(unitExample);
  assert.equal(BigInt(unitExample[1]), BigInt(unitExample[2].replaceAll(',', '')));
  const feeExample = teaching('transactions-and-fees').match(/(\d+) vB이고 수수료율이 (\d+) sat\/vB라면 수수료는 ([\d,]+)사토시/);
  assert.ok(feeExample);
  assert.equal(Number(feeExample[1]) * Number(feeExample[2]), Number(feeExample[3].replaceAll(',', '')));
  assert.match(units, /공급이 제한된다는 사실이 가격 상승이나 원금 보장을 뜻하지는 않습니다/);
});

test('Bitcoin teaching distinguishes proof of work and full-node verification from staking and guaranteed Lightning service', () => {
  const roles = teaching('blocks-miners-and-nodes');
  assert.match(roles, /작업증명\(PoW\)/);
  assert.match(roles, /스테이킹 방식으로 운영되지 않습니다/);
  assert.match(roles, /풀 노드를 운영한다는 이유만으로 채굴 보상이 생기는 것은 아닙니다/);
  assert.match(roles, /목표 평균은 약 10분/);
  assert.match(roles, /개별 블록이 정확히 10분마다 나오는 것은 아닙니다/);
  assert.match(roles, /ODYSSEY 노드 상품과도 구분/);
  const lightning = teaching('lightning-payments');
  assert.match(lightning, /유동성이 필요/);
  assert.match(lightning, /무료 또는 즉시 성공이 항상 보장되지는 않습니다/);
  assert.match(lightning, /수탁 방식은 사업자의 출금 조건과 보관 위험/);
});
