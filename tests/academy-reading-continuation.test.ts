import assert from 'node:assert/strict';
import test from 'node:test';
import * as navigation from '../src/lib/academy-lesson-navigation.ts';
import { getLearningPathContext } from '../src/lib/learning-path-context.ts';
import { getPublishedVideoNeighbors } from '../src/lib/academy-videos.ts';
import { lessons } from '../src/data/academy.ts';
import type { SiteLocale } from '../src/i18n/locales.ts';

function continuation(id: string, current: string, locale: SiteLocale = 'ko') {
  const context = getLearningPathContext(current, 'lesson', id, locale);
  const fragment = new URL(current, 'https://osey.app').hash;
  const mode = navigation.getAcademyLessonNavigation(id, fragment, Boolean(context));
  return navigation.getAcademyReadingContinuation(id, mode, context, locale);
}

test('the summary signpost follows overview reading 01 to 02 to 05, then its participation checklist', () => {
  assert.deepEqual(continuation('01', '/academy/01?learning=overview#lesson-summary'), {
    topic: 'overview', next: { kind: 'lesson', id: '02', href: '/academy/02?learning=overview#lesson-summary' }, finishHref: '/start#participation-checklist',
  });
  assert.deepEqual(continuation('02', '/academy/02?learning=overview#lesson-summary'), {
    topic: 'overview', next: { kind: 'lesson', id: '05', href: '/academy/05?learning=overview#lesson-summary' }, finishHref: '/start#participation-checklist',
  });
  assert.deepEqual(continuation('05', '/academy/05?learning=overview#lesson-summary'), {
    topic: 'overview', next: null, finishHref: '/start#participation-checklist',
  });
});

test('specialist reading signposts follow their own guide rather than an unrelated lesson', () => {
  assert.deepEqual(continuation('02', '/academy/02?learning=oneai#lesson-summary'), {
    topic: 'oneai', next: { kind: 'guide', id: 'oneai-overview', href: '/guides/oneai-overview?learning=oneai' }, finishHref: '/start?topic=oneai#learning-interests',
  });
  assert.deepEqual(continuation('05', '/academy/05?learning=nodes'), {
    topic: 'nodes', next: { kind: 'guide', id: 'node-basics', href: '/guides/node-basics?learning=nodes' }, finishHref: '/start?topic=nodes#learning-interests',
  });
});

test('direct summaries retain the default lesson sequence and reject unrelated or duplicate topic input', () => {
  for (const query of ['', '?learning=oneai', '?learning=overview&learning=overview']) {
    assert.deepEqual(continuation('01', `/academy/01${query}#lesson-summary`), {
      topic: null, next: { kind: 'lesson', id: '02', href: '/academy/02#lesson-summary' }, finishHref: '/start#participation-checklist',
    });
  }
  assert.deepEqual(continuation('08', '/academy/08#lesson-summary'), {
    topic: null, next: null, finishHref: '/start#participation-checklist',
  });
  assert.equal(continuation('unknown', '/academy/unknown#lesson-summary'), null);
});

test('video entry and native fragment changes never present reading 02 as video EP.02', () => {
  for (const current of ['/academy/01', '/academy/01#video-01', '/academy/01?learning=overview#video-01']) {
    assert.equal(continuation('01', current), null);
  }
  assert.equal(continuation('01', '/academy/01#lesson-summary')?.next?.id, '02');
  assert.equal(getPublishedVideoNeighbors(lessons, '01').next?.lessonId, '05');
  assert.equal(continuation('01', '/academy/01#video-01'), null);
  assert.equal(continuation('01', '/academy/01?learning=overview')?.next?.id, '02');
});

test('all seven locales retain the selected reading destination and their localized default route', () => {
  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const) {
    const prefix = locale === 'ko' ? '' : `/${locale}`;
    assert.equal(continuation('02', `${prefix}/academy/02?learning=overview#lesson-summary`, locale)?.next?.href, `${prefix}/academy/05?learning=overview#lesson-summary`);
    assert.equal(continuation('02', `${prefix}/academy/02#lesson-summary`, locale)?.next?.href, `${prefix}/academy/03#lesson-summary`);
    assert.equal(continuation('05', `${prefix}/academy/05?learning=overview#lesson-summary`, locale)?.finishHref, `${prefix}/start#participation-checklist`);
  }
});
