import assert from 'node:assert/strict';
import test from 'node:test';

const modulePath = '../public/sea/entry-intent.js';
let entry: any;
try { entry = await import(modulePath); } catch (error: any) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
}

const ROOM = 'bd6bd955-f8dd-4238-9f76-ff6cbec63d6a';
const OTHER_ROOM = '38d645c0-e931-4ad8-9e9b-e72ec0b38436';
const MEET = '0fd88926-39d6-4fe8-aebb-b98b3d1088c8';
const REPLY = 'a'.repeat(64);
const SLED = 'b'.repeat(32);
const SKIP = 'c'.repeat(32);
const empty = {
  requestedRoom: null, invitationKind: null, meetToken: null, replyToken: null,
  sledToken: null, skippingToken: null, greeting: null,
};

function read(search = '', hash = '') {
  assert.equal(typeof entry?.readSeaEntryIntent, 'function', 'the pure entry reader must be available');
  return entry.readSeaEntryIntent({ search, hash });
}
function resolve(intent: any, overrides: Record<string, unknown> = {}) {
  assert.equal(typeof entry?.resolveSeaArrival, 'function', 'the pure arrival resolver must be available');
  return entry.resolveSeaArrival({ intent, roomId: ROOM, profileChosen: false, recovered: false, ...overrides });
}

test('a normal entry has no invitation without one valid requested room', () => {
  assert.deepEqual(read(), empty);
  for (const query of ['', '?room=', '?room=invalid', '?room=' + ROOM + '&room=' + OTHER_ROOM]) {
    const separator = query ? '&' : '?';
    assert.deepEqual(read(query + separator + 'meet=' + MEET + '&sled=' + SLED + '&skip=' + SKIP + '&hello=quiet', '#reply=' + REPLY), empty, query);
  }
});

test('room validation preserves accepted UUIDs and rejects an invalid version or variant', () => {
  for (const room of [ROOM, ROOM.toUpperCase(), '123e4567-e89b-12d3-a456-426614174000', '123e4567-e89b-82d3-a456-426614174000']) {
    assert.deepEqual(read('?room=' + room), { ...empty, requestedRoom: room });
  }
  for (const room of ['123e4567-e89b-92d3-a456-426614174000', '123e4567-e89b-42d3-7456-426614174000', ROOM + 'x', ' ' + ROOM]) {
    assert.deepEqual(read('?room=' + encodeURIComponent(room) + '&hello=rest'), empty, room);
  }
});

test('each accepted invitation purpose keeps its validated value', () => {
  const cases = [
    ['&meet=' + MEET, '', 'meet', 'meetToken', MEET],
    ['', '#reply=' + REPLY, 'reply', 'replyToken', REPLY],
    ['&sled=' + SLED, '', 'sled', 'sledToken', SLED],
    ['&skip=' + SKIP, '', 'skip', 'skippingToken', SKIP],
    ['&hello=rest', '', 'hello', 'greeting', 'rest'],
    ['&hello=work', '', 'hello', 'greeting', 'work'],
    ['&hello=quiet', '', 'hello', 'greeting', 'quiet'],
  ];
  for (const [query, hash, kind, key, value] of cases) {
    assert.deepEqual(read('?room=' + ROOM + query, hash), { ...empty, requestedRoom: ROOM, invitationKind: kind, [key]: value });
  }
});

test('primary invitation priority retains every valid pending action', () => {
  const all = read('?room=' + ROOM + '&hello=quiet&skip=' + SKIP + '&sled=' + SLED + '&meet=' + MEET, '#reply=' + REPLY);
  assert.deepEqual(all, { requestedRoom: ROOM, invitationKind: 'meet', meetToken: MEET, replyToken: REPLY, sledToken: SLED, skippingToken: SKIP, greeting: 'quiet' });
  assert.equal(read('?room=' + ROOM + '&sled=' + SLED + '&skip=' + SKIP + '&hello=rest', '#reply=' + REPLY).invitationKind, 'reply');
  assert.equal(read('?room=' + ROOM + '&sled=' + SLED + '&skip=' + SKIP + '&hello=rest').invitationKind, 'sled');
  assert.equal(read('?room=' + ROOM + '&skip=' + SKIP + '&hello=rest').invitationKind, 'skip');
});

test('reply secrets are read only from a single valid fragment value', () => {
  assert.deepEqual(read('?room=' + ROOM + '&reply=' + REPLY), { ...empty, requestedRoom: ROOM });
  assert.deepEqual(read('?room=' + ROOM + '&reply=invalid', '#other=ok&reply=' + REPLY), { ...empty, requestedRoom: ROOM, invitationKind: 'reply', replyToken: REPLY });
  for (const value of ['', 'A'.repeat(64), 'a'.repeat(63), 'a'.repeat(65), 'g'.repeat(64)]) {
    assert.equal(read('?room=' + ROOM, '#reply=' + value).replyToken, null, value);
  }
  assert.equal(read('?room=' + ROOM, '#reply=' + REPLY + '&reply=' + REPLY).replyToken, null);
  assert.equal(read('?room=' + ROOM, '#reply=invalid&reply=' + REPLY).replyToken, null);
});

test('meet tokens match the existing lowercase UUIDv4 protocol', () => {
  for (const value of [MEET.toUpperCase(), SLED, MEET.replace('-4fe8-', '-1fe8-'), MEET.replace('-aebb-', '-7ebb-'), MEET + 'x', '']) {
    assert.equal(read('?room=' + ROOM + '&meet=' + value).meetToken, null, value);
  }
  assert.equal(read('?room=' + ROOM, '#meet=' + MEET).meetToken, null);
});

test('sled and skipping tokens reject wrong length, uppercase and nonhex values', () => {
  for (const field of ['sled', 'skip']) {
    for (const value of ['', 'a'.repeat(31), 'a'.repeat(33), 'A'.repeat(32), 'g'.repeat(32), MEET]) {
      const result = read('?room=' + ROOM + '&' + field + '=' + value);
      assert.equal(result.invitationKind, null, field + ':' + value);
      assert.equal(result.sledToken, null);
      assert.equal(result.skippingToken, null);
    }
  }
});

test('invalid greeting values cannot claim an invitation', () => {
  for (const value of ['', 'Rest', 'constructor', 'unknown', ' quiet']) {
    assert.deepEqual(read('?room=' + ROOM + '&hello=' + encodeURIComponent(value)), { ...empty, requestedRoom: ROOM });
  }
});

test('duplicate fields reject their own value without discarding other valid invitations', () => {
  const cases = [['meet', MEET, 'meetToken'], ['sled', SLED, 'sledToken'], ['skip', SKIP, 'skippingToken'], ['hello', 'quiet', 'greeting']];
  for (const [field, value, key] of cases) {
    for (const first of [value, 'invalid']) {
      const result = read('?room=' + ROOM + '&' + field + '=' + first + '&' + field + '=' + value, '#reply=' + REPLY);
      assert.equal(result[key], null, field + ':' + first);
      assert.equal(result.invitationKind, 'reply');
      assert.equal(result.replyToken, REPLY);
    }
  }
  assert.deepEqual(read('?room=' + ROOM + '&room=' + ROOM + '&hello=quiet'), empty);
  assert.deepEqual(read('?room=' + ROOM + '&%72oom=' + ROOM + '&hello=quiet'), empty);
});

test('malformed or duplicate higher-priority actions fall through to the next valid purpose', () => {
  assert.equal(read('?room=' + ROOM + '&meet=bad&sled=' + SLED).invitationKind, 'sled');
  assert.equal(read('?room=' + ROOM + '&meet=' + MEET + '&meet=' + MEET + '&skip=' + SKIP).invitationKind, 'skip');
  assert.equal(read('?room=' + ROOM + '&hello=quiet', '#reply=bad').invitationKind, 'hello');
  assert.equal(read('?room=' + ROOM + '&sled=' + SLED, '#reply=' + REPLY + '&reply=' + REPLY).invitationKind, 'sled');
});

test('an invitation in the accepted room suppresses generic guidance for every profile state', () => {
  const invitations = [
    read('?room=' + ROOM + '&meet=' + MEET), read('?room=' + ROOM, '#reply=' + REPLY),
    read('?room=' + ROOM + '&sled=' + SLED), read('?room=' + ROOM + '&skip=' + SKIP), read('?room=' + ROOM + '&hello=quiet'),
  ];
  for (const intent of invitations) {
    for (const profileChosen of [false, true]) {
      for (const recovered of [false, true]) {
        assert.deepEqual(resolve(intent, { profileChosen, recovered }), { kind: 'invitation', invitationKind: intent.invitationKind, showFirstStep: false });
      }
    }
  }
});

test('a mismatched returned room removes invitation guidance and uses ordinary arrival state', () => {
  const intent = read('?room=' + ROOM + '&meet=' + MEET);
  assert.deepEqual(resolve(intent, { roomId: OTHER_ROOM }), { kind: 'first-visit', invitationKind: null, showFirstStep: true });
  assert.deepEqual(resolve(intent, { roomId: OTHER_ROOM, profileChosen: true }), { kind: 'returning', invitationKind: null, showFirstStep: false });
  assert.deepEqual(resolve(intent, { roomId: OTHER_ROOM, recovered: true }), { kind: 'recovered', invitationKind: null, showFirstStep: false });
});

test('ordinary arrival separates new, returning and recovered guests without treating room alone as an invitation', () => {
  for (const intent of [read(), read('?room=' + ROOM)]) {
    assert.deepEqual(resolve(intent), { kind: 'first-visit', invitationKind: null, showFirstStep: true });
    assert.deepEqual(resolve(intent, { profileChosen: true }), { kind: 'returning', invitationKind: null, showFirstStep: false });
    assert.deepEqual(resolve(intent, { profileChosen: true, recovered: true }), { kind: 'recovered', invitationKind: null, showFirstStep: false });
  }
  assert.deepEqual(resolve(read(), { profileChosen: 'true', recovered: 'true' }), { kind: 'first-visit', invitationKind: null, showFirstStep: true });
});

test('arrival resolution never mutates or consumes the entry intent', () => {
  const intent = Object.freeze(read('?room=' + ROOM + '&meet=' + MEET + '&sled=' + SLED, '#reply=' + REPLY));
  const before = { ...intent };
  const first = resolve(intent);
  assert.deepEqual(resolve(intent), first);
  assert.deepEqual(intent, before);
});
