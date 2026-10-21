import test from 'node:test';
import assert from 'node:assert/strict';
import { PresenceLedger, presenceRequestStatus, readPresenceCookie, PRESENCE_WINDOW_MS } from '../worker/presence-core.ts';
import { presenceMessage, parsePresenceResponse } from '../src/i18n/presence-labels.ts';

test('presence counts a browser once, expires inactivity and never trusts caller-chosen identifiers', () => {
  let next = 0;
  const ledger = new PresenceLedger([], () => `token-${++next}`);
  const first = ledger.touch(undefined, 1000);
  assert.equal(first.active, 1);
  assert.equal(ledger.touch(first.token, 2000).active, 1);
  const forged = ledger.touch('caller-supplied', 3000);
  assert.equal(forged.token, 'token-2');
  assert.equal(forged.active, 2);
  assert.equal(ledger.touch(first.token, PRESENCE_WINDOW_MS + 3000).active, 1);
  assert.equal(ledger.size, 1);
});

test('presence survives eviction using recent server timestamps and returns unavailable at capacity', () => {
  const ledger = new PresenceLedger([{ token: 'old', lastSeen: 1 }, { token: 'recent', lastSeen: 299900 }], () => 'new', 2);
  assert.equal(ledger.touch('recent', 300002).active, 1);
  assert.equal(ledger.touch(undefined, 300003).active, 2);
  assert.throws(() => ledger.touch(undefined, 300004), /capacity/);
  assert.equal(ledger.touch('recent', 300005).active, 2);
  assert.deepEqual(ledger.prune(600006).sort(), ['new', 'recent']);
});

test('every accepted heartbeat supplies its latest server timestamp for durable restoration', () => {
  const ledger = new PresenceLedger([], () => 'one');
  ledger.touch(undefined, 0);
  let entry;
  for (const now of [20_000, 40_000, 100_000, 140_000]) entry = ledger.touch('one', now);
  const restored = new PresenceLedger([entry!], () => 'two');
  assert.equal(restored.touch(undefined, 300001).active, 2, 'cold restoration retains a recently active browser');
  assert.equal(ledger.size, 1);
});

test('API accepts only bodyless same-origin POST and rejects tracking parameters, duplicates and cross-origin calls', async () => {
  const make = (url = 'https://osey.app/api/presence', init: RequestInit = {}) => new Request(url, { method: 'POST', headers: { Origin: 'https://osey.app', 'Sec-Fetch-Site': 'same-origin' }, ...init });
  assert.equal(await presenceRequestStatus(make()), 0);
  assert.equal(await presenceRequestStatus(make(undefined, { method: 'GET' })), 405);
  assert.equal(await presenceRequestStatus(make(undefined, { headers: { Origin: 'https://evil.example' } })), 403);
  assert.equal(await presenceRequestStatus(make(undefined, { headers: {} })), 403);
  assert.equal(await presenceRequestStatus(make('https://osey.app/api/presence?title=private')), 400);
  assert.equal(await presenceRequestStatus(make(undefined, { body: 'private text' })), 400);
  // Cloudflare presents even a zero-byte POST as a readable body stream.
  const streamed = (bytes?: Uint8Array) => make(undefined, { body: new ReadableStream({ start(controller) { if (bytes) controller.enqueue(bytes); controller.close(); } }), duplex: 'half' } as RequestInit);
  assert.equal(await presenceRequestStatus(streamed()), 0);
  assert.equal(await presenceRequestStatus(streamed(new Uint8Array([1]))), 400);
  assert.equal(readPresenceCookie('a=x; osey_presence=12345678-1234-4234-8234-123456789abc'), '12345678-1234-4234-8234-123456789abc');
  assert.equal(readPresenceCookie('osey_presence=not-a-token'), undefined);
  assert.equal(readPresenceCookie('osey_presence=12345678-1234-4234-8234-123456789abc; osey_presence=12345678-1234-4234-8234-123456789abc'), undefined);
});

test('presence explains other visitors only from2, with truthful10+ and actual100+ labels in all editions', () => {
  for (const invalid of [null, {}, { available: false, active: 100, windowSeconds: 300 }, { available: true, active: -1, windowSeconds: 300 }, { available: true, active: 1.5, windowSeconds: 300 }, { available: true, active: '100', windowSeconds: 300 }, { available: true, active: 100, windowSeconds: 1 }]) assert.equal(parsePresenceResponse(invalid), null);
  assert.equal(parsePresenceResponse({ available: true, active: 100, windowSeconds: 300 }), 100);
  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id'] as const) {
    assert.equal(presenceMessage(locale, 0), null);
    assert.equal(presenceMessage(locale, 1), null);
    assert.equal(presenceMessage(locale, 2), presenceMessage(locale, 9));
    assert.ok(presenceMessage(locale, 2));
    assert.doesNotMatch(presenceMessage(locale, 9)!, /10|많은|many|muchas|온라인|^Online$|^En línea$/i);
    assert.match(presenceMessage(locale, 10)!, /10/);
    assert.equal(presenceMessage(locale, 10), presenceMessage(locale, 99));
    assert.doesNotMatch(presenceMessage(locale, 99)!, /99/);
    assert.match(presenceMessage(locale, 100)!, /100/);
  }
  assert.equal(presenceMessage('ko', 9), '지금 다른 방문자도 둘러보고 있어요');
  assert.equal(presenceMessage('ko', 10), '10명 이상 둘러보는 중');
  assert.equal(presenceMessage('ko', 100), '100명 둘러보는 중');
});
