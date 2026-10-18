import test from 'node:test';
import assert from 'node:assert/strict';
import * as api from '../src/lib/guide-reading-position.ts';
const valid = { guideId: 'project-overview', updatedAt: '2026-10-08', section: 'section-2', ratio: 0.4 };
test('saved location accepts only published, current guide sections and finite bounded offsets', () => {
  assert.equal(typeof api.parseReadingPositions, 'function', 'reading position validation is implemented');
  const parse = (value: unknown) => api.parseReadingPositions(JSON.stringify(value));
  assert.deepEqual(parse([valid]), [valid]);
  for (const changed of [{guideId:'https://private.example/x'}, {updatedAt:'old'}, {section:'section-99'}, {section:'private-data'}, {ratio:'0.4'}, {ratio:null}]) assert.deepEqual(parse([{...valid,...changed}]), []);
  assert.deepEqual(parse([{...valid,ratio:8, privateText:'never retain'}]), [{...valid,ratio:1}]);
  assert.deepEqual(parse([{...valid,ratio:-2}]), [{...valid,ratio:0}]);
  assert.deepEqual(api.parseReadingPositions('{broken'), []);
});
test('scroll position picks the last section crossing the reading line and preserves its relative offset', () => {
  assert.equal(typeof api.locateReadingPosition, 'function');
  const sections = [{id:'section-1',top:200,height:400},{id:'section-2',top:650,height:800}];
  assert.equal(api.locateReadingPosition(sections,100), null);
  assert.deepEqual(api.locateReadingPosition(sections,850), {section:'section-2',ratio:0.25});
  assert.deepEqual(api.locateReadingPosition(sections,610), {section:'section-1',ratio:1});
});

test('storage denial retains only a valid position in same-tab memory and writes no unrelated keys', () => {
  const values = new Map([['unrelated', 'keep']]);
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  } } });
  assert.equal(api.saveReadingPosition(valid), true);
  assert.equal(values.get('unrelated'), 'keep');
  assert.deepEqual(JSON.parse(values.get(api.GUIDE_READING_POSITION_KEY)!), [valid]);
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { get localStorage() { throw new Error('denied'); } } });
  assert.equal(api.saveReadingPosition({ ...valid, ratio: 0.7 }), false);
  assert.deepEqual(api.readReadingPosition(valid.guideId), { position: { ...valid, ratio: 0.7 }, persistent: false });
  Reflect.deleteProperty(globalThis, 'window');
});

test('starting over clears only the current guide from persistent and same-tab positions', () => {
  assert.equal(typeof api.clearReadingPosition, 'function', 'current-guide clearing is implemented');
  const other = { guideId: 'node-basics', updatedAt: '2026-10-17', section: 'section-2', ratio: 0.2 };
  const values = new Map([
    [api.GUIDE_READING_POSITION_KEY, JSON.stringify([valid, other])],
    ['odyssey-osey-reading-progress-v1', '["01","03"]'],
    ['odyssey-osey-academy-resume-v1', '04'],
    ['odyssey-osey-saved-guides-v1', '["project-overview"]'],
  ]);
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  } } });
  try {
    assert.equal(api.saveReadingPosition(valid), true);
    assert.equal(api.clearReadingPosition(valid.guideId), true);
    assert.deepEqual(api.readReadingPosition(valid.guideId), { position: undefined, persistent: true });
    assert.deepEqual(JSON.parse(values.get(api.GUIDE_READING_POSITION_KEY)!), [other]);
    assert.equal(values.get('odyssey-osey-reading-progress-v1'), '["01","03"]');
    assert.equal(values.get('odyssey-osey-academy-resume-v1'), '04');
    assert.equal(values.get('odyssey-osey-saved-guides-v1'), '["project-overview"]');
    assert.deepEqual(api.readReadingPosition(other.guideId).position, other);
  } finally { Reflect.deleteProperty(globalThis, 'window'); }
});

test('denied clearing forgets the current fallback without resurrecting stale storage when access returns', () => {
  assert.equal(typeof api.clearReadingPosition, 'function');
  const other = { guideId: 'node-purchase', updatedAt: '2026-10-08', section: 'section-2', ratio: 0.3 };
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { get localStorage() { throw new Error('denied'); } } });
  try {
    assert.equal(api.saveReadingPosition(valid), false);
    assert.equal(api.saveReadingPosition(other), false);
    assert.equal(api.clearReadingPosition(valid.guideId), false);
    assert.deepEqual(api.readReadingPosition(valid.guideId), { position: undefined, persistent: false });
    assert.deepEqual(api.readReadingPosition(other.guideId).position, other);
    const values = new Map([[api.GUIDE_READING_POSITION_KEY, JSON.stringify([valid, other])]]);
    Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    } } });
    assert.deepEqual(api.readReadingPosition(valid.guideId), { position: undefined, persistent: true });
    assert.equal(api.saveReadingPosition({ ...valid, ratio: 0.6 }), true, 'later intentional reading may save again');
    assert.deepEqual(api.readReadingPosition(valid.guideId).position, { ...valid, ratio: 0.6 });
    assert.deepEqual(api.readReadingPosition(other.guideId).position, other);
  } finally { Reflect.deleteProperty(globalThis, 'window'); }
});

test('clearing malformed storage is safe and never revives a previous guide revision', () => {
  assert.equal(typeof api.clearReadingPosition, 'function');
  const values = new Map([[api.GUIDE_READING_POSITION_KEY, '{broken'], ['unrelated', 'keep']]);
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  } } });
  try {
    assert.equal(api.clearReadingPosition(valid.guideId), true);
    assert.deepEqual(JSON.parse(values.get(api.GUIDE_READING_POSITION_KEY)!), []);
    assert.equal(values.get('unrelated'), 'keep');
    assert.equal(api.saveReadingPosition({ ...valid, updatedAt: 'old' }), false);
    assert.equal(api.readReadingPosition(valid.guideId).position, undefined);
  } finally { Reflect.deleteProperty(globalThis, 'window'); }
});
