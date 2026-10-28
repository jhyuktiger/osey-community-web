import assert from 'node:assert/strict';
import test from 'node:test';
import { lessons } from '../src/data/academy.ts';
import { getPublishedVideos } from '../src/lib/academy-videos.ts';
import { ACADEMY_RECENT_VIDEO_KEY, academyRecentVideoServerSnapshot, createAcademyRecentVideoStore, getExplicitAcademyVideoKey, parseAcademyRecentVideo, type AcademyRecentVideoBrowser } from '../src/lib/academy-recent-video.ts';

function harness(initial: string | null = null) {
  const values = new Map<string, string>();
  if (initial !== null) values.set(ACADEMY_RECENT_VIDEO_KEY, initial);
  let readBlocked = false;
  let writeBlocked = false;
  let writes = 0;
  const listeners = new Set<EventListener>();
  const storage = {
    getItem(key: string) { if (readBlocked) throw new DOMException('denied', 'SecurityError'); return values.get(key) ?? null; },
    setItem(key: string, value: string) { if (writeBlocked) throw new DOMException('full', 'QuotaExceededError'); writes++; values.set(key, value); },
  } as Storage;
  const browser = {
    localStorage: storage,
    addEventListener(_name: string, listener: EventListener) { listeners.add(listener); },
    removeEventListener(_name: string, listener: EventListener) { listeners.delete(listener); },
  } as AcademyRecentVideoBrowser;
  const store = createAcademyRecentVideoStore(browser);
  let unsubscribe: (() => void) | undefined;
  return {
    store,
    mount() { unsubscribe = store.subscribe(() => {}); },
    unmount() { unsubscribe?.(); },
    blockRead() { readBlocked = true; },
    blockWrite() { writeBlocked = true; },
    allowWrite() { writeBlocked = false; },
    stored: () => values.get(ACADEMY_RECENT_VIDEO_KEY) ?? null,
    writes: () => writes,
    listenerCount: () => listeners.size,
    external(raw: string | null, eventKey: string | null = ACADEMY_RECENT_VIDEO_KEY) {
      if (raw === null) values.delete(ACADEMY_RECENT_VIDEO_KEY); else values.set(ACADEMY_RECENT_VIDEO_KEY, raw);
      listeners.forEach(listener => listener({ key: eventKey, storageArea: storage } as unknown as Event));
    },
    queued(raw: string | null) { listeners.forEach(listener => listener({ key: ACADEMY_RECENT_VIDEO_KEY, newValue: raw, storageArea: storage } as unknown as Event)); },
  };
}

test('recent-video storage accepts only the nine real video keys, preserving the supplement separately', () => {
  const keys = getPublishedVideos(lessons).map(video => video.key);
  assert.deepEqual(keys, ['01', '05', '03', '04', '06', '06-1', '02', '07', '08']);
  for (const key of keys) assert.equal(parseAcademyRecentVideo(key), key);
  for (const raw of [null, '', '09', '05-1', '6', '06-2', ' 06-1', '06-1 ', '{"key":"06-1"}', '/academy/06#video-05-1']) {
    assert.equal(parseAcademyRecentVideo(raw), null);
  }
});

test('explicit selection requires the actual current guide and exact published video fragment in every locale', () => {
  for (const locale of ['', '/en', '/zh-CN', '/ja', '/es', '/id', '/vi']) {
    for (const video of getPublishedVideos(lessons)) {
      assert.equal(getExplicitAcademyVideoKey(video.lessonId, `${locale}/academy/${video.lessonId}`, `#video-${video.episodeLabel}`), video.key);
    }
  }
  assert.equal(getExplicitAcademyVideoKey('06', '/academy/06', '#video-05-1'), '06-1');
  assert.equal(getExplicitAcademyVideoKey('06', '/academy/06', '#video-05'), '06');
  for (const fragment of ['', '#lesson-summary', '#unknown', '#video-06', '#video-05-1-extra', '#video-%30%35-1']) {
    assert.equal(getExplicitAcademyVideoKey('06', '/academy/06', fragment), null);
  }
  for (const pathname of ['/academy/03', '/academy/06/extra', '/unknown/academy/06', '//academy/06']) {
    assert.equal(getExplicitAcademyVideoKey('06', pathname, '#video-05-1'), null);
  }
  assert.equal(getExplicitAcademyVideoKey('03', '/academy/03', '#video-05-1'), null);
  assert.equal(getExplicitAcademyVideoKey('08', '/academy/08', '#video-07'), null);
});

test('SSR snapshot is stable and subscription reads prior video without writing a default', () => {
  const page = harness('06-1');
  assert.equal(page.store.getSnapshot(), academyRecentVideoServerSnapshot);
  page.mount();
  assert.deepEqual(page.store.getSnapshot(), { videoKey: '06-1', storageAvailable: true });
  assert.equal(page.writes(), 0);
  assert.equal(page.stored(), '06-1');
});

test('only a valid URL intent replaces recent video; reading, bare and invalid visits preserve it', () => {
  const page = harness('03');
  page.mount();
  for (const hash of ['', '#lesson-summary', '#unknown', '#video-06', '#video-05-1-extra']) {
    page.store.recordCurrentVideo('06', '/academy/06', hash);
    assert.equal(page.store.getSnapshot().videoKey, '03');
  }
  page.store.recordCurrentVideo('06', '/academy/03', '#video-05-1');
  assert.equal(page.writes(), 0);
  page.store.recordCurrentVideo('06', '/academy/06', '#video-05-1');
  assert.equal(page.stored(), '06-1');
  page.store.recordCurrentVideo('06', '/en/academy/06', '#video-05');
  assert.equal(page.stored(), '06');
  page.store.recordCurrentVideo('06', '/ja/academy/06', '#video-05-1');
  assert.equal(page.stored(), '06-1');
});

test('corrupt storage has no shortcut and unrelated storage events cannot replace a selection', () => {
  const page = harness('{bad');
  page.mount();
  assert.equal(page.store.getSnapshot().videoKey, null);
  assert.equal(page.stored(), '{bad');
  page.store.recordCurrentVideo('01', '/academy/01', '#video-01');
  page.external('03', 'odyssey-osey-academy-resume-v1');
  assert.equal(page.store.getSnapshot().videoKey, '01');
  page.external('09');
  assert.equal(page.store.getSnapshot().videoKey, null);
});

test('storage listeners are shared across subscribers and re-read cross-tab replacements and clears', () => {
  const page = harness('06-1');
  page.mount();
  const second = page.store.subscribe(() => {});
  assert.equal(page.listenerCount(), 1);
  page.external('02');
  assert.equal(page.store.getSnapshot().videoKey, '02');
  page.external(null, null);
  assert.equal(page.store.getSnapshot().videoKey, null);
  second();
  assert.equal(page.listenerCount(), 1);
  page.unmount();
  assert.equal(page.listenerCount(), 0);
  page.external('07');
  page.mount();
  assert.equal(page.store.getSnapshot().videoKey, '07');
});

test('failed writes retain the explicit video in-tab through queued events and navigation, then accept changed storage', () => {
  const page = harness('01');
  page.mount();
  page.blockWrite();
  page.store.recordCurrentVideo('06', '/academy/06', '#video-05-1');
  assert.deepEqual(page.store.getSnapshot(), { videoKey: '06-1', storageAvailable: false });
  assert.equal(page.stored(), '01');
  page.queued('03');
  page.unmount();
  page.mount();
  assert.equal(page.store.getSnapshot().videoKey, '06-1');
  page.external('02');
  assert.deepEqual(page.store.getSnapshot(), { videoKey: '02', storageAvailable: true });
  page.store.recordCurrentVideo('06', '/academy/06', '#video-05');
  page.external(null, null);
  assert.deepEqual(page.store.getSnapshot(), { videoKey: null, storageAvailable: true });
});

test('denied reads and writes preserve only valid explicit intent in memory', () => {
  const page = harness();
  page.blockRead();
  page.blockWrite();
  page.mount();
  page.store.recordCurrentVideo('06', '/academy/06', '#video-05-1');
  page.store.recordCurrentVideo('01', '/academy/01', '#lesson-summary');
  page.unmount();
  page.mount();
  assert.deepEqual(page.store.getSnapshot(), { videoKey: '06-1', storageAvailable: false });
});

test('write retry persists the newest valid video and stale events re-read current storage', () => {
  const page = harness('01');
  page.mount();
  page.blockWrite();
  page.store.recordCurrentVideo('06', '/academy/06', '#video-05-1');
  page.allowWrite();
  page.store.recordCurrentVideo('07', '/academy/07', '#video-07');
  page.queued('01');
  assert.equal(page.stored(), '07');
  assert.deepEqual(page.store.getSnapshot(), { videoKey: '07', storageAvailable: true });
});
