import assert from 'node:assert/strict';
import test from 'node:test';
import sourceMap from '../assets/content/bitcoin-expansion-source-map.json' with { type: 'json' };
import { bitcoinAllSources, bitcoinStudyGuides, bitcoinStudyGroups, bitcoinStudySource } from '../src/data/bitcoin-study.ts';
import { bitcoinLessons } from '../src/data/bitcoin-academy.ts';
import { createBitcoinProgressStore, BITCOIN_PROGRESS_KEY } from '../src/lib/bitcoin-progress.ts';
import { indexingMetadata } from '../src/lib/indexing-policy.ts';
import { safeExternalUrl } from '../src/lib/safety.ts';

test('every published topic resolves its group, original sources and related destinations', () => {
  assert.equal(bitcoinStudyGuides.length, 18);
  assert.equal(new Set(bitcoinStudyGuides.map(item => item.id)).size, 18);
  assert.equal(new Set(bitcoinStudyGuides.map(item => item.slug)).size, 18);
  for (const guide of bitcoinStudyGuides) {
    assert.ok(bitcoinStudyGroups.some(group => group.id === guide.group), guide.slug);
    assert.ok(guide.sections.length >= 3 && guide.sections.every(section => section.paragraphs.some(text => text.trim())), guide.slug);
    assert.ok(guide.sourceIds.length >= 2, `${guide.slug}: source trail`);
    for (const id of guide.sourceIds) assert.ok(bitcoinStudySource(id), `${guide.slug}: missing source ${id}`);
    for (const related of guide.related) {
      assert.notEqual(guide.slug, related);
      assert.ok(bitcoinStudyGuides.some(item => item.slug === related), `${guide.slug}: broken destination ${related}`);
    }
  }
  assert.equal(new Set(bitcoinAllSources.map(source => source.id)).size, bitcoinAllSources.length);
  assert.equal(new Set(bitcoinAllSources.map(source => source.url)).size, bitcoinAllSources.length);
  for (const source of bitcoinAllSources) {
    assert.equal(safeExternalUrl(source.url), source.url, `${source.id}: blocked reference`);
    assert.equal(safeExternalUrl(`${source.url}?action=edit`), null, `${source.id}: exact read-only reference only`);
  }
});

test('all twenty research categories lead to real topics without implying item-level review', () => {
  assert.equal(sourceMap.categories.length, 20);
  const routes = new Set(bitcoinStudyGuides.map(guide => `/academy/bitcoin/topics/${guide.slug}`));
  for (const category of sourceMap.categories) {
    assert.equal(category.individualItems, 'not-all-reviewed');
    for (const path of category.destinations) assert.ok(routes.has(path), `${category.title}: ${path}`);
  }
});

test('topics are indexed by exact approval while unknown topics remain excluded', () => {
  for (const guide of bitcoinStudyGuides) {
    const path = `/academy/bitcoin/topics/${guide.slug}`;
    const metadata = indexingMetadata(path, 'https://osey.app', 'public-guides');
    assert.deepEqual(metadata.robots, { index: true, follow: true });
    assert.equal(Object.keys(metadata.alternates!.languages!).length, 8, 'seven languages plus x-default');
    assert.deepEqual(indexingMetadata(`${path}/private`, 'https://osey.app', 'public-guides').robots, { index: false, follow: false });
  }
  assert.deepEqual(indexingMetadata('/academy/bitcoin/topics/not-published', 'https://osey.app', 'public-guides').robots, { index: false, follow: false });
});

test('new topics cannot alter saved beginner or ODYSSEY learning state', () => {
  const saved = JSON.stringify({ readIds: [bitcoinLessons[0].id], lastVisitedId: bitcoinLessons[1].id });
  const values = new Map([[BITCOIN_PROGRESS_KEY, saved], ['odyssey-osey-reading-progress-v1', '["01","05"]']]);
  const store = createBitcoinProgressStore(() => ({ getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) }));
  store.refresh();
  for (const topic of bitcoinStudyGuides) { store.visit(topic.id); store.toggleRead(topic.id); }
  assert.equal(values.get(BITCOIN_PROGRESS_KEY), saved);
  assert.equal(values.get('odyssey-osey-reading-progress-v1'), '["01","05"]');
  assert.equal(bitcoinLessons.length, 8);
  assert.deepEqual(store.getSnapshot().readIds, [bitcoinLessons[0].id]);
});
