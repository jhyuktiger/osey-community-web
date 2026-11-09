import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const html = readFileSync(new URL('../public/game/player.html', import.meta.url), 'utf8');
function album(raw: string | null = '3', denied = false) {
  const values = new Map<string, string>(); if (raw !== null) values.set('osey-rate-seoul', raw);
  const writes: string[] = [], actions: unknown[] = [];
  let elements: any[] = [];
  const list = {
    markup: '',
    set innerHTML(value: string) {
      this.markup = value;
      elements = [...value.matchAll(/<(li|button)\b([^>]*\bdata-(?:pc|play)="[^"]+"[^>]*)>/g)].map(([, tag, attrs]) => ({ tagName: tag.toUpperCase(), type: attrs.match(/\btype="([^"]+)"/)?.[1] || null, label: attrs.match(/\baria-label="([^"]+)"/)?.[1] || null,
        dataset: Object.fromEntries([...attrs.matchAll(/\bdata-(pc|play)="([^"]+)"/g)].map(([, key, val]) => [key, val])), onclick: null }));
    },
    querySelectorAll(selector: string) { const key = selector.includes('data-pc') ? 'pc' : 'play'; return elements.filter(element => key in element.dataset); },
  };
  const nodes: Record<string, any> = { logList: list, albumNote: {}, openFinale: {} };
  const context = vm.createContext({
    getUn: () => 1, STAGES: [{ id: 'seoul', city: 'Seoul', pc: 'seoul.webp' }, { id: 'tokyo', city: 'Tokyo', pc: 'tokyo.webp' }, { id: 'bangkok', city: 'Bangkok' }],
    localStorage: { getItem: (key: string) => { if (denied) throw new Error('blocked'); return values.get(key) ?? null; }, setItem: (key: string) => writes.push(key), removeItem: (key: string) => writes.push(key) },
    $: (id: string) => nodes[id], t: (key: string, value: unknown) => key + (value ?? ''),
    openPc: (index: number, back: string) => actions.push({ action: 'postcard', index, back }),
    setStage: (index: number) => actions.push({ action: 'stage', index }), start: () => actions.push({ action: 'start' }),
  });
  const a = html.indexOf('const getRate='), b = html.indexOf('let pcIdx=', a);
  assert.ok(a >= 0 && b > a); vm.runInContext(html.slice(a, b), context);
  return { run: (code: string) => vm.runInContext(code, context), values, writes, actions, list, get elements() { return elements; } };
}

test('album star reads preserve valid ratings and bound malformed values without touching storage', () => {
  for (const [raw, expected] of [[null, 0], ['0', 0], ['1', 1], ['2', 2], ['3', 3], ['4', 0], ['-1', 0], ['Infinity', 0], ['NaN', 0], ['1.5', 0], ['1000000000', 0]] as const) {
    const f = album(raw);
    assert.equal(f.run("getRate('seoul')"), expected, String(raw));
    assert.deepEqual(f.writes, []);
    assert.equal(f.values.get('osey-rate-seoul') ?? null, raw);
  }
});

test('an invalid saved rating still opens every album entry and leaves its original record intact', () => {
  const f = album('Infinity');
  assert.doesNotThrow(() => f.run('renderLog()'));
  assert.equal(f.elements.length, 2);
  assert.equal(f.values.get('osey-rate-seoul'), 'Infinity');
  assert.deepEqual(f.writes, []);
});

test('album remains usable when browser storage is unavailable', () => {
  const f = album(null, true); assert.doesNotThrow(() => f.run('renderLog()'));
  assert.equal(f.run("getRate('seoul')"), 0); assert.deepEqual(f.writes, []);
});

test('album emits named native buttons for postcards and the next city, with no locked-city action', () => {
  const f = album(); f.run('renderLog()');
  assert.deepEqual(f.elements.map(element => ({ tag: element.tagName, type: element.type, label: element.label })), [
    { tag: 'BUTTON', type: 'button', label: 'Seoul' }, { tag: 'BUTTON', type: 'button', label: 'Tokyo' },
  ]);
  f.elements[0].onclick(); f.elements[1].onclick();
  assert.deepEqual(f.actions, [{ action: 'postcard', index: 0, back: 'log' }, { action: 'stage', index: 1 }, { action: 'start' }]);
  assert.deepEqual(f.writes, []);
});
