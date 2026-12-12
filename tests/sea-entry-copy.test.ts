import assert from 'node:assert/strict';
import test from 'node:test';
import { readSeaEntryIntent } from '../public/sea/entry-intent.js';

const modulePath = '../public/sea/entry-copy.js';
let entryCopy: any;
try { entryCopy = await import(modulePath); } catch (error: any) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
}

const ROOM = 'bd6bd955-f8dd-4238-9f76-ff6cbec63d6a';
const MEET = '0fd88926-39d6-4fe8-aebb-b98b3d1088c8';
const REPLY = 'a'.repeat(64);
const SLED = 'b'.repeat(32);
const SKIP = 'c'.repeat(32);
const kinds = ['meet', 'reply', 'sled', 'skip', 'hello'];

function copy(intent: any = readSeaEntryIntent()) {
  assert.equal(typeof entryCopy?.getSeaEntryCopy, 'function', 'contextual entry copy must be available');
  return entryCopy.getSeaEntryCopy(intent);
}
function forKind(invitationKind: string | null) {
  return copy({ ...readSeaEntryIntent(), invitationKind });
}

test('ordinary arrival preserves the approved first-minute entrance copy', () => {
  assert.deepEqual(copy(), {
    eyebrow: '내 해변을 열고, 친구를 초대해요',
    title: ['별빛 아래,', '친구와 쉬어가요'],
    description: ['나만의 해변에서 시작해 초대 링크로 친구를 불러요.', '먼저 종이배 한 척에 오늘의 마음을 담아 보세요.'],
    enterLabel: '달빛별모래 들어가기',
    note: '회원가입 없이 · 기록은 같은 브라우저에서 이어져요',
  });
});

test('each entry supplies two plain title and description lines and one actionable label', () => {
  for (const kind of [null, ...kinds]) {
    const value = forKind(kind);
    assert.deepEqual(Object.keys(value).sort(), ['description', 'enterLabel', 'eyebrow', 'note', 'title']);
    assert.equal(value.title.length, 2, String(kind));
    assert.equal(value.description.length, 2, String(kind));
    for (const text of [value.eyebrow, ...value.title, ...value.description, value.enterLabel, value.note]) {
      assert.equal(typeof text, 'string');
      assert.ok(text.trim().length > 0, String(kind));
      assert.doesNotMatch(text, /[<>]/, 'copy must be plain text');
    }
    assert.match(value.note, /회원가입 없이/);
  }
});

test('a meet invitation describes an invited position without asserting that its host is present', () => {
  const value = forKind('meet');
  assert.match(value.title.join(' '), /초대받은 자리/);
  assert.match(value.description.join(' '), /자리로 이동/);
  assert.match(value.enterLabel, /자리/);
  assert.doesNotMatch(JSON.stringify(value), /친구가 (지금 |여기서 )?기다리|친구가 (지금 |여기에 )?있어요|현재 접속/);
});

test('a reply invitation leads to reading and replying to a paper boat', () => {
  const value = forKind('reply');
  assert.match(value.title.join(' '), /종이배/);
  assert.match(value.description.join(' '), /읽/);
  assert.match(value.description.join(' '), /답장/);
  assert.match(value.enterLabel, /읽.*답장/);
});

test('a sled invitation explains that the challenge uses a recorded run', () => {
  const value = forKind('sled');
  assert.match(value.title.join(' '), /썰매.*기록/);
  assert.match(value.description.join(' '), /기록 속 썰매/);
  assert.match(value.enterLabel, /썰매.*도전/);
  assert.doesNotMatch(JSON.stringify(value), /실시간|현재 접속|지금 접속/);
});

test('a skipping invitation explains the stone-skip record challenge', () => {
  const value = forKind('skip');
  assert.match(value.title.join(' '), /물수제비/);
  assert.match(value.description.join(' '), /친구의 기록에 도전/);
  assert.match(value.enterLabel, /물수제비.*도전/);
});

test('a greeting invitation describes resting on the same shared beach', () => {
  const value = forKind('hello');
  assert.match(value.description.join(' '), /같은 해변/);
  assert.match(value.title.join(' '), /쉬/);
  assert.match(value.enterLabel, /초대받은 해변/);
  for (const greeting of ['rest', 'work', 'quiet']) {
    assert.deepEqual(copy(readSeaEntryIntent({ search: '?room=' + ROOM + '&hello=' + greeting })), value);
  }
});

test('validated reader priority controls copy while every pending invitation remains intact', () => {
  const query = '?room=' + ROOM + '&meet=' + MEET + '&sled=' + SLED + '&skip=' + SKIP + '&hello=quiet';
  const intent = readSeaEntryIntent({ search: query, hash: '#reply=' + REPLY });
  assert.deepEqual(copy(intent), forKind('meet'));
  assert.equal(intent.replyToken, REPLY);
  assert.equal(intent.sledToken, SLED);
  assert.equal(intent.skippingToken, SKIP);
  assert.deepEqual(copy(readSeaEntryIntent({ search: '?room=' + ROOM + '&sled=' + SLED + '&skip=' + SKIP, hash: '#reply=' + REPLY })), forKind('reply'));
  assert.deepEqual(copy(readSeaEntryIntent({ search: '?room=' + ROOM + '&sled=' + SLED + '&skip=' + SKIP + '&hello=rest' })), forKind('sled'));
  assert.deepEqual(copy(readSeaEntryIntent({ search: '?room=' + ROOM + '&skip=' + SKIP + '&hello=rest' })), forKind('skip'));
});

test('malformed and duplicate invitation fields use default or the next valid purpose', () => {
  for (const search of [
    '?room=invalid&meet=' + MEET,
    '?room=' + ROOM + '&room=' + ROOM + '&hello=quiet',
    '?room=' + ROOM + '&meet=' + MEET + '&meet=' + MEET,
    '?room=' + ROOM + '&sled=' + SLED + '&sled=' + SLED,
    '?room=' + ROOM + '&skip=' + SKIP + '&skip=invalid',
    '?room=' + ROOM + '&hello=quiet&hello=rest',
    '?room=' + ROOM + '&meet=invalid&sled=invalid&skip=invalid&hello=invalid',
    '?room=' + ROOM + '&reply=' + REPLY,
  ]) {
    assert.deepEqual(copy(readSeaEntryIntent({ search })), copy(), search);
  }
  assert.deepEqual(copy(readSeaEntryIntent({ search: '?room=' + ROOM, hash: '#reply=' + REPLY + '&reply=' + REPLY })), copy());
  assert.deepEqual(copy(readSeaEntryIntent({ search: '?room=' + ROOM + '&meet=invalid&hello=quiet', hash: '#reply=' + REPLY })), forKind('reply'));
  assert.deepEqual(copy(readSeaEntryIntent({ search: '?room=' + ROOM + '&meet=' + MEET + '&meet=' + MEET + '&hello=quiet' })), forKind('hello'));
});

test('unknown and inherited property names safely use ordinary arrival copy', () => {
  for (const kind of ['unknown', '__proto__', 'constructor', 'toString', 'hasOwnProperty', '', null, undefined]) {
    assert.deepEqual(copy({ invitationKind: kind }), copy(), String(kind));
  }
  assert.deepEqual(copy(null), copy());
});

test('no tokens, names, private letter text, scores or raw query values enter the copy', () => {
  const privateValues = [ROOM, MEET, REPLY, SLED, SKIP, 'PRIVATE_GUEST_NAME', 'PRIVATE_LETTER_TEXT', 'PRIVATE_QUERY_VALUE', '987654321.123'];
  for (const kind of [null, ...kinds]) {
    const value = copy({ invitationKind: kind, requestedRoom: ROOM, meetToken: MEET, replyToken: REPLY, sledToken: SLED, skippingToken: SKIP,
      nickname: privateValues[5], text: privateValues[6], greeting: privateValues[7], query: privateValues[7], score: privateValues[8] });
    assert.deepEqual(value, forKind(kind));
    for (const secret of privateValues) assert.ok(!JSON.stringify(value).includes(secret), String(kind) + ':' + secret);
  }
});

test('caller mutation cannot poison any future entry copy', () => {
  for (const kind of [null, ...kinds]) {
    const value = forKind(kind);
    const before = structuredClone(value);
    try { value.title[0] = 'changed title'; } catch {}
    try { value.description.push('changed description'); } catch {}
    try { value.enterLabel = 'changed action'; } catch {}
    assert.deepEqual(forKind(kind), before, String(kind));
  }
});
