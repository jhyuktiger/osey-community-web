import assert from 'node:assert/strict';
import test from 'node:test';
import { bitcoinLessons } from '../src/data/bitcoin-academy.ts';
import { bitcoinLessonConnections } from '../src/data/bitcoin-lesson-connections.ts';
import { bitcoinStudyGuides } from '../src/data/bitcoin-study.ts';

test('each basic lesson offers one or two distinct published topics', () => {
  assert.deepEqual(Object.keys(bitcoinLessonConnections).sort(), bitcoinLessons.map(lesson => lesson.id).sort());
  for (const lesson of bitcoinLessons) {
    const destinations = bitcoinLessonConnections[lesson.id];
    assert.ok(destinations.length >= 1 && destinations.length <= 2, lesson.id);
    assert.equal(new Set(destinations).size, destinations.length, `${lesson.id}: duplicate topic`);
    for (const slug of destinations) {
      const matches = bitcoinStudyGuides.filter(guide => guide.slug === slug);
      assert.equal(matches.length, 1, `${lesson.id}: unpublished topic ${slug}`);
      assert.ok(matches[0].title.trim(), `${lesson.id}: destination needs a readable title`);
    }
  }
});

test('topic connections preserve the basic course sequence', () => {
  assert.deepEqual(bitcoinLessons.map(lesson => lesson.slug), [
    'money-and-trust', 'what-is-bitcoin', 'blocks-miners-and-nodes', 'wallets-and-keys',
    'transactions-and-fees', 'lightning-payments', 'risks-and-scams', 'reading-and-verifying',
  ]);
  for (const lesson of bitcoinLessons) {
    assert.equal(lesson.id, `btc-${lesson.slug}`);
    assert.ok(bitcoinLessonConnections[lesson.id]?.length, `${lesson.slug}: missing optional topics`);
  }
});
