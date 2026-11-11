import test from 'node:test';
import assert from 'node:assert/strict';
import { createMuseumTour, museumSectionForExhibit } from '../public/sea/bitcoin-museum.js';
import * as museum from '../public/sea/bitcoin-museum.js';

test('a museum bookmark keeps the last chapter, network stage, block and header field', () => {
  const saved: unknown[] = [];
  const tour = createMuseumTour({ onBookmarkChange: value => saved.push(value) });
  tour.selectStep(2);
  tour.setSection('blocks');
  tour.selectBlock(2);
  tour.selectField(5);
  assert.deepEqual(tour.getBookmark(), { version: 1, section: 'blocks', step: 2, blockIndex: 2, fieldIndex: 5 });
  assert.deepEqual(saved.at(-1), { version: 1, section: 'blocks', step: 2, blockIndex: 2, fieldIndex: 5 });
  const returned = createMuseumTour({ bookmark: JSON.parse(JSON.stringify(tour.getBookmark())) });
  assert.deepEqual(returned.getBookmark(), { version: 1, section: 'blocks', step: 2, blockIndex: 2, fieldIndex: 5 });
  assert.equal(returned.getState().playing, false);
  tour.dispose(); returned.dispose();
});

test('explicit exhibit selection overrides the stored tab without losing reading indexes', () => {
  const bookmark = { version: 1, section: 'history', step: 3, blockIndex: 2, fieldIndex: 4 };
  const explicit = createMuseumTour({ bookmark, initialSection: 'blocks' });
  assert.deepEqual(explicit.getBookmark(), { version: 1, section: 'blocks', step: 3, blockIndex: 2, fieldIndex: 4 });
  explicit.restoreBookmark(bookmark, { section: 'network' });
  assert.equal(explicit.getState().section, 'network');
  assert.equal(explicit.getState().step, 3);
  explicit.dispose();
});

test('persisted museum values require the current schema and clamp only finite numeric indexes', () => {
  assert.deepEqual(museum.normalizeMuseumBookmark({ version: 1, section: 'blocks', step: 99, blockIndex: -4, fieldIndex: 99, playing: true }),
    { version: 1, section: 'blocks', step: 3, blockIndex: 0, fieldIndex: 5 });
  for (const value of [null, [], 'bad JSON', { version: 2, section: 'history' }]) {
    assert.deepEqual(museum.normalizeMuseumBookmark(value), { version: 1, section: 'network', step: 0, blockIndex: 0, fieldIndex: 0 });
  }
  assert.deepEqual(museum.normalizeMuseumBookmark({ version: 1, section: '__proto__', step: '2', blockIndex: Infinity, fieldIndex: NaN }),
    { version: 1, section: 'network', step: 0, blockIndex: 0, fieldIndex: 0 });
});

test('restoring a bookmark cancels replay and never resumes persisted autoplay', context => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const tour = createMuseumTour();
  tour.play();
  tour.restoreBookmark({ version: 1, section: 'network', step: 2, blockIndex: 1, fieldIndex: 3, playing: true });
  context.mock.timers.tick(30000);
  assert.deepEqual(tour.getState(), { section: 'network', step: 2, playing: false, reducedMotion: false });
  tour.dispose();
});

test('the optional tour visits all four stages once and stops after eight seconds', context => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const tour = createMuseumTour({ initialStep: 2 });
  assert.equal(tour.play(), true);
  assert.deepEqual(tour.getState(), { section: 'network', step: 0, playing: true, reducedMotion: false });
  context.mock.timers.tick(2000);
  assert.equal(tour.getState().step, 1);
  context.mock.timers.tick(2000);
  assert.equal(tour.getState().step, 2);
  context.mock.timers.tick(2000);
  assert.equal(tour.getState().step, 3);
  context.mock.timers.tick(2000);
  assert.equal(tour.getState().playing, false);
  context.mock.timers.tick(30000);
  assert.equal(tour.getState().step, 3, 'a completed tour must not loop');
  tour.dispose();
});

test('selecting a stage interrupts playback and keeps that stage readable', context => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const tour = createMuseumTour();
  tour.play();
  context.mock.timers.tick(1000);
  tour.selectStep(2);
  context.mock.timers.tick(20000);
  assert.equal(tour.getState().step, 2);
  assert.equal(tour.getState().playing, false);
  tour.dispose();
});

test('a chapter switch cancels the old replay before another chapter can be changed', context => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const sections: string[] = [];
  const tour = createMuseumTour({ onChange: (state: { section: string }) => sections.push(state.section) });
  tour.play();
  context.mock.timers.tick(1900);
  tour.setSection('blocks');
  const updatesAtSwitch = sections.length;
  context.mock.timers.tick(30000);
  assert.equal(tour.getState().section, 'blocks');
  assert.equal(tour.getState().playing, false);
  assert.equal(sections.length, updatesAtSwitch, 'old callbacks cannot update the next chapter');
  assert.equal(tour.play(), false, 'replay belongs only to the network chapter');
  tour.dispose();
});

test('closing the museum cancels callbacks and prevents an old control restarting the tour', context => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  let notifications = 0;
  const tour = createMuseumTour({ onChange: () => notifications++ });
  tour.play();
  tour.dispose();
  const notificationsAtClose = notifications;
  context.mock.timers.tick(30000);
  assert.equal(notifications, notificationsAtClose);
  assert.equal(tour.getState().playing, false);
  assert.equal(tour.play(), false);
  assert.equal(tour.selectStep(3), false);
  tour.dispose();
});

test('reduced motion stops an in-flight tour while manual inspection remains available', context => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const tour = createMuseumTour();
  tour.play();
  context.mock.timers.tick(2100);
  tour.setReducedMotion(true);
  context.mock.timers.tick(20000);
  assert.equal(tour.getState().step, 1);
  assert.equal(tour.getState().playing, false);
  assert.equal(tour.play(), false);
  tour.selectStep(3);
  assert.equal(tour.getState().step, 3);
  tour.dispose();
});

test('invalid starting chapters and steps recover to a usable network exhibit', () => {
  for (const initialStep of [-1, 4, Infinity, NaN, '3', null]) {
    const tour = createMuseumTour({ initialSection: 'outside', initialStep });
    assert.equal(tour.getState().section, 'network');
    assert.equal(tour.getState().step, 0);
    tour.selectStep(2);
    assert.equal(tour.selectStep(99), false);
    assert.equal(tour.getState().step, 2, 'an invalid control value cannot clear the selected stage');
    tour.dispose();
  }
  assert.equal(museumSectionForExhibit('nodes'), 'network');
  assert.equal(museumSectionForExhibit('chain'), 'blocks');
  assert.equal(museumSectionForExhibit('history'), 'history');
  assert.equal(museumSectionForExhibit('__proto__'), 'network');
});
