import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { SeaBoatReplies } from '../worker/sea-boat-replies.ts';
import { SeaError } from '../worker/sea-core.ts';
import { handleSeaRequest, SeaRoom } from '../worker/sea-room.ts';

const BOAT = '07c5969a-f56c-4091-8728-8bb2f7daf6d6';
const ORIGINAL = '<img src=x onerror=alert(1)> 오래 기억할 바다';
const REPLY = '달빛 아래에서 또 만나요.';
const OWNER = 'a'.repeat(64);
const RECIPIENT = 'b'.repeat(64);
const STRANGER = 'c'.repeat(64);
const unavailable = { status: 404, message: 'boat_reply_unavailable' };

function sqliteStorage(db: DatabaseSync) {
  return {
    sql: { exec<T extends Record<string, unknown>>(query: string, ...values: (string | number)[]) { return db.prepare(query).all(...values) as T[]; } },
    transactionSync<T>(work: () => T) {
      db.exec('BEGIN');
      try { const result = work(); db.exec('COMMIT'); return result; }
      catch (error) { db.exec('ROLLBACK'); throw error; }
    },
  };
}

function fixture() {
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE sea_boats (id TEXT PRIMARY KEY, ownerId TEXT NOT NULL, number INTEGER NOT NULL, text TEXT NOT NULL)');
  db.prepare('INSERT INTO sea_boats VALUES (?,?,?,?)').run(BOAT, OWNER, 12, ORIGINAL);
  const replies = new SeaBoatReplies(sqliteStorage(db));
  const call = (id: string, action: string, fields: Record<string, unknown> = {}, now = 1000) => replies.handle(id, { action, ...fields }, now);
  const create = (now?: number) => (call(OWNER, 'reply-create', { boatId: BOAT }, now) as { thread: { threadId: string; token: string; expiresAt: number } }).thread;
  return { call, create, db, replies, close: () => db.close() };
}

test('only the saved boat owner creates an opaque link and create retries reuse the active thread', t => {
  const f = fixture(); t.after(f.close);
  assert.throws(() => f.call(STRANGER, 'reply-create', { boatId: BOAT }), unavailable);
  assert.deepEqual(f.call(OWNER, 'reply-open', { boatId: BOAT }), { thread: null });
  const link = f.create();
  assert.match(link.token, /^[a-f0-9]{64}$/);
  assert.notEqual(link.token, OWNER);
  assert.deepEqual(f.create(2000), link);
  assert.deepEqual(f.call(STRANGER, 'reply-list'), { threads: [] });
  assert.throws(() => f.call(STRANGER, 'reply-open', { boatId: BOAT }), unavailable);
});

test('the first recipient is the only guest besides the owner who can read the thread', t => {
  const f = fixture(); t.after(f.close);
  const { token, threadId, expiresAt } = f.create();
  assert.deepEqual(f.call(OWNER, 'reply-list'), { threads: [{ threadId, boatId: BOAT, number: 12, role: 'owner', status: 'waiting', expiresAt }] });
  assert.throws(() => f.call(RECIPIENT, 'reply-open', { threadId }), unavailable);
  const original = { threadId, boatId: BOAT, number: 12, role: 'recipient', status: 'opened', expiresAt, original: ORIGINAL, reply: null };
  assert.deepEqual(f.call(RECIPIENT, 'reply-open', { token }), { thread: original });
  assert.deepEqual(f.call(RECIPIENT, 'reply-open', { token }), { thread: original }, 'a retry after a dropped claim response stays authorized');
  assert.deepEqual(f.call(RECIPIENT, 'reply-open', { threadId }), { thread: original });
  assert.deepEqual(f.call(RECIPIENT, 'reply-list'), { threads: [{ threadId, boatId: BOAT, number: 12, role: 'recipient', status: 'opened', expiresAt }] });
  assert.throws(() => f.call(STRANGER, 'reply-open', { token }), unavailable);
  assert.throws(() => f.call(STRANGER, 'reply-open', { threadId }), unavailable);
  assert.throws(() => f.call(OWNER, 'reply-send', { threadId, text: REPLY }), unavailable);
});

test('a recipient can send one bounded reply and both guests can reread the pair', t => {
  const f = fixture(); t.after(f.close);
  const { token, threadId, expiresAt } = f.create();
  f.call(RECIPIENT, 'reply-open', { token });
  for (const text of ['   ', '🌙'.repeat(81), 'bad\u0000']) {
    assert.throws(() => f.call(RECIPIENT, 'reply-send', { threadId, text }), { status: 400, message: 'invalid_text' });
  }
  const pair = { threadId, boatId: BOAT, number: 12, role: 'recipient', status: 'answered', expiresAt, original: ORIGINAL, reply: { text: REPLY, createdAt: 1200 } };
  assert.deepEqual(f.call(RECIPIENT, 'reply-send', { threadId, text: REPLY }, 1200), { thread: pair });
  assert.deepEqual(f.call(RECIPIENT, 'reply-send', { threadId, text: REPLY }, 1300), { thread: pair });
  assert.throws(() => f.call(RECIPIENT, 'reply-send', { threadId, text: '다른 글' }), { status: 409, message: 'boat_reply_already_sent' });
  assert.deepEqual(f.call(OWNER, 'reply-open', { boatId: BOAT }), { thread: { ...pair, role: 'owner' } });
  assert.deepEqual(f.call(RECIPIENT, 'reply-open', { threadId }), { thread: pair });
  assert.equal(f.db.prepare('SELECT text FROM sea_boats WHERE id = ?').get(BOAT)?.text, ORIGINAL);
});

test('unread replies survive reconnects and reading on one device clears the shared owner notice', t => {
  const f = fixture(); t.after(f.close);
  const { token, threadId } = f.create();
  f.call(RECIPIENT, 'reply-open', { token });
  f.call(RECIPIENT, 'reply-send', { threadId, text: REPLY }, 1200);
  const inbox = () => f.call(OWNER, 'reply-list') as { threads: { unread?: boolean }[] };
  assert.equal(inbox().threads[0].unread, true);
  const reconnected = new SeaBoatReplies(sqliteStorage(f.db));
  assert.equal((reconnected.handle(OWNER, { action: 'reply-list' }) as { threads: { unread: boolean }[] }).threads[0].unread, true);
  f.call(OWNER, 'reply-open', { threadId });
  assert.equal(inbox().threads[0].unread, true, 'fetching a thread alone does not mark an unseen reply as read');
  assert.throws(() => f.call(STRANGER, 'reply-read', { threadId }), unavailable);
  assert.throws(() => f.call(RECIPIENT, 'reply-read', { threadId }), unavailable);
  assert.deepEqual(f.call(OWNER, 'reply-read', { threadId }, 1300), { read: true });
  assert.equal(inbox().threads[0].unread, false);
  assert.equal((reconnected.handle(OWNER, { action: 'reply-list' }) as { threads: { unread: boolean }[] }).threads[0].unread, false);
  f.call(OWNER, 'reply-read', { threadId }, 1400);
  assert.equal(f.db.prepare('SELECT ownerReadAt FROM sea_boat_replies WHERE threadId = ?').get(threadId)?.ownerReadAt, 1300);
});

test('revocation and expiry remove access, and a new link cannot reuse the old thread', t => {
  const f = fixture(); t.after(f.close);
  const link = f.create();
  f.call(RECIPIENT, 'reply-open', { token: link.token });
  assert.equal(f.replies.hasRecipient(RECIPIENT), true);
  assert.throws(() => f.call(RECIPIENT, 'reply-revoke', { threadId: link.threadId }), unavailable);
  assert.deepEqual(f.call(OWNER, 'reply-revoke', { threadId: link.threadId }), { revoked: true });
  assert.equal(f.replies.hasRecipient(RECIPIENT), false);
  assert.throws(() => f.call(RECIPIENT, 'reply-open', { token: link.token }), unavailable);
  assert.throws(() => f.call(RECIPIENT, 'reply-open', { threadId: link.threadId }), unavailable);
  const replacement = f.create(1100);
  assert.notEqual(replacement.token, link.token);
  assert.notEqual(replacement.threadId, link.threadId);
  assert.throws(() => f.call(RECIPIENT, 'reply-send', { threadId: link.threadId, text: REPLY }), unavailable);
  assert.throws(() => f.call(RECIPIENT, 'reply-open', { token: replacement.token }, replacement.expiresAt), unavailable);
  assert.deepEqual(f.call(OWNER, 'reply-open', { boatId: BOAT }, replacement.expiresAt), { thread: null });
  assert.deepEqual(f.call(OWNER, 'reply-list', {}, replacement.expiresAt), { threads: [] });
  assert.throws(() => f.call(OWNER, 'reply-open', { boatId: BOAT, token: replacement.token }), SeaError);
});

test('deleting a boat clears the recipient binding and private reply', t => {
  const f = fixture(); t.after(f.close);
  const { token, threadId } = f.create();
  f.call(RECIPIENT, 'reply-open', { token });
  f.call(RECIPIENT, 'reply-send', { threadId, text: REPLY });
  f.replies.remove(BOAT);
  f.db.prepare('DELETE FROM sea_boats WHERE id = ?').run(BOAT);
  assert.equal(f.replies.hasRecipient(RECIPIENT), false);
  assert.throws(() => f.call(RECIPIENT, 'reply-open', { threadId }), unavailable);
  assert.deepEqual(f.call(RECIPIENT, 'reply-list'), { threads: [] });
});

test('the room gateway delivers replies only to the authenticated pair and keeps them out of public state', async t => {
  const db = new DatabaseSync(':memory:'); t.after(() => db.close());
  const socket = (messages: string[], id?: string) => ({
    send(message: string) { messages.push(message); },
    close() {},
    serializeAttachment() {},
    deserializeAttachment() { return id ? { player: { id } } : null; },
  });
  const publicMessages: string[] = [];
  const sockets = [socket(publicMessages)];
  const context = { storage: sqliteStorage(db), getWebSockets: () => sockets, acceptWebSocket() {} };
  let room = new SeaRoom(context);
  const roomId = 'bd6bd955-f8dd-4238-9f76-ff6cbec63d6a';
  const env = { SEA_ROOMS: { idFromName: (id: string) => id, get: () => room } };
  const call = (path: string, body?: unknown, cookie?: string, method = 'POST') => handleSeaRequest(new Request(`https://osey.example/api/sea${path}`, {
    method,
    headers: { Origin: 'https://osey.example', 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  }), env);
  const join = async () => {
    const response = await call('/session', { roomId });
    assert.equal(response.status, 200);
    const { me } = await response.json();
    return { id: me.id, cookie: response.headers.getSetCookie().map(value => value.split(';')[0]).join('; ') };
  };
  const boats = `/rooms/${roomId}/boats`;
  const [{ id: ownerId, cookie: owner }, { id: recipientId, cookie: recipient }, { id: strangerId, cookie: stranger }] = await Promise.all([join(), join(), join()]);
  const ownerMessages: string[] = [], recipientMessages: string[] = [], strangerMessages: string[] = [];
  sockets.push(socket(ownerMessages, ownerId), socket(recipientMessages, recipientId), socket(strangerMessages, strangerId));
  const createdBoat = await call(boats, { text: ORIGINAL }, owner);
  assert.equal(createdBoat.status, 201);
  const { boat } = await createdBoat.json();
  const { thread } = await (await call(boats, { action: 'reply-create', boatId: boat.id }, owner)).json();
  const updates = (messages: string[]) => messages.map(message => JSON.parse(message)).filter(message => message.type === 'boat-reply-updated');
  assert.equal((await call(boats, { action: 'reply-open', token: thread.token })).status, 401);
  assert.equal((await call(boats, { action: 'reply-open', token: thread.token }, owner)).status, 200);
  assert.deepEqual(updates(ownerMessages), [], 'opening your own link does not claim it');
  assert.equal((await call(boats, { action: 'reply-open', token: thread.token }, recipient)).status, 200);
  assert.deepEqual(updates(ownerMessages), [{ type: 'boat-reply-updated', boatId: boat.id, reason: 'opened' }]);
  assert.equal((await call(boats, { action: 'reply-open', token: thread.token }, recipient)).status, 200);
  assert.equal((await call(boats, { action: 'reply-open', token: thread.token }, stranger)).status, 404);
  assert.equal((await call(boats, { action: 'reply-send', threadId: thread.threadId, text: REPLY }, recipient)).status, 200);
  assert.equal((await call(boats, { action: 'reply-send', threadId: thread.threadId, text: REPLY }, recipient)).status, 200);
  assert.deepEqual(updates(ownerMessages), [
    { type: 'boat-reply-updated', boatId: boat.id, reason: 'opened' },
    { type: 'boat-reply-updated', boatId: boat.id, reason: 'replied' },
  ]);
  assert.deepEqual(updates([...publicMessages, ...recipientMessages, ...strangerMessages]), []);

  room = new SeaRoom(context);
  const read = await call(boats, { action: 'reply-open', threadId: thread.threadId }, owner);
  assert.equal(read.headers.get('Cache-Control'), 'no-store');
  assert.equal((await read.json()).thread.reply.text, REPLY);
  const publicState = await (await call('/session', { roomId }, stranger)).json();
  assert.deepEqual(publicState.mine, []);
  assert.equal(publicState.boats.length, 1);
  const observed = JSON.stringify({ publicState, messages: [...publicMessages, ...ownerMessages, ...recipientMessages, ...strangerMessages] });
  for (const secret of [ORIGINAL, REPLY, thread.token, thread.threadId]) assert.ok(!observed.includes(secret));
  assert.equal((await call(`${boats}/${boat.id}`, undefined, owner, 'DELETE')).status, 204);
  assert.equal((await call(boats, { action: 'reply-open', threadId: thread.threadId }, recipient)).status, 404);
});

test('an accepted pair stays in both inboxes after its bearer link expires', t => {
  const f = fixture(); t.after(f.close);
  const {token,threadId,expiresAt}=f.create();
  f.call(RECIPIENT,'reply-open',{token},expiresAt-1);
  assert.throws(()=>f.call(RECIPIENT,'reply-open',{token},expiresAt),unavailable);
  f.call(RECIPIENT,'reply-send',{threadId,text:REPLY},expiresAt+1000);
  for (const reader of [OWNER,RECIPIENT]) {
    const value=f.call(reader,'reply-open',{threadId},expiresAt+1001);
    assert.equal('thread' in value && value.thread?.reply?.text,REPLY);
    const inbox=f.call(reader,'reply-list',{},expiresAt+1002);
    assert.ok('threads' in inbox && inbox.threads?.some(item=>item.threadId===threadId));
  }
  assert.throws(()=>f.call(STRANGER,'reply-open',{threadId},expiresAt+1003),unavailable);
});
