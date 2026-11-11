import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Guide } from '../src/data/content.ts';
import { filterGuides, type GuideFilters } from '../src/lib/guide-filters.ts';
const catalog: Guide[] = JSON.parse(readFileSync(new URL('../src/data/guides.json', import.meta.url), 'utf8'));
const defaults: GuideFilters = { q: '', stage: 'all', topic: 'all', sort: 'recommended', recent: false, saved: false };
const ids = (patch: Partial<GuideFilters>, saved: string[] = []) => filterGuides(catalog, { ...defaults, ...patch }, Date.parse('2026-10-18'), saved).map(guide => guide.id);
test('가입·지갑 presents both prerequisites and signup in published order', () => {
  assert.deepEqual(ids({ topic: 'wallet' }), ['wallet-check', 'signup-guide']);
});
test('node comparison contains node decisions and source help belongs to updates', () => {
  assert.deepEqual(ids({ stage: 'nodes' }), ['node-basics', 'node-conditions']);
  assert.deepEqual(ids({ stage: 'updates' }), ['update-check', 'reading-sources', 'global-meeting-2026-11-10']);
});
test('saved filtering intersects the actual catalog topic and preserves every published identity', () => {
  assert.deepEqual(ids({}), catalog.map(guide => guide.id));
  assert.equal(new Set(catalog.map(guide => guide.id)).size, catalog.length);
  assert.deepEqual(ids({ topic: 'wallet', saved: true }, ['signup-guide', 'node-basics']), ['signup-guide']);
});
