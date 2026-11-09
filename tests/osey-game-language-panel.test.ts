import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const html = readFileSync(new URL('../public/game/player.html', import.meta.url), 'utf8');
function panel(language = 'vi') {
  const timers = new Map<number, () => void>(), frames: (() => void)[] = [], listeners = new Map<string, ((event: any) => void)[]>();
  let id = 0;
  const document = { activeElement: null as any };
  const button = (language: string, selected = false): any => ({
    tagName: 'BUTTON', dataset: { l: language }, selected, scrolled: false,
    focus() { document.activeElement = this; }, scrollIntoView() { this.scrolled = true; },
  });
  let buttons: any[] = [];
  const list = {
    set innerHTML(value: string) { buttons = [...value.matchAll(/<button\b[^>]*data-l="([^"]+)"[^>]*class="([^"]*)"[^>]*>/g)].map(([, lg, cls]) => button(lg, cls === 'cur')); },
    querySelectorAll: () => buttons,
    querySelector: () => buttons.find(item => item.selected),
  };
  const trigger: any = { id: 'langBtn', focus() { document.activeElement = trigger; } };
  const sheet = {
    hidden: true, classList: { add() {}, remove() {} },
    querySelector: () => ({ onclick: null }),
    addEventListener(name: string, callback: (event: any) => void) { listeners.set(name, [...listeners.get(name) || [], callback]); },
  };
  const context = vm.createContext({
    LANG: language, LANGS: { ko: '한국어', en: 'English', zh: '简体中文', ja: '日本語', es: 'Español', id: 'Bahasa Indonesia', vi: 'Tiếng Việt' },
    $: (value: string) => ({ langSheet: sheet, langList: list, langBtn: trigger })[value], document,
    applyLang() {}, requestAnimationFrame: (callback: () => void) => frames.push(callback),
    setTimeout: (callback: () => void) => { timers.set(++id, callback); return id; }, clearTimeout: (value: number) => timers.delete(value),
  });
  const start = html.indexOf('function openLang('), end = html.indexOf("$('langBtn').onclick=openLang;", start);
  assert.ok(start >= 0 && end > start);
  vm.runInContext(html.slice(start, end), context);
  const run = (code: string) => vm.runInContext(code, context);
  return { run, document, sheet, trigger, get buttons() { return buttons; }, flushFrames() { frames.splice(0).forEach(callback => callback()); }, flushTimers() { const callbacks = [...timers.values()]; timers.clear(); callbacks.forEach(callback => callback()); },
    key(shiftKey = false) { let prevented = false; const event = { key: 'Tab', shiftKey, preventDefault() { prevented = true; } }; for (const callback of listeners.get('keydown') || []) callback(event); return prevented; } };
}

test('opening language selection focuses and reveals the current language within its scrollable list', () => {
  const f = panel(); f.run('openLang()'); f.flushFrames();
  assert.equal(f.document.activeElement?.dataset.l, 'vi');
  assert.equal(f.buttons[6].scrolled, true);
});

test('language selection wraps native Tab focus at the first and last choice', () => {
  const f = panel('ko'); f.run('openLang()'); f.flushFrames();
  f.buttons[0].focus(); assert.equal(f.key(true), true); assert.equal(f.document.activeElement.dataset.l, 'vi');
  assert.equal(f.key(false), true); assert.equal(f.document.activeElement.dataset.l, 'ko');
});

test('closing language selection returns focus to its actual trigger', () => {
  const f = panel(); f.run('openLang()'); f.flushFrames(); f.buttons[6].focus();
  f.run('closeLang()');
  assert.equal(f.document.activeElement, f.trigger);
});

test('reopening language selection cancels the pending close animation', () => {
  const f = panel(); f.run('openLang()'); f.flushFrames(); f.run('closeLang();openLang()'); f.flushFrames(); f.flushTimers();
  assert.equal(f.sheet.hidden, false);
});
