import assert from 'node:assert/strict';
import test from 'node:test';
import * as resume from '../src/lib/academy-resume.ts';

test('home and Academy resume the last guide visited inside its selected topic', () => {
  const context = { id: '05', topic: 'nodes', guideId: 'node-conditions' };
  const selected = resume.selectAcademyResume('05', ['05'], context);
  assert.equal(selected.href, '/guides/node-conditions?learning=nodes');
  assert.equal(selected.mode, 'resume');
  const home = resume.selectHomeAcademyContinuation('05', ['05'], context);
  assert.equal(home.kind, 'guide');
  assert.equal(home.id, 'node-conditions');
  assert.equal(home.path?.index, 2);
  assert.equal(home.path?.total, 3);
});

test('a visited guide is not treated as a completed guide or an automatic next step', () => {
  const context = { id: '04', topic: 'staking', guideId: 'staking-terms' };
  assert.equal(resume.selectAcademyResume('04', [], context).href, '/guides/staking-terms?learning=staking');
  assert.equal(resume.selectAcademyResume('04', ['04'], context).href, '/guides/staking-terms?learning=staking');
  assert.deepEqual(resume.parseAcademyResumeContext(JSON.stringify(context), '04'), context);
});

test('guide history rejects wrong-topic, URL-bearing, duplicate and extra stored fields', () => {
  for (const context of [
    { id: '05', topic: 'nodes', guideId: 'staking-terms' },
    { id: '05', topic: 'nodes', guideId: '/guides/node-conditions' },
    { id: '05', topic: 'nodes', guideId: '//evil.example' },
    { id: '02', topic: 'overview', guideId: 'node-basics' },
    { id: '05', topic: 'nodes', guideId: 'node-conditions', href: '/guides/node-conditions' },
  ]) assert.equal(resume.parseAcademyResumeContext(JSON.stringify(context), context.id), null);
  assert.equal(resume.parseAcademyResumeContext('{"id":"05","topic":"nodes","guideId":"node-basics","guideId":"node-conditions"}', '05'), null);
  assert.deepEqual(resume.parseAcademyResumeContext('{"id":"05","topic":"nodes"}', '05'), { id: '05', topic: 'nodes' });
});

test('guide visits record only exact member routes with one valid topic in all seven locales', () => {
  for (const prefix of ['', '/en', '/zh-CN', '/ja', '/es', '/id', '/vi']) {
    assert.deepEqual(resume.academyGuideVisitContext('node-conditions', `${prefix}/guides/node-conditions?learning=nodes`), {
      id: '05', topic: 'nodes', guideId: 'node-conditions',
    });
  }
  for (const url of ['/guides/node-conditions', '/guides/node-conditions?learning=staking',
    '/guides/node-conditions?learning=nodes&learning=nodes', '/guides/node-basics?learning=nodes',
    '/fr/guides/node-conditions?learning=nodes', '/guides/node-basics/../node-conditions?learning=nodes',
    '//evil.example/guides/node-conditions?learning=nodes']) {
    assert.equal(resume.academyGuideVisitContext('node-conditions', url), null, url);
  }
});
