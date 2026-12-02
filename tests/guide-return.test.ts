import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getGuideReturnTarget, guideListReturnTarget, guideResultHref, parseGuideListPosition } from '../src/lib/guide-return.ts';

test('return URLs keep every supported library condition in a canonical internal route', () => {
  assert.equal(getGuideReturnTarget('/guides?saved=1&view=grid&q=node&recent=1&sort=title&topic=nodes&stage=nodes&other=ignored'), '/guides?q=node&stage=nodes&topic=nodes&sort=title&recent=1&saved=1&view=grid');
  assert.equal(guideListReturnTarget({ q: '가입 지갑', stage: 'start', topic: 'wallet', sort: 'updated', recent: true, saved: true, view: 'grid' }), '/guides?q=%EA%B0%80%EC%9E%85+%EC%A7%80%EA%B0%91&stage=start&topic=wallet&sort=updated&recent=1&saved=1&view=grid');
});

test('return URLs reject external, normalized, encoded and unrelated destinations', () => {
  for (const value of [null, '', 'https://example.com/guides?q=node', '//example.com/guides', '/guides/../nodes', '/guides//', '/guides/other', '/nodes?q=node', '%2Fguides%3Fq%3Dnode', '/%67uides?q=node', '/guides#other', '/guides\\?q=node', '/guides\n?q=node']) {
    assert.equal(getGuideReturnTarget(value), '/guides', String(value));
  }
});

test('query normalization bounds search and discards unknown values without adding defaults', () => {
  assert.equal(getGuideReturnTarget('/guides?stage=bad&topic=bad&sort=bad&saved=true&recent=on&view=bad&from=%2Fnode'), '/guides');
  assert.equal(getGuideReturnTarget('/guides?stage=all&topic=all&sort=recommended&view=list'), '/guides');
  assert.equal(getGuideReturnTarget('/guides?mode=grid&q=first&q=second'), '/guides?q=first&view=grid');
  const long = getGuideReturnTarget(`/guides?q=${'가'.repeat(170)}`);
  assert.equal(new URLSearchParams(long.split('?')[1]).get('q'), '가'.repeat(160));
});

test('guide detail links encode a validated return route once and reject unknown guide IDs', () => {
  assert.equal(guideResultHref('node-basics', '/guides?q=node&topic=nodes&view=grid'), '/guides/node-basics?from=%2Fguides%3Fq%3Dnode%26topic%3Dnodes%26view%3Dgrid');
  assert.equal(guideResultHref('node-basics', '//example.com'), '/guides/node-basics?from=%2Fguides');
  assert.equal(guideResultHref('../nodes', '/guides'), '/guides');
});

test('explicit full-library state survives canonical detail and list returns', () => {
  assert.equal(getGuideReturnTarget('/guides?expanded=1&view=grid&q=wallet'), '/guides?q=wallet&view=grid&expanded=1');
  assert.equal(guideListReturnTarget({ q: '', stage: 'all', topic: 'all', sort: 'recommended', recent: false, saved: false, view: 'list', expanded: true }), '/guides?expanded=1');
  assert.equal(guideResultHref('node-basics', '/guides?expanded=1'), '/guides/node-basics?from=%2Fguides%3Fexpanded%3D1');
  assert.equal(getGuideReturnTarget('/guides?expanded=true'), '/guides');
  assert.equal(getGuideReturnTarget('/guides?expanded=0'), '/guides');
});

test('list position accepts only published guide IDs, canonical routes and finite bounded coordinates', () => {
  assert.deepEqual(parseGuideListPosition(JSON.stringify({ id: 'node-basics', target: '/guides?view=grid&q=node', scrollY: 960, offset: 120, extra: 'discard' })), { id: 'node-basics', target: '/guides?q=node&view=grid', scrollY: 960, offset: 120 });
  for (const record of [null, {}, { id: 'unknown', target: '/guides', scrollY: 0, offset: 0 }, { id: 'node-basics', target: 'https://example.com', scrollY: 0, offset: 0 }, { id: 'node-basics', target: '/guides', scrollY: -1, offset: 0 }, { id: 'node-basics', target: '/guides', scrollY: 100001, offset: 0 }, { id: 'node-basics', target: '/guides', scrollY: 1, offset: 10001 }, { id: 'node-basics', target: '/guides', scrollY: '1', offset: 0 }]) {
    assert.equal(parseGuideListPosition(JSON.stringify(record)), null);
  }
  assert.equal(parseGuideListPosition('broken JSON'), null);
  assert.equal(parseGuideListPosition(null), null);
});
