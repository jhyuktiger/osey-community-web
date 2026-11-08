import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const html = readFileSync(new URL('../public/game/player.html', import.meta.url), 'utf8');
const cityIds = ['seoul','tokyo','bangkok','dubai','rome','paris','newyork','rio'];
function fixture(locale = 'ko', values: Record<string, string> = {}, denied = false) {
  const labels = html.match(/const L=\{ko:\{[\s\S]*?(?=\nlet T=L\[LANG\];)/)?.[0];
  assert.ok(labels, 'Read the actual seven language game text');
  const code = html.match(/\/\* Integration revisit state\. \*\/([\s\S]*?)\/\* End integration revisit state\. \*\//)?.[1];
  assert.ok(code, 'The game has a bounded real revisit state implementation');
  const writes: string[] = [], nodes: Record<string, { hidden: boolean; textContent: string; classList: { toggle: (name: string, on: boolean) => void } }> = {};
  const context = vm.createContext({ seen: false, localStorage: { getItem: (key: string) => { if (denied) throw new Error('blocked'); return values[key] ?? null; }, setItem: (key: string) => writes.push(key) }, $: (id: string) => nodes[id] ??= { hidden: false, textContent: '', classList: { toggle() {} } } });
  vm.runInContext(labels + `\nconst LANG=${JSON.stringify(locale)};const T=L[LANG];const t=(key,...args)=>typeof T[key]==='function'?T[key](...args):T[key];const STAGES=${JSON.stringify(cityIds)}.map(id=>({id,city:T.places[id][1]}));\n` + code, context);
  const run = (source: string) => vm.runInContext(source, context);
  return { context, run, nodes, writes };
}

test('completed ports accept only the game integer range and do not rewrite stored values', () => {
  const f = fixture();
  for (let count = 0; count <= 8; count++) assert.equal(f.run(`normalizeCompletedPorts(${JSON.stringify(String(count))})`), count);
  for (const raw of [null, '', '-1', '9', '99', 'Infinity', 'NaN', '1.5', ' 1 ', '01', '0x2', '2abc', '1e0']) assert.equal(f.run(`normalizeCompletedPorts(${JSON.stringify(raw)})`), 0, String(raw));
  assert.deepEqual(f.writes, []);
});

test('a pristine visit hides the progress panel while a returning zero shows the actual first port', () => {
  const first = fixture(); first.run('updateStartProgress()');
  assert.equal(first.nodes.startProgress.hidden, true); assert.equal(first.nodes.quick.hidden, true);
  const visited = fixture('ko', { 'osey-howto-seen': '1' }); visited.run('updateStartProgress()');
  assert.equal(visited.nodes.startProgress.hidden, false); assert.match(visited.nodes.startProgressPort.textContent, /서울/); assert.match(visited.nodes.startProgressCount.textContent, /0\s*\/\s*8/); assert.equal(visited.nodes.quick.hidden, false);
});

test('revisit identifies the next actual port and collected postcards for incomplete voyages', () => {
  const f = fixture('en', { 'osey-unlocked': '1' }); f.run('updateStartProgress()');
  assert.match(f.nodes.startProgressPort.textContent, /Tokyo/); assert.match(f.nodes.startProgressCount.textContent, /1\s*\/\s*8/); assert.equal(f.nodes.openLog.hidden, false);
  f.context.localStorage.getItem = (key: string) => key === 'osey-unlocked' ? '7' : null;
  f.run('updateStartProgress()');
  assert.match(f.nodes.startProgressPort.textContent, /Rio/); assert.match(f.nodes.startProgressCount.textContent, /7\s*\/\s*8/);
});

test('all eight completed ports show completion and replay without inventing a ninth port', () => {
  const f = fixture('en', { 'osey-unlocked': '8' }); f.run('updateStartProgress()');
  assert.equal(f.nodes.startProgressPort.textContent, 'World voyage complete'); assert.match(f.nodes.startProgressCount.textContent, /8\s*\/\s*8/); assert.match(f.nodes.quick.textContent, /again/); assert.match(f.nodes.quick.textContent, /Rio/); assert.equal(f.nodes.openLog.hidden, false);
  assert.equal(f.run('voyageStartProgress(8, true, STAGES).nextCity'), null);
});

test('progress and internal return labels use each selected game language', () => {
  const expected: Record<string, string> = { ko: '게임 처음으로', en: 'Game start', zh: '游戏开始页面', ja: 'ゲームの最初へ', es: 'Inicio del juego', id: 'Awal game', vi: 'Màn hình đầu trò chơi' };
  for (const [locale, home] of Object.entries(expected)) {
    const f = fixture(locale, { 'osey-unlocked': '1' }); f.run('updateStartProgress()');
    assert.equal(f.run('T.home'), home); assert.ok(f.nodes.startProgressPort.textContent.includes(f.run('T.places.tokyo[1]'))); assert.match(f.nodes.startProgressCount.textContent, /1\s*\/\s*8/);
    if (locale !== 'ko') assert.doesNotMatch(f.nodes.startProgressPort.textContent + f.nodes.startProgressCount.textContent, /[가-힣]/);
    f.context.localStorage.getItem = (key: string) => key === 'osey-unlocked' ? '8' : null; f.run('updateStartProgress()');
    assert.ok(f.nodes.quick.textContent.includes(f.run('T.places.rio[1]')), `${locale} names the actual replay destination`);
  }
});

test('denied storage safely hides unknown progress and preserves in-memory visited state', () => {
  const f = fixture('ko', {}, true);
  assert.equal(f.run('readCompletedPorts()'), 0); f.run('updateStartProgress()'); assert.equal(f.nodes.startProgress.hidden, true);
  f.context.seen = true; f.run('updateStartProgress()'); assert.equal(f.nodes.startProgress.hidden, false); assert.match(f.nodes.startProgressPort.textContent, /서울/); assert.deepEqual(f.writes, []);
});
