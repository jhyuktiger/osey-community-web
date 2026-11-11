import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createContext, runInContext } from 'node:vm';

let ui: { buildBoatReplyUrl: (location: URL, room: string, token: string) => string; getBoatReplyToken: (location: URL) => string | null } | undefined;
const modulePath = '../public/sea/boat-replies-ui.js';
try { ui = await import(modulePath); } catch {}

const ROOM = 'bd6bd955-f8dd-4238-9f76-ff6cbec63d6a';
const TOKEN = '09c74c4c973f30395d4420ac34dfa1b79258d49f76cf097139c62340fa6532b4';

test('the share URL keeps the reply secret in the browser fragment', () => {
  assert.ok(ui, 'the boat reply browser module is available');
  const page = new URL('https://osey.example/sea?room=old&meet=old#old');
  const link = new URL(ui.buildBoatReplyUrl(page, ROOM, TOKEN));
  assert.equal(link.pathname, '/sea');
  assert.equal(link.search, '?room=' + ROOM);
  assert.equal(link.hash, '#reply=' + TOKEN);
  assert.equal(ui.getBoatReplyToken(link), TOKEN);
  assert.equal(ui.getBoatReplyToken(new URL(`https://osey.example/sea?room=${ROOM}&reply=${TOKEN}`)), null);
  assert.equal(ui.getBoatReplyToken(new URL(`https://osey.example/sea#reply=${TOKEN}`)), null);
  assert.equal(ui.getBoatReplyToken(new URL(`https://osey.example/sea?room=${ROOM}#reply=${TOKEN}&reply=${TOKEN}`)), null);
});

test('a reply link opens in an already connected room and can be reopened after dismissal', async () => {
  assert.ok(ui);
  const source = readFileSync(new URL('../public/sea/app.js', import.meta.url), 'utf8');
  const start = source.includes('function locationMatchesRoom(') ? 'function locationMatchesRoom(' : 'function resumeIncomingExperienceSoon(';
  const dispatcher = source.slice(source.indexOf(start), source.indexOf('function refreshEveningScene('));
  const dismissal = source.match(/function dismissPanel\(\) \{[^}]+\}/)?.[0] ?? '';
  const window = new EventTarget();
  const location = new URL('https://osey.example/sea?room=' + ROOM);
  const opened: string[] = [];
  const context = createContext({
    window, location, URL, URLSearchParams, queueMicrotask, document: { hidden: false },
    history: { replaceState: (_state: unknown, _title: string, url: URL) => { location.href = url.href; } },
    roomId: ROOM, requestedRoom: null, snapshotEpoch: 1, socketEpoch: 1, connected: true, ready: true,
    pendingMeet: null, pendingReply: null, pendingSkipping: null, panel: null, selectedId: null,
    stargazing: false, destroyed: false, getBoatReplyToken: ui.getBoatReplyToken,
    worldControlsLocked: () => Boolean(context.panel), dismissFirstStep: () => {},
    closePanel: () => { context.panel = null; context.resumeIncomingExperienceSoon(); },
    openPanel: (panel: string, token: string) => { context.panel = panel; context.selectedId = token; opened.push(token); },
  });
  runInContext(dispatcher + '\n' + dismissal, context);
  const changeHash = async (token: string) => {
    location.hash = '#reply=' + token;
    window.dispatchEvent(new Event('hashchange'));
    await Promise.resolve();
  };
  await changeHash('invalid');
  assert.deepEqual(opened, []);
  await changeHash(TOKEN);
  assert.deepEqual(opened, [TOKEN]);

  const nextToken = 'b'.repeat(64);
  await changeHash(nextToken);
  assert.deepEqual(opened, [TOKEN]);
  context.clearIncomingReplyHash(TOKEN);
  assert.equal(location.hash, '#reply=' + nextToken);
  context.dismissPanel();
  await Promise.resolve();
  assert.deepEqual(opened, [TOKEN, nextToken]);
  context.dismissPanel();
  await Promise.resolve();
  assert.equal(location.hash, '');
  assert.deepEqual(opened, [TOKEN, nextToken]);
  await changeHash(nextToken);
  assert.deepEqual(opened, [TOKEN, nextToken, nextToken]);
});
