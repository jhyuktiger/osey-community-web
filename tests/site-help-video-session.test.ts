import assert from 'node:assert/strict';
import test from 'node:test';
import { createSiteHelpVideoSession, SITE_WALKTHROUGH_DISMISSED_KEY } from '../src/i18n/site-help-video-session.ts';

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    clear: () => values.clear(),
  };
}

test('a fresh visitor is not acknowledged until dismissal; later sessions read only the independent versioned key', () => {
  const storage = memoryStorage();
  storage.setItem('odyssey-osey-reading-progress-v1', '["01"]');
  const first = createSiteHelpVideoSession();
  assert.equal(first.hasDismissed(storage), false);
  assert.equal(storage.getItem(SITE_WALKTHROUGH_DISMISSED_KEY), null);
  first.dismiss(storage);
  assert.equal(first.hasDismissed(storage), true);
  assert.equal(createSiteHelpVideoSession().hasDismissed(storage), true);
  assert.equal(storage.getItem('odyssey-osey-reading-progress-v1'), '["01"]');
});

test('corrupt values do not hide the introduction and clearing a successful dismissal resets it', () => {
  const storage = memoryStorage();
  const session = createSiteHelpVideoSession();
  for (const value of ['0', 'true', '[]', 'acknowledged']) {
    storage.setItem(SITE_WALKTHROUGH_DISMISSED_KEY, value);
    assert.equal(session.hasDismissed(storage), false);
  }
  session.dismiss(storage);
  storage.clear();
  assert.equal(session.hasDismissed(storage), false);
  assert.equal(createSiteHelpVideoSession().hasDismissed(storage), false);
});

test('denied reads and writes preserve dismissal only in the shared tab session', () => {
  const denied = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } };
  const session = createSiteHelpVideoSession();
  assert.equal(session.hasDismissed(denied), false);
  session.dismiss(denied);
  assert.equal(session.hasDismissed(denied), true);
  assert.equal(session.hasDismissed(null), true);
  assert.equal(createSiteHelpVideoSession().hasDismissed(denied), false);
});

test('a write failure cannot reopen the introduction on a locale remount with readable unchanged storage', () => {
  const storage = memoryStorage();
  const blockedWrite = { getItem: storage.getItem, setItem: () => { throw new Error('quota'); } };
  const session = createSiteHelpVideoSession();
  session.dismiss(blockedWrite);
  assert.equal(session.hasDismissed(blockedWrite), true);
  assert.equal(session.hasDismissed(storage), true);
  assert.equal(createSiteHelpVideoSession().hasDismissed(storage), false);
  session.dismiss(storage);
  assert.equal(createSiteHelpVideoSession().hasDismissed(storage), true);
  storage.clear();
  assert.equal(session.hasDismissed(storage), false);
});
