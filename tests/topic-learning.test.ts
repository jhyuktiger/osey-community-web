import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lessons } from '../src/data/academy.ts';
import { LOCALES } from '../src/i18n/locales.ts';
import { getTopicLearningLinks, getTopicLearningPath, learningTopicIds } from '../src/i18n/topic-learning.ts';

const guides = JSON.parse(readFileSync(new URL('../src/data/guides.json', import.meta.url), 'utf8')) as { id: string; title: string }[];

test('beginner recommendations resolve three lessons while specialist topics retain a lesson and two guides', () => {
  for (const topic of learningTopicIds) {
    const links = getTopicLearningLinks(topic, lessons, guides, 'ko');
    assert.equal(links.length, 3, topic);
    assert.equal(links.filter(link => link.kind === 'lesson').length, topic === 'overview' ? 3 : 1, topic);
    assert.equal(links.filter(link => link.kind === 'guide').length, topic === 'overview' ? 0 : 2, topic);
    assert.equal(new Set(links.map(link => link.href)).size, 3, topic);
    assert.ok(links.every(link => link.title.trim().length > 0), topic);
  }
});

test('each selected interest links its matching lesson and guides in every locale', () => {
  const destinations = [
    { topic: 'overview', paths: ['/academy/01', '/academy/02', '/academy/05'] },
    { topic: 'nodes', paths: ['/academy/05', '/guides/node-basics', '/guides/node-conditions'] },
    { topic: 'ods', paths: ['/academy/03', '/guides/issuance-supply', '/guides/computing-power'] },
    { topic: 'staking', paths: ['/academy/04', '/guides/staking-terms', '/guides/staking-howto'] },
    { topic: 'rewards', paths: ['/academy/06', '/guides/vip-rewards', '/guides/reward-weights'] },
    { topic: 'oneai', paths: ['/academy/02', '/guides/oneai-overview', '/guides/signup-guide'] },
  ];
  for (const locale of LOCALES) {
    const prefix = locale === 'ko' ? '' : `/${locale}`;
    for (const { topic, paths } of destinations) {
      const links = getTopicLearningLinks(topic, lessons, guides, locale);
      assert.deepEqual(links.map(link => link.href), paths.map(path => `${prefix}${path}?learning=${topic}${path.startsWith('/academy/') ? '#lesson-summary' : ''}`), `${locale}/${topic}`);
    }
  }
});

test('recommendations use supplied translated titles even when content is in a different order', () => {
  const translatedLessons = [{ id: '05', title: 'Node learning summary' }];
  const translatedGuides = [{ id: 'node-conditions', title: 'Conditions' }, { id: 'node-basics', title: 'Compare nodes' }];
  const links = getTopicLearningLinks('nodes', translatedLessons, translatedGuides, 'en');
  assert.deepEqual(links.map(link => link.title), ['Node learning summary', 'Compare nodes', 'Conditions']);
  assert.equal(translatedGuides[0].id, 'node-conditions');
});

test('unknown interests recover to overview, and missing content never creates a broken recommendation', () => {
  assert.deepEqual(getTopicLearningPath('unrecognized'), getTopicLearningPath('overview'));
  assert.deepEqual(getTopicLearningLinks('staking', [], [], 'en'), []);
  const links = getTopicLearningLinks('staking', [{ id: '04', title: 'Staking summary' }], [], 'en');
  assert.deepEqual(links, [{ kind: 'lesson', id: '04', title: 'Staking summary', href: '/en/academy/04?learning=staking#lesson-summary' }]);
});
