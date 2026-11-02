import assert from 'node:assert/strict';
import test from 'node:test';
import * as resume from '../src/lib/academy-resume.ts';
import { translateSource } from '../scripts/localize-source.mjs';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import * as returns from '../src/lib/academy-return.ts';
import { lessons } from '../src/data/academy.ts';
import { getPublishedVideos } from '../src/lib/academy-videos.ts';
import * as paths from '../src/lib/learning-path-context.ts';
import * as progress from '../src/lib/reading-progress.ts';

const api = resume;
const select = resume.selectAcademyResume;

test('a matching overview resumes02 with its next05 intent and no ordinary-order alternate', () => {
  assert.deepEqual(select('02', ['01'], { id: '02', topic: 'overview' }), {
    mode: 'resume', primaryId: '02', sequentialId: null, topic: 'overview', href: '/academy/02?learning=overview#lesson-summary',
  });
});

test('a read overview02 advances to05 and skips read path items before wrapping to an earlier unread explanation', () => {
  assert.deepEqual(select('02', ['01', '02'], { id: '02', topic: 'overview' }), {
    mode: 'next', primaryId: '05', sequentialId: null, topic: 'overview', href: '/academy/05?learning=overview#lesson-summary',
  });
  assert.equal(select('01', ['01', '02'], { id: '01', topic: 'overview' }).primaryId, '05');
  assert.equal(select('05', ['02', '05'], { id: '05', topic: 'overview' }).primaryId, '01');
});

test('three manual overview marks produce only selected-path completion with its checklist destination', () => {
  assert.deepEqual(select('05', ['01', '02', '05', '05', 'unknown'], { id: '05', topic: 'overview' }), {
    mode: 'path-complete', primaryId: null, sequentialId: null, topic: 'overview', href: '/start#participation-checklist',
  });
  assert.equal(select('05', ['01', '02', '05']).mode, 'next', 'Legacy history still has five unread stories');
});

test('specialist context resumes its lesson and advances into its own existing guide path after a read mark', () => {
  assert.equal(select('05', [], { id: '05', topic: 'nodes' }).href, '/academy/05?learning=nodes#lesson-summary');
  assert.equal(select('05', ['05'], { id: '05', topic: 'nodes' }).href, '/guides/node-basics?learning=nodes');
  assert.equal(select('02', ['02'], { id: '02', topic: 'oneai' }).href, '/guides/oneai-overview?learning=oneai');
});

test('mismatched foreign malformed and URL-bearing stored contexts retain ordinary legacy behavior', () => {
  const legacy = { mode: 'next', primaryId: '03', sequentialId: null };
  for (const context of [null, 'overview', [], { id: '01', topic: 'overview' }, { id: '02', topic: 'nodes' },
    { id: '02', topic: 'constructor' }, { id: '02', topic: 'overview&learning=oneai' },
    { id: '02', topic: 'overview', href: 'https://evil.example/' }, { id: '02', topic: 'overview', version: 9 }]) {
    assert.deepEqual(select('02', ['01', '02'], context), legacy, JSON.stringify(context));
  }
});

test('resume context parsing accepts only matching allowlisted lesson-topic pairs without stored URLs', () => {
  assert.deepEqual(api.parseAcademyResumeContext('{"id":"02","topic":"overview"}', '02'), { id: '02', topic: 'overview' });
  for (const raw of [null, '', '{', 'null', '[]', '"overview"', '{"id":"02"}', '{"id":"02","topic":"nodes"}',
    '{"id":"01","topic":"overview"}', '{"id":"02","topic":"unknown"}', '{"id":"02","topic":"overview","href":"//evil.example"}',
    '{"id":"02","topic":["overview"]}', '{"id":"02","topic":"oneai","topic":"overview"}', '{"id":"01","id":"02","topic":"overview"}', '{"id":"02","topic":"overview"}'.repeat(50)]) {
    assert.equal(api.parseAcademyResumeContext(raw, '02'), null, String(raw));
  }
  assert.equal(api.parseAcademyResumeContext('{"id":"02","topic":"overview"}', 'invalid'), null);
});

test('actual visit URLs record intent only for exact member routes and a single valid query', () => {
  for (const prefix of ['', '/en', '/zh-CN', '/ja', '/es', '/id', '/vi']) {
    assert.deepEqual(api.academyVisitContext('02', `${prefix}/academy/02?learning=overview#lesson-summary`), { id: '02', topic: 'overview' });
  }
  for (const url of ['/academy/02#video-06', '/academy/02', '/academy/02?learning=overview&learning=overview',
    '/academy/02?learning=overview&learning=oneai', '/academy/02?learning=nodes', '/academy/01?learning=overview',
    '/academy/02?learning=overview%ZZ', '/academy/02?learning=overview%00', '/fr/academy/02?learning=overview',
    '/academy/01/../02?learning=overview', 'https://osey.app/academy/02?learning=overview', '//evil.example/academy/02?learning=overview']) {
    assert.equal(api.academyVisitContext('02', url), null, url);
  }
});

test('generated locale resume links keep path queries and the correct prefix without duplicating it', () => {
  const source = readFileSync(new URL('../src/lib/academy-resume.ts', import.meta.url), 'utf8');
  const returnSource = readFileSync(new URL('../src/lib/academy-return.ts', import.meta.url), 'utf8');
  const executableSource = (value: string) => stripTypeScriptTypes(value).replace(/^import[\s\S]*?from ['"][^'"]+['"];\s*/gm, '').replace(/^export /gm, '');
  const imports = { ...paths, ...progress, ...returns };
  for (const locale of ['en', 'zh-CN', 'ja', 'es', 'id', 'vi']) {
    const generatedReturn = executableSource(translateSource(returnSource, { locale, file: 'src/lib/academy-return.ts' }));
    const localizedHref = new Function('lessons', 'getPublishedVideos', 'getLearningTopicForContent', `${generatedReturn}\nreturn academyResultHref;`)(lessons, getPublishedVideos, paths.getLearningTopicForContent);
    const translated = translateSource(source, { locale, file: 'src/lib/academy-resume.ts' });
    const localizedImports = { ...imports, academyResultHref: localizedHref };
    const executable = executableSource(translated);
    const localizedSelect = new Function(...Object.keys(localizedImports), `${executable}\nreturn selectAcademyResume;`)(...Object.values(localizedImports));
    assert.equal(localizedSelect('02', ['01', '02'], { id: '02', topic: 'overview' }).href, `/${locale}/academy/05?learning=overview#lesson-summary`);
    assert.equal(localizedSelect('05', ['01', '02', '05'], { id: '05', topic: 'overview' }).href, `/${locale}/start#participation-checklist`);
    assert.equal(localizedSelect('05', ['05'], { id: '05', topic: 'nodes' }).href, `/${locale}/guides/node-basics?learning=nodes`);
    assert.equal(localizedSelect('05', ['05'], { id: '05', topic: 'nodes', guideId: 'node-conditions' }).href, `/${locale}/guides/node-conditions?learning=nodes`);
  }
});
