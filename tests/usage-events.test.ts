import test from 'node:test';
import assert from 'node:assert/strict';
import { isUsageEvent, usageRoute, usageGuideIds } from '../src/i18n/usage-events.ts';
import guides from '../src/data/guides.json' with { type: 'json' };

test('the fixed public guide route list stays in sync when a guide is published', () => {
  assert.deepEqual([...usageGuideIds].sort(), guides.map(guide => guide.id).sort());
  assert.deepEqual(usageRoute('/en/guides/stockfi-overview'), { target: '/guides/stockfi-overview', locale: 'en' });
  assert.equal(usageRoute('/guides/stockfi-overview?q=private'), null);
});

test('route normalization keeps public canonical IDs and locale without accepting arbitrary or queried paths', () => {
  for (const [path, target, locale] of [['/', '/', 'ko'], ['/en', '/', 'en'], ['/zh-CN/guides/node-basics', '/guides/node-basics', 'zh-CN'], ['/ja/academy/05', '/academy/05', 'ja']]) assert.deepEqual(usageRoute(path), { target, locale });
  for (const path of ['/ko/nodes', '/fr/nodes', '/en/private', '/academy/09', '/guides/private', '/search?q=private', '/academy/05#private', '//nodes', '/nodes/']) assert.equal(usageRoute(path), null);
});

test('fixed event schema rejects free text, unknown IDs and additional user fields', () => {
  for (const [event, target] of [['page_view', '/nodes'], ['learning_topic', 'rewards'], ['learning_link', 'ods:lesson:03'], ['learning_link', 'nodes:guide:node-basics'], ['youtube_open', 'mBJbeowHO_I'], ['youtube_open', 'W0BkfjaXuj8'], ['next_lesson', '03'], ['read_mark', '05'], ['inquiry_open', 'email'], ['source_compare_open', 'node-benefits-2026-11']]) assert.equal(isUsageEvent({ event, target, locale: 'id' }), true);
  for (const value of [null, [], { event: 'page_view', target: '/', locale: 'en', query: 'private' }, { event: 'watched', target: '05', locale: 'ko' }, { event: 'youtube_open', target: 'unpublished', locale: 'ko' }, { event: 'learning_link', target: 'nodes:guide:private', locale: 'ko' }, { event: 'learning_link', target: 'nodes:guide:node-basics:extra', locale: 'ko' }, { event: 'read_mark', target: '09', locale: 'ko' }, { event: 'inquiry_open', target: 'private@example.test', locale: 'ko' }, { event: 'page_view', target: '/', locale: 'other' }]) assert.equal(isUsageEvent(value), false);
});


test('new published supplementary video is allowlisted without adding a reading record', () => {
  assert.equal(isUsageEvent({ event: 'youtube_open', target: 'DM4ZV21jXyM', locale: 'ko' }), true);
  assert.equal(isUsageEvent({ event: 'read_mark', target: '06-1', locale: 'ko' }), false);
});


test('real playback events accept only existing public video IDs and the exact anonymous schema', () => {
  for (const event of ['video_start', 'video_complete']) {
    for (const target of ['lgdE_U85d4I', 'ZnJChR1Oc10', 'mBJbeowHO_I', '6fuUSlkWnpc', 'lq0XpqfWpg4', 'DM4ZV21jXyM', 'W0BkfjaXuj8']) {
      assert.equal(isUsageEvent({ event, target, locale: 'ja' }), true);
    }
    for (const target of ['01', 'unpublished', 'https://www.youtube.com/watch?v=lgdE_U85d4I']) {
      assert.equal(isUsageEvent({ event, target, locale: 'ko' }), false);
    }
    assert.equal(isUsageEvent({ event, target: 'lgdE_U85d4I', locale: 'ko', seconds: 100 }), false);
  }
});
