import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Guide } from '../src/data/content.ts';
import { filterGuides, getFilterRecoveries, type GuideFilters } from '../src/lib/guide-filters.ts';

const today = Date.parse('2026-10-15T12:00:00+09:00');
const defaults: GuideFilters = { q: '', stage: 'all', topic: 'all', sort: 'recommended', recent: false, saved: false };
const make = (id: string, stage: string, topic: string, updatedAt = '2026-10-15'): Guide => ({
  id, title: `공통 ${id}`, stage, topic, updatedAt, desc: '', lead: '', tags: [], sections: [], kind: '안내', minutes: 3, source: '승인 자료',
});
const fixtures = [make('a', 'understand', 'nodes'), make('b', 'understand', 'nodes'), make('c', 'start', 'token'), make('d', 'start', 'token'), make('e', 'start', 'token')];

test('recovery removes exactly one condition, keeps query and ranks by real count', () => {
  const state = { ...defaults, q: '공통', stage: 'understand', topic: 'token' };
  assert.equal(filterGuides(fixtures, state, today).length, 0);
  assert.deepEqual(getFilterRecoveries(fixtures, state, today), [{ filter: 'stage', count: 3 }, { filter: 'topic', count: 2 }]);
  assert.deepEqual(getFilterRecoveries(fixtures, { ...state, q: '없는단어' }, today), []);
  assert.deepEqual(getFilterRecoveries(fixtures, defaults, today), []);
});

test('suggestions keep saved and recent restrictions and only include positive real results', () => {
  const state = { ...defaults, q: '공통', stage: 'understand', topic: 'token', saved: true, recent: true };
  assert.deepEqual(getFilterRecoveries(fixtures, state, today, ['a', 'c']), [{ filter: 'stage', count: 1 }, { filter: 'topic', count: 1 }]);
  assert.deepEqual(getFilterRecoveries(fixtures, { ...defaults, saved: true }, today, []), [{ filter: 'saved', count: 5 }]);
  assert.deepEqual(getFilterRecoveries(fixtures, { ...defaults, q: '공통 a', saved: true }, today, ['c']), [{ filter: 'saved', count: 1 }]);
});

test('recent results handle Seoul cutoff, future dates and unknown clock without guessing counts', () => {
  const clock = Date.parse('2026-10-15T00:00:00+09:00');
  const catalog = [make('old', 'start', 'nodes', '2026-09-14'), make('edge', 'start', 'nodes', '2026-09-15'), make('future', 'start', 'nodes', '2026-10-16')];
  assert.deepEqual(filterGuides(catalog, { ...defaults, recent: true }, clock).map(g => g.id), ['edge']);
  assert.deepEqual(filterGuides(catalog, { ...defaults, recent: true }, null), []);
  assert.deepEqual(getFilterRecoveries(catalog, { ...defaults, q: '공통 old', recent: true }, clock), [{ filter: 'recent', count: 1 }]);
});

test('saved filtering ignores unknown IDs, deduplicates and retains requested sort without mutating catalog', () => {
  const catalog = [make('나', 'start', 'nodes', '2026-10-14'), make('가', 'start', 'nodes', '2026-10-15')];
  assert.deepEqual(filterGuides(catalog, { ...defaults, saved: true, sort: 'title' }, today, ['가', '나', '가', '<bad>']).map(g => g.id), ['가', '나']);
  assert.deepEqual(filterGuides(catalog, { ...defaults, sort: 'updated' }, today).map(g => g.id), ['가', '나']);
  assert.deepEqual(catalog.map(g => g.id), ['나', '가']);
});

test('actual guide search preserves bilingual aliases, visible tables and no schema-key results', () => {
  const guides = JSON.parse(readFileSync(new URL('../src/data/guides.json', import.meta.url), 'utf8'));
  const ids = (q: string) => filterGuides(guides, { ...defaults, q }, today).map(g => g.id);
  assert.deepEqual(ids('노드'), ids('node'));
  assert.ok(ids('node explorer').includes('node-basics'));
  assert.deepEqual(ids('headers'), []);
  assert.deepEqual(filterGuides(guides, defaults, today).map(guide => guide.id), guides.map((guide: Guide) => guide.id));
});
