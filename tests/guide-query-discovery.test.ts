import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import type { Guide } from '../src/data/content.ts';
import { filterGuides, getFilterRecoveries, type GuideFilters } from '../src/lib/guide-filters.ts';

const defaults: GuideFilters = { q: '', stage: 'all', topic: 'all', sort: 'recommended', recent: false, saved: false };
const catalog: Guide[] = JSON.parse(readFileSync(fileURLToPath(new URL('../src/data/guides.json', import.meta.url)), 'utf8'));
const make = (id: string, title: string, patch: Partial<Guide> = {}): Guide => ({
  id, title, stage: 'understand', topic: 'project', updatedAt: '2026-11-01', desc: '', lead: '', tags: [], sections: [], kind: '안내', minutes: 3, source: '승인 자료', ...patch,
});
const ids = (guides: readonly Guide[], patch: Partial<GuideFilters> = {}, saved: string[] = []) => filterGuides(guides, { ...defaults, ...patch }, Date.parse('2026-11-09T12:00:00+09:00'), saved).map(guide => guide.id);

test('recommended node searches surface the comparison and title matches ahead of body-only mentions', () => {
  assert.deepEqual(ids(catalog, { q: '노드' }).slice(0, 4), ['node-basics', 'node-purchase', 'computing-power', 'node-conditions']);
  assert.deepEqual(ids(catalog, { q: '노드' }), ids(catalog, { q: 'node' }), 'Bilingual aliases keep identical result order');
});

test('recommended relevance keeps exact titles, full title matches, exact topic tags and body matches in stable tiers', () => {
  const guides = [
    make('body-a', '배경 안내', { desc: '노드를 비교합니다.' }),
    make('topic-a', '참여 안내', { tags: ['노드'] }),
    make('title-a', '네 가지 노드 비교'),
    make('body-b', '다른 배경', { lead: '노드를 설명합니다.' }),
    make('title-b', '노드 구매'),
    make('exact-title', '노드'),
    make('topic-b', '선택 안내', { aliases: ['node'] }),
  ];
  assert.deepEqual(ids(guides, { q: 'node' }), ['exact-title', 'title-a', 'title-b', 'topic-a', 'topic-b', 'body-a', 'body-b']);
  assert.deepEqual(ids(guides, { q: '노드 비교' }), ['title-a', 'body-a'], 'Only matching records are ranked');
  assert.deepEqual(ids(guides), guides.map(guide => guide.id), 'No-query curated order is untouched');
  assert.deepEqual(ids(guides, { q: '   ' }), guides.map(guide => guide.id), 'Whitespace is not a relevance query');
  assert.deepEqual(guides.map(guide => guide.id), ['body-a', 'topic-a', 'title-a', 'body-b', 'title-b', 'exact-title', 'topic-b'], 'Ranking never mutates the catalog');
});

test('explicit title and updated sorts override query relevance and retain saved-filter guards', () => {
  const guides = [
    make('body', '가 안내', { desc: 'node', updatedAt: '2026-11-08' }),
    make('title', '노드', { updatedAt: '2026-11-01' }),
    make('tag', '나 안내', { tags: ['node'], stage: 'start', updatedAt: '2026-11-04' }),
  ];
  assert.deepEqual(ids(guides, { q: 'node', sort: 'title' }), ['body', 'tag', 'title']);
  assert.deepEqual(ids(guides, { q: 'node', sort: 'updated' }), ['body', 'tag', 'title']);
  assert.deepEqual(ids(guides, { q: 'node', saved: true }, ['body', 'unknown', 'body']), ['body']);
  assert.deepEqual(ids(guides, { q: 'node', stage: 'start', saved: true }, ['body']), []);
  assert.deepEqual(getFilterRecoveries(guides, { ...defaults, q: 'node', stage: 'start', saved: true }, null, ['body']), [{ filter: 'stage', count: 1 }, { filter: 'saved', count: 1 }]);
});

test('a recognized full question prioritizes its intended guide over incidental literal wording', () => {
  const guides = [make('incidental', '노드가 뭐야'), make('node-basics', '네 가지 노드 비교')];
  assert.deepEqual(ids(guides, { q: '노드가 뭐야' }), ['node-basics', 'incidental']);
});

test('an exact guide topic outranks incidental body mentions without requiring a duplicate tag', () => {
  const guides = [
    make('body', '프로젝트 배경', { desc: '노드의 역할' }),
    make('topic', '참여 종류 비교', { topic: 'nodes', desc: '노드의 역할' }),
  ];
  assert.deepEqual(ids(guides, { q: '노드' }), ['topic', 'body']);
});

test('Bitcoin queries get a separate learning route in every search language without becoming catalog records', async () => {
  const api = await import('../src/i18n/guide-discovery.ts').catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
    return { isBitcoinGuideQuery: undefined };
  });
  assert.equal(typeof api.isBitcoinGuideQuery, 'function', 'Bitcoin discovery must recognize the separate learning scope');
  for (const query of ['비트코인', '비트코인 기초', 'Bitcoin basics', 'BITCOIN', 'BTC', '比特币基础', '比特幣', 'ビットコインの基礎', 'Conceptos básicos de Bitcoin', 'Dasar Bitcoin', 'kiến thức cơ bản về Bitcoin']) {
    assert.equal(api.isBitcoinGuideQuery!(query), true, query);
  }
  for (const query of ['', '   ', '노드', '지갑', '비트', 'alphabetcoin', 'btcash']) assert.equal(api.isBitcoinGuideQuery!(query), false, query);
  assert.deepEqual(ids(catalog, { q: '비트코인' }), [], 'The separate Bitcoin course does not enter the ODYSSEY guide catalog');
});
