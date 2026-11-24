import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const html = readFileSync(new URL('../public/game/player.html', import.meta.url), 'utf8');
function fixture(storedSound: string | null = null) {
  const storage = new Map([['osey-unlocked', '1'], ['osey-rate-seoul', '3'], ['osey-howto-seen', '1']]);
  if (storedSound !== null) storage.set('osey-sound', storedSound);
  const listeners = new Map<string, (event: any) => void>();
  let focused = '', overlay = 'howto';
  const buttons: Record<string, any> = {};
  for (const id of ['easy', 'snd', 'snd2', 'next', 'langNow', 'howtoBack', 'quick', 'openLog', 'toEasy', 'pauseHome']) {
    const tag = html.match(new RegExp('<button\\b[^>]*\\bid="' + id + '"[^>]*>'))?.[0] || '';
    const classes = new Set(tag.match(/class="([^"]*)"/)?.[1].split(/\s+/) || []);
    const attrs = new Map([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, key, value]) => [key, value]));
    const button: any = { id, hidden: false, dataset: { tAria: id === 'easy' ? 'easy' : 'sound' },
      getAttribute: (key: string) => attrs.get(key) ?? null,
      setAttribute: (key: string, value: string) => attrs.set(key, String(value)),
      classList: { contains: (key: string) => classes.has(key), add: (key: string) => classes.add(key), toggle(key: string, value?: boolean) { const on = value ?? !classes.has(key); if (on) classes.add(key); else classes.delete(key); } },
      focus() { focused = id; }, click() { button.onclick?.({ currentTarget: button }); },
    };
    buttons[id] = button;
  }
  const overlays = ['start', 'howto', 'pause'].map(id => ({ id, classList: { contains: (name: string) => name === 'on' && overlay === id, toggle(_name: string, enabled: boolean) { if (enabled) overlay = id; } } }));
  buttons.howto = overlays[1];
  const music: string[] = [], stages: number[] = [];
  const document = { title: '', documentElement: { lang: 'ko' }, querySelectorAll(selector: string) {
    if (selector === '#snd,#snd2') return [buttons.snd, buttons.snd2];
    if (selector === '[data-home]') return [buttons.howtoBack, buttons.pauseHome];
    if (selector === '[data-t-aria]') return [buttons.easy, buttons.snd, buttons.snd2];
    if (selector === '.ov') return overlays;
    return [];
  } };
  const context = vm.createContext({ document, easy: false, soundOn: true, localStorage: { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) },
    bgm: { paused: true, pause() { this.paused = true; } }, bgmKey: null, music: (key: string) => music.push(key), sfx: { popup() {}, press() {} },
    show(id: string) { overlay = id; }, start() {}, running: false, roundActive: false, S: { phase: 'menu' },
    readCompletedPorts: () => 1, STAGES: Array.from({ length: 8 }, (_, id) => ({ id })), stageIdx: 1, setStage: (id: number) => stages.push(id),
    updateStartProgress() {}, updateAcademyExit() {}, notifyNavigationState() {}, notifyHost() {}, fitCards() {}, celebrate() {},
    setTimeout() {}, addEventListener: (name: string, callback: (event: any) => void) => listeners.set(name, callback),
    langOpen: false, closeLang() {}, langSheet: null, LANG: 'ko', LANGS: { ko: '한국어', ja: '日本語' }, L: { ja: { fruits: [], places: Object.fromEntries(Array.from({ length: 8 }, (_, id) => [id, ['country', 'city', 'sights']])) } },
    T: {}, NAMES: [], t: (key: string) => key, URL, location: { href: 'https://osey.app/game/player.html?lang=ko' }, history: { replaceState() {} },
  });
  context.buttons = buttons;
  vm.runInContext('const $=id=>buttons[id];', context);
  const settingsStart = html.indexOf("$('easy').onclick"), settingsEnd = html.indexOf('/* Integration revisit state. */', settingsStart);
  // Include setting helpers as soon as they are present, rather than substituting them.
  const helperStart = html.lastIndexOf('function setEasy(', settingsStart);
  vm.runInContext(html.slice(helperStart >= 0 ? helperStart : settingsStart, settingsEnd), context);
  const returnStart = html.indexOf("document.querySelectorAll('[data-home]')"), returnEnd = html.indexOf("$('nextCity').onclick", returnStart);
  vm.runInContext(html.slice(returnStart, returnEnd), context);
  const escapeStart = html.indexOf("addEventListener('keydown',e=>{if(e.key!=='Escape')"), escapeEnd = html.indexOf("$('langNow').textContent", escapeStart);
  vm.runInContext(html.slice(escapeStart, escapeEnd), context);
  buttons.langSheet = { hidden: true };
  return { context, buttons, storage, music, stages, get focused() { return focused; }, get overlay() { return overlay; }, run: (source: string) => vm.runInContext(source, context), escape(extra: Record<string, unknown> = {}) { let prevented = false; listeners.get('keydown')?.({ key: 'Escape', preventDefault() { prevented = true; }, ...extra }); return prevented; } };
}

test('setting buttons expose their actual default pressed state', () => {
  const f = fixture();
  assert.equal(f.buttons.easy.getAttribute('aria-pressed'), 'false');
  assert.equal(f.buttons.snd.getAttribute('aria-pressed'), 'true');
  assert.equal(f.buttons.snd2.getAttribute('aria-pressed'), 'true');
});

test('Easy and both Sound buttons keep pressed state synchronized with their booleans', () => {
  const f = fixture();
  f.buttons.easy.click(); assert.equal(f.context.easy, true); assert.equal(f.buttons.easy.getAttribute('aria-pressed'), 'true');
  f.buttons.easy.click(); assert.equal(f.context.easy, false); assert.equal(f.buttons.easy.getAttribute('aria-pressed'), 'false');
  f.buttons.snd.click();
  for (const id of ['snd', 'snd2']) assert.equal(f.buttons[id].getAttribute('aria-pressed'), 'false');
  f.buttons.snd2.click();
  for (const id of ['snd', 'snd2']) assert.equal(f.buttons[id].getAttribute('aria-pressed'), 'true');
  assert.equal(f.context.soundOn, true);
});

test('restoring saved muted sound updates the real state and both accessible controls', () => {
  const f = fixture('0');
  assert.equal(f.context.soundOn, false);
  for (const id of ['snd', 'snd2']) assert.equal(f.buttons[id].getAttribute('aria-pressed'), 'false');
  assert.equal(f.storage.get('osey-unlocked'), '1'); assert.equal(f.storage.get('osey-rate-seoul'), '3');
});

test('Easy retry updates the same accessible state before starting another round', () => {
  const f = fixture();
  const handler = html.match(/\$\('toEasy'\)\.onclick=([^\n]+)/)?.[0]; assert.ok(handler);
  f.run(handler); f.buttons.toEasy.click();
  assert.equal(f.context.easy, true); assert.equal(f.buttons.easy.getAttribute('aria-pressed'), 'true');
});

test('language changes keep Easy and restored Sound state intact', () => {
  const f = fixture('0'); f.buttons.easy.click();
  const start = html.indexOf('function applyLang('), end = html.indexOf('function openLang(', start);
  f.run(html.slice(start, end) + ';applyLang("ja");');
  assert.equal(f.context.LANG, 'ja'); assert.equal(f.buttons.easy.getAttribute('aria-pressed'), 'true');
  assert.equal(f.buttons.snd.getAttribute('aria-pressed'), 'false'); assert.equal(f.storage.get('osey-rate-seoul'), '3');
});

test('how-to provides the existing localized internal game-start action', () => {
  const howto = html.slice(html.indexOf('<div class="ov" id="howto">'), html.indexOf('<div class="ov" id="clear">'));
  assert.match(howto, /<button\b[^>]*id="howtoBack"[^>]*data-home[^>]*>[\s\S]*?data-t="home"/);
});

test('how-to return uses the existing safe title-screen path and restores its trigger focus', () => {
  const f = fixture('0'); const before = [...f.storage]; f.buttons.howtoBack.click();
  assert.equal(f.overlay, 'start'); assert.equal(f.focused, 'next');
  assert.equal(f.context.running, false); assert.equal((f.context.S as any).phase, 'menu');
  assert.equal(f.context.LANG, 'ko'); assert.deepEqual([...f.storage], before);
  assert.deepEqual(f.music, ['title']); assert.deepEqual(f.stages, [1]);
});

test('Escape returns from how-to through the same internal action', () => {
  const f = fixture(); assert.equal(f.escape(), true);
  assert.equal(f.overlay, 'start'); assert.equal(f.focused, 'next'); assert.equal(f.context.roundActive, false);
});


test('an IME composition Escape leaves the how-to and its return action untouched', () => {
  for (const extra of [{ isComposing: true }, { keyCode: 229 }]) {
    const f = fixture(); assert.equal(f.escape(extra), false);
    assert.equal(f.overlay, 'howto'); assert.equal(f.focused, '');
  }
});
