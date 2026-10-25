import test from 'node:test';
import assert from 'node:assert/strict';
import { LOCALES, languageHref } from '../src/i18n/locales.ts';
import {
  getLearningPathContext,
  getLearningTopicFromUrl,
  getLearningTopicForContent,
  learningTopicSelectionHref,
} from '../src/lib/learning-path-context.ts';

// A lost or permissive query parse would silently select a different reading path.
test('start selection accepts one known topic only on a local start route', () => {
  assert.equal(getLearningTopicFromUrl('/start?topic=nodes#learning-interests'), 'nodes');
  assert.equal(getLearningTopicFromUrl('/en/start?topic=ods'), 'ods');
  for (const url of [
    '/start', '/start?topic=', '/start?topic=unknown', '/start?topic=constructor',
    '/start?topic=nodes&topic=nodes', '/start?topic=nodes&topic=ods',
    '/start?topic=nodes%ZZ', '/start?topic=%E0%A4%A', '/start?topic=nodes%00',
    '/academy/05?topic=nodes', '/fr/start?topic=nodes',
    '/other/../start?topic=nodes', '/%2e/start?topic=nodes',
    'https://osey.app/start?topic=nodes', 'https://evil.example/start?topic=nodes',
    '//evil.example/start?topic=nodes', '/\\evil.example/start?topic=nodes',
  ]) assert.equal(getLearningTopicFromUrl(url), null, url);
});

test('topic button URLs are canonical and remain in the current supported locale', () => {
  assert.equal(learningTopicSelectionHref('/start', 'nodes'), '/start?topic=nodes#learning-interests');
  assert.equal(learningTopicSelectionHref('/es/start?topic=nodes&from=https%3A%2F%2Fevil.example', 'ods'), '/es/start?topic=ods#learning-interests');
  assert.equal(learningTopicSelectionHref('/academy', 'nodes'), null);
  assert.equal(learningTopicSelectionHref('/start', 'invalid'), null);
});

test('a topic is valid only for an actual item in that reading path', () => {
  assert.equal(getLearningTopicForContent('nodes', 'lesson', '05'), 'nodes');
  assert.equal(getLearningTopicForContent('nodes', 'guide', 'node-basics'), 'nodes');
  for (const topic of ['', 'unknown', 'constructor', 'nodes&learning=ods']) assert.equal(getLearningTopicForContent(topic, 'lesson', '05'), null);
  assert.equal(getLearningTopicForContent('nodes', 'lesson', '01'), null);
  assert.equal(getLearningTopicForContent('nodes', 'guide', 'issuance-supply'), null);
});

test('ODS continues from issuance supply to computing power and ends at its selected topic', () => {
  const middle = getLearningPathContext('/guides/issuance-supply?learning=ods', 'guide', 'issuance-supply', 'ko');
  assert.deepEqual(middle, {
    topic: 'ods', index: 1, total: 3, returnHref: '/start?topic=ods#learning-interests',
    finishHref: '/start?topic=ods#learning-interests',
    previous: { kind: 'lesson', id: '03', href: '/academy/03?learning=ods#lesson-summary' },
    next: { kind: 'guide', id: 'computing-power', href: '/guides/computing-power?learning=ods' },
  });
  const terminal = getLearningPathContext('/en/guides/computing-power?learning=ods', 'guide', 'computing-power', 'en');
  assert.equal(terminal?.next, null);
  assert.equal(terminal?.index, 2);
  assert.equal(terminal?.returnHref, '/en/start?topic=ods#learning-interests');
});

test('beginner overview continues through project, OneAI and node conditions before the participation checklist in every locale', () => {
  for (const locale of LOCALES) {
    const prefix = locale === 'ko' ? '' : `/${locale}`;
    const initial = getLearningPathContext(`${prefix}/academy/01?learning=overview#lesson-summary`, 'lesson', '01', locale);
    assert.equal(initial?.previous, null, locale);
    assert.equal(initial?.next?.href, `${prefix}/academy/02?learning=overview#lesson-summary`, locale);
    const middle = getLearningPathContext(initial!.next!.href, 'lesson', '02', locale);
    assert.equal(middle?.index, 1, locale);
    assert.equal(middle?.previous?.href, `${prefix}/academy/01?learning=overview#lesson-summary`, locale);
    assert.equal(middle?.next?.href, `${prefix}/academy/05?learning=overview#lesson-summary`, locale);
    const terminal = getLearningPathContext(middle!.next!.href, 'lesson', '05', locale);
    assert.equal(terminal?.index, 2, locale);
    assert.equal(terminal?.total, 3, locale);
    assert.equal(terminal?.previous?.href, `${prefix}/academy/02?learning=overview#lesson-summary`, locale);
    assert.equal(terminal?.next, null, locale);
    assert.equal(terminal?.finishHref, `${prefix}/start#participation-checklist`, locale);
    assert.equal(terminal?.returnHref, `${prefix}/start?topic=overview#learning-interests`, locale);
  }
});

test('specialist topics keep all three destinations, summary entry and exact return across locales', () => {
  const paths = [
    ['nodes', '05', 'node-basics', 'node-conditions'],
    ['ods', '03', 'issuance-supply', 'computing-power'],
    ['staking', '04', 'staking-terms', 'staking-howto'],
    ['rewards', '06', 'vip-rewards', 'reward-weights'],
    ['oneai', '02', 'oneai-overview', 'signup-guide'],
  ];
  for (const locale of LOCALES) {
    const prefix = locale === 'ko' ? '' : `/${locale}`;
    for (const [topic, lesson, first, last] of paths) {
      const initial = getLearningPathContext(`${prefix}/academy/${lesson}?learning=${topic}#lesson-summary`, 'lesson', lesson, locale);
      assert.equal(initial?.previous, null, `${locale}/${topic}`);
      assert.equal(initial?.next?.href, `${prefix}/guides/${first}?learning=${topic}`);
      const middle = getLearningPathContext(initial!.next!.href, 'guide', first, locale);
      assert.equal(middle?.previous?.href, `${prefix}/academy/${lesson}?learning=${topic}#lesson-summary`);
      assert.equal(middle?.next?.href, `${prefix}/guides/${last}?learning=${topic}`);
      const terminal = getLearningPathContext(middle!.next!.href, 'guide', last, locale);
      assert.equal(terminal?.next, null);
      assert.equal(terminal?.returnHref, `${prefix}/start?topic=${topic}#learning-interests`);
      assert.equal(terminal?.finishHref, `${prefix}/start?topic=${topic}#learning-interests`);
    }
  }
});

test('duplicate malformed wrong-page external and mismatched locale contexts use ordinary navigation', () => {
  for (const url of [
    '/academy/05', '/academy/05?learning=', '/academy/05?learning=oneai',
    '/academy/05?learning=nodes&learning=nodes', '/academy/05?learning=nodes&learning=ods',
    '/academy/05?learning=nodes%ZZ', '/academy/05?learning=nodes%00',
    '/academy/01?learning=nodes', '/guides/node-basics?learning=nodes',
    '/academy/01/../05?learning=nodes', '/academy/%2e/05?learning=nodes',
    '/fr/academy/05?learning=nodes', '/en/academy/05?learning=nodes',
    'https://evil.example/academy/05?learning=nodes', '//evil.example/academy/05?learning=nodes',
    '/academy/05?from=%2Fstart%3Ftopic%3Dnodes',
  ]) assert.equal(getLearningPathContext(url, 'lesson', '05', 'ko'), null, url);
});

test('stale guide links and malformed overview intent never activate the beginner sequence', () => {
  const cases = [
    { url: '/guides/botchain-carypact?learning=overview', kind: 'guide', id: 'botchain-carypact' },
    { url: '/guides/project-overview?learning=overview', kind: 'guide', id: 'project-overview' },
    { url: '/academy/06?learning=overview', kind: 'lesson', id: '06' },
    { url: '/academy/02?learning=overview&learning=overview', kind: 'lesson', id: '02' },
    { url: '/academy/02?learning=overview&learning=oneai', kind: 'lesson', id: '02' },
    { url: '/academy/02?learning=overview%ZZ', kind: 'lesson', id: '02' },
    { url: '/academy/02?learning=overview%00', kind: 'lesson', id: '02' },
    { url: '/academy/02?learning=unknown', kind: 'lesson', id: '02' },
    { url: '/en/academy/02?learning=overview', kind: 'lesson', id: '02' },
    { url: 'https://evil.example/academy/02?learning=overview', kind: 'lesson', id: '02' },
  ] as const;
  for (const { url, kind, id } of cases) assert.equal(getLearningPathContext(url, kind, id, 'ko'), null, url);
});

test('language switching preserves valid topic intent and removes invalid query context', () => {
  assert.equal(languageHref('/start?topic=nodes#learning-interests', 'ja'), '/ja/start?topic=nodes#learning-interests');
  assert.equal(languageHref('/guides/issuance-supply?learning=ods', 'en'), '/en/guides/issuance-supply?learning=ods');
  assert.equal(languageHref('/academy/05?learning=nodes#lesson-summary', 'es'), '/es/academy/05?learning=nodes#lesson-summary');
  assert.equal(languageHref('/academy/02?learning=overview#lesson-summary', 'ja'), '/ja/academy/02?learning=overview#lesson-summary');
  assert.equal(languageHref('/en/academy/05?learning=overview#lesson-summary', 'ko'), '/academy/05?learning=overview#lesson-summary');
  for (const current of ['/start?topic=nodes&topic=ods', '/start?learning=nodes', '/academy/01?learning=nodes', '/academy/05?learning=nodes%ZZ', '/guides/project-overview?learning=overview']) {
    const result = new URL(languageHref(current, 'en'), 'https://osey.app');
    assert.equal(result.searchParams.has('topic'), false, current);
    assert.equal(result.searchParams.has('learning'), false, current);
  }
});
