import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import vm from 'node:vm';

type GameLanguage = 'ko' | 'en' | 'zh' | 'ja' | 'es' | 'id' | 'vi';
type GameMessage = { type: 'osey-game-ready' | 'osey-game-language'; language: GameLanguage };
type MessageInput = { source: unknown; origin: string; data: unknown };
type GameRuntime = {
  normalizeGameLanguage(value: unknown): GameLanguage;
  localizedGameLinks(language: GameLanguage): { home: string; academy: string };
  readPlayerMessage(event: MessageInput, source: unknown, origin: string): GameMessage | null;
  makePlayerDocument(source: string, language: unknown): string;
  gameCopy: Record<GameLanguage, { title: string; home: string; academy: string; loading: string; error: string; retry: string }>;
};
const runtimeUrl = new URL('../public/game/runtime.js', import.meta.url);
async function runtime(): Promise<GameRuntime> {
  assert.ok(existsSync(runtimeUrl), 'game wrapper runtime must exist');
  return await import(runtimeUrl.href) as GameRuntime;
}

test('game entry accepts only supported languages and keeps every exit on the matching site locale', async () => {
  const game = await runtime();
  for (const [input, language, home, academy] of [
    ['ko', 'ko', '/', '/academy'], ['en', 'en', '/en', '/en/academy'],
    ['zh-CN', 'zh', '/zh-CN', '/zh-CN/academy'], ['zh', 'zh', '/zh-CN', '/zh-CN/academy'],
    ['ja', 'ja', '/ja', '/ja/academy'], ['es', 'es', '/es', '/es/academy'],
    ['id', 'id', '/id', '/id/academy'], ['vi', 'vi', '/vi', '/vi/academy'],
  ] as const) {
    assert.equal(game.normalizeGameLanguage(input), language);
    assert.deepEqual(game.localizedGameLinks(language), { home, academy });
    for (const value of Object.values(game.gameCopy[language])) assert.ok(value.trim().length > 0);
  }
  for (const value of [null, undefined, '', 'constructor', 'EN', '//evil.example', '</script><script>alert(1)</script>', {}, ['en']]) {
    assert.equal(game.normalizeGameLanguage(value), 'ko');
  }
});

test('game bridge ignores other frames, other origins, malformed messages and unsupported languages', async () => {
  const game = await runtime();
  const source = {};
  const valid: MessageInput = { source, origin: 'https://osey.app', data: { type: 'osey-game-language', language: 'vi' } };
  assert.deepEqual(game.readPlayerMessage(valid, source, 'https://osey.app'), { type: 'osey-game-language', language: 'vi' });
  assert.deepEqual(game.readPlayerMessage({ ...valid, data: { type: 'osey-game-ready', language: 'en' } }, source, valid.origin), { type: 'osey-game-ready', language: 'en' });
  for (const event of [
    { ...valid, source: {} }, { ...valid, origin: 'https://evil.example' },
    ...[null, [], 'en', {}, { type: 'osey-game-language', language: 'zh-CN' },
      { type: 'osey-game-language', language: 'constructor' }, { type: 'unknown', language: 'ko' },
      { type: 'osey-game-ready' }, { type: 'osey-game-language', language: { toString: () => 'en' } }]
      .map(data => ({ ...valid, data })),
  ]) assert.equal(game.readPlayerMessage(event, source, valid.origin), null);
});

test('trusted player injection sets an allowlisted language without interpreting query text as markup', async () => {
  const game = await runtime();
  const source = '<!doctype html><html><head><meta charset="utf-8"></head><body>Original game</body></html>';
  for (const [input, expected] of [['en', 'en'], ['zh-CN', 'zh'], ['</script><img src=x onerror=alert(1)>', 'ko']] as const) {
    const result = game.makePlayerDocument(source, input);
    assert.ok(result.includes('<body>Original game</body>'));
    const scripts = [...result.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    assert.equal(scripts.length, 1);
    const window: { __OSEY_GAME_LANG?: string } = {};
    vm.runInNewContext(scripts[0][1], { window });
    assert.equal(window.__OSEY_GAME_LANG, expected);
    assert.ok(!result.includes('onerror='));
  }
  assert.throws(() => game.makePlayerDocument('<p>Wrong payload</p>', 'en'));
});

test('deployed game keeps every bundled audio reference valid and each public file below hosting limits', async () => {
  const root = new URL('../public/game/', import.meta.url);
  assert.ok(existsSync(new URL('player.html', root)), 'copied player must exist');
  const player = await readFile(new URL('player.html', root), 'utf8');
  const references = [...new Set([...player.matchAll(/audio\/[a-z_]+\.mp3/g)].map(match => match[0]))].sort();
  assert.equal(references.length, 22);
  const audio = (await readdir(new URL('audio/', root))).sort();
  assert.deepEqual(references.map(path => path.slice(6)), audio);
  for (const path of ['index.html', 'player.html', 'runtime.js', ...references]) {
    assert.ok((await stat(new URL(path, root))).size < 25 * 1024 * 1024, `${path} exceeds static host limit`);
  }
});

test('public HTML excludes indexing and only embeds the player through a trusted srcdoc document', async () => {
  const root = new URL('../public/game/', import.meta.url);
  assert.ok(existsSync(new URL('index.html', root)), 'game shell must exist');
  const shell = await readFile(new URL('index.html', root), 'utf8');
  const player = await readFile(new URL('player.html', root), 'utf8');
  for (const html of [shell, player]) assert.match(html, /<meta\s+name="robots"\s+content="noindex,\s*nofollow"/);
  assert.match(player, /<base href="\/game\/">/);
  assert.match(shell, /<iframe\b[^>]*allow="web-share"/);
  assert.doesNotMatch(shell, /<iframe\b[^>]*\ssrc=/);
  assert.match(shell, /<noscript>[\s\S]*?href="\/game\/player\.html\?lang=ko"/);
});


test('srcdoc player sends readiness and language messages to the inherited site origin', async () => {
  const player = await readFile(new URL('../public/game/player.html', import.meta.url), 'utf8');
  const start = player.indexOf('function notifyHost(');
  const end = player.indexOf('function notifyNavigationState(', start);
  assert.ok(start >= 0 && end > start, 'player host bridge must exist');
  const messages: { data: GameMessage; origin: string }[] = [];
  const parent = { postMessage: (data: GameMessage, origin: string) => messages.push({ data, origin }) };
  vm.runInNewContext(player.slice(start, end) + ";notifyHost('osey-game-ready');notifyHost('osey-game-language');", {
    parent, window: {}, document: { baseURI: 'https://osey.app/game/' }, location: { origin: 'null' }, URL, LANG: 'zh',
  });
  assert.equal(messages.length, 2);
  assert.deepEqual(messages.map(message => message.origin), ['https://osey.app', 'https://osey.app']);
  assert.deepEqual(messages.map(message => message.data.type), ['osey-game-ready', 'osey-game-language']);
});
