import assert from 'node:assert/strict';
import test from 'node:test';

const modulePath = '../public/sea/return-summary.js';
let summary: any;
try { summary = await import(modulePath); } catch (error: any) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
}
function create(arrivalKind = 'returning') {
  assert.equal(typeof summary?.createReturnSummary, 'function', 'the page-local return summary must be available');
  return summary.createReturnSummary({ arrivalKind });
}
const ready = (count: number) => ({ status: 'ready', count });
const unavailable = { status: 'unavailable' };
const pending = { status: 'pending' };

test('only a returning arrival can receive the summary', () => {
  for (const kind of ['first-visit', 'invitation', 'recovered', 'unknown', '__proto__', '']) {
    const value = create(kind);
    value.update({ replies: ready(2), sled: ready(3) });
    assert.equal(value.getState().visible, false, kind);
  }
  const returning = create();
  returning.update({ replies: ready(2), sled: ready(3) });
  assert.equal(returning.getState().visible, true);
});

test('pending sources wait for both existing count requests to settle', () => {
  const value = create();
  assert.deepEqual(value.getState().replies, pending);
  assert.deepEqual(value.getState().sled, pending);
  assert.equal(value.getState().visible, false);
  value.update({ replies: ready(2) });
  assert.equal(value.getState().visible, false);
  assert.deepEqual(value.getState().sled, pending);
  value.update({ sled: ready(0) });
  assert.equal(value.getState().visible, true);
  value.update({ sled: pending });
  assert.equal(value.getState().visible, false);
});

test('confirmed replies and results lead directly to their existing private views', () => {
  const value = create();
  value.update({ replies: ready(2), sled: ready(3) });
  const state = value.getState();
  assert.equal(state.title, '돌아오셨군요');
  assert.match(state.message, /답장 2개/);
  assert.match(state.message, /도전 결과 3개/);
  assert.deepEqual(state.actions.map((action: any) => action.action), ['boat-replies', 'sled-inbox']);
  assert.deepEqual(state.actions.map((action: any) => action.label), ['답장 보기 · 2개', '도전 결과 · 3개']);
});

test('one positive confirmed source exposes only its matching direct action', () => {
  const replies = create();
  replies.update({ replies: ready(1), sled: ready(0) });
  assert.deepEqual(replies.getState().actions.map((action: any) => action.action), ['boat-replies']);
  const sled = create();
  sled.update({ replies: ready(0), sled: ready(1) });
  assert.deepEqual(sled.getState().actions.map((action: any) => action.action), ['sled-inbox']);
});

test('both confirmed zeros offer records without pretending there is unread news', () => {
  const value = create();
  value.update({ replies: ready(0), sled: ready(0) });
  const state = value.getState();
  assert.equal(state.visible, true);
  assert.deepEqual(state.actions.map((action: any) => action.action), ['sled-records']);
  assert.match(state.message, /기록/);
  assert.doesNotMatch(state.message, /새 답장 [1-9]|새 도전 결과 [1-9]/);
});

test('an unavailable source remains unconfirmed while the other positive source can show', () => {
  const value = create();
  value.update({ replies: unavailable, sled: ready(4) });
  let state = value.getState();
  assert.equal(state.visible, true);
  assert.deepEqual(state.replies, unavailable);
  assert.deepEqual(state.actions.map((action: any) => action.action), ['sled-inbox']);
  assert.match(state.message, /답장.*확인하지 못/);
  assert.doesNotMatch(state.message, /답장 0개|새 소식이 없/);
  value.update({ replies: ready(5), sled: unavailable });
  state = value.getState();
  assert.equal(state.visible, true);
  assert.deepEqual(state.sled, unavailable);
  assert.deepEqual(state.actions.map((action: any) => action.action), ['boat-replies']);
  assert.match(state.message, /도전 결과.*확인하지 못/);
});

test('failures without any confirmed positive omit the card and records fallback', () => {
  for (const counts of [
    { replies: unavailable, sled: unavailable }, { replies: ready(0), sled: unavailable }, { replies: unavailable, sled: ready(0) },
  ]) {
    const value = create();
    value.update(counts);
    assert.equal(value.getState().visible, false);
    assert.deepEqual(value.getState().actions, []);
  }
});

test('invalid counts become unavailable and never masquerade as confirmed zero', () => {
  for (const count of [-1, .5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '2', null, undefined]) {
    const value = create();
    value.update({ replies: { status: 'ready', count }, sled: ready(1) });
    assert.deepEqual(value.getState().replies, unavailable, String(count));
    assert.equal(value.getState().visible, true);
    assert.deepEqual(value.getState().actions.map((action: any) => action.action), ['sled-inbox']);
  }
  for (const invalid of [null, {}, { status: 'unknown' }, { status: 'ready' }]) {
    const value = create();
    value.update({ replies: invalid, sled: ready(0) });
    assert.deepEqual(value.getState().replies, unavailable);
    assert.equal(value.getState().visible, false);
  }
  const bounded = create();
  bounded.update({ replies: ready(Number.MAX_SAFE_INTEGER), sled: ready(0) });
  assert.equal(bounded.getState().replies.count, Number.MAX_SAFE_INTEGER);
});

test('an overlay or active activity hides the card temporarily without consuming its news', () => {
  const value = create();
  value.update({ replies: ready(2), sled: ready(1) });
  const before = value.getState();
  assert.equal(value.getState({ blocked: true }).visible, false);
  assert.deepEqual(value.getState().replies, before.replies);
  assert.deepEqual(value.getState().sled, before.sled);
  assert.equal(value.getState().visible, true);
});

test('explicit dismissal cannot be undone by late counts, live updates or leaving an overlay', () => {
  const value = create();
  value.dismiss();
  value.update({ replies: ready(2), sled: ready(3) });
  assert.equal(value.getState().visible, false);
  value.update({ replies: pending, sled: unavailable });
  value.update({ replies: ready(5), sled: ready(4) });
  assert.equal(value.getState({ blocked: true }).visible, false);
  assert.equal(value.getState().visible, false);
  value.dismiss();
  assert.equal(value.getState().visible, false);
});

test('live count updates replace only the supplied source without marking anything read', () => {
  const value = create();
  value.update({ replies: ready(2), sled: ready(3) });
  value.update({ sled: ready(4) });
  const state = value.getState();
  assert.deepEqual(state.replies, ready(2));
  assert.deepEqual(state.sled, ready(4));
  assert.equal(state.actions.find((action: any) => action.action === 'sled-inbox').label, '도전 결과 · 4개');
  assert.deepEqual(value.getState(), state, 'reading the view has no acknowledgement or consumption effect');
  value.update({});
  assert.deepEqual(value.getState(), state);
});

test('input counts and every returned state remain isolated from caller mutation', () => {
  const value = create(), replies = ready(2), sled = ready(3);
  value.update({ replies, sled });
  replies.count = 0;
  sled.count = 0;
  const first = value.getState();
  assert.deepEqual(first.replies, ready(2));
  assert.deepEqual(first.sled, ready(3));
  const before = structuredClone(first);
  first.replies.count = 99;
  first.sled.status = 'pending';
  first.actions[0].label = 'changed';
  first.actions.length = 0;
  assert.deepEqual(value.getState(), before);
});
