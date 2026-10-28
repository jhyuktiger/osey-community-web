import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';
import guides from '../src/data/guides.json' with { type: 'json' };
import * as positions from '../src/lib/guide-reading-position.ts';

const guideRevision = (id: string) => guides.find(guide => guide.id === id)!.updatedAt;

// Run the actual component effect. Only React's rendering boundary and browser
// layout/event I/O are substituted; the navigation and persistence code is real.
function readingPage({ width = 390, hash = '#section-2', saved = false, traversal = false, initialScroll, toolbarHeight = 51 }: { width?: number; hash?: string; saved?: boolean; traversal?: boolean; initialScroll?: number; toolbarHeight?: number } = {}) {
  const events = new EventTarget();
  const documentEvents = new EventTarget();
  const frames = new Map<number, FrameRequestCallback>();
  const styles = new Map<string, string>();
  const state: unknown[] = [];
  let nextFrame = 0;
  let now = 0;
  let scrollY = initialScroll ?? (width === 390 ? 1118 : 1031);
  let headerHeight = width === 390 ? 74 : 89;
  let resize: () => void = () => {};
  let effect: (() => (() => void)) | undefined;
  const location = new URL(`https://osey.app/guides/project-overview?checklist=network${hash}`);
  const storage = new Map<string, string>();
  if (saved) storage.set(positions.GUIDE_READING_POSITION_KEY, JSON.stringify([{ guideId: 'project-overview', updatedAt: guideRevision('project-overview'), section: 'section-2', ratio: 0.4 }]));
  const body = { id: '', matches: () => false };
  const document = {
    activeElement: body as unknown,
    body,
    documentElement: {},
    querySelector: () => header,
    getElementById: (id: string) => targets.find(target => target.id === id) ?? null,
    addEventListener: documentEvents.addEventListener.bind(documentEvents),
    removeEventListener: documentEvents.removeEventListener.bind(documentEvents),
  };
  const element = (id: string, top: number, height: number) => ({
    id, isConnected: true, tabIndex: -1, style: { setProperty: (key: string, value: string) => styles.set(key, value), removeProperty: (key: string) => styles.delete(key) },
    getBoundingClientRect: () => ({ top: top - scrollY, bottom: top + height - scrollY, height }),
    focus: () => { document.activeElement = targets.find(target => target.id === id) ?? heading; },
    matches: () => false,
  });
  const header = { getBoundingClientRect: () => ({ height: headerHeight }) };
  const heading = element('guide-heading', 220, 70);
  const nodes = [element('section-1', scrollY - 87.71875, 215.9375), element('section-2', scrollY + 158.21875, 278.078125), element('section-3', scrollY + 466.296875, 244.9375)];
  const targets = [...nodes, element('guide-source', scrollY + 750, 250), element('guide-related', scrollY + 1050, 300)];
  const articleBody = { querySelectorAll: () => nodes, getBoundingClientRect: () => ({ bottom: nodes.at(-1)!.getBoundingClientRect().bottom }) };
  const article = {
    style: heading.style,
    querySelector: (selector: string) => selector === '.guide-body' ? articleBody : heading,
    querySelectorAll: () => targets.slice(nodes.length),
  };
  const toc = { closest: () => article, getBoundingClientRect: () => ({ bottom: 800 - scrollY }) };
  const bar = { getBoundingClientRect: () => ({ height: toolbarHeight }) };
  const references = [{ current: toc }, { current: bar }, { current: { focus() {} } }, { current: null as null | (() => void) }, { current: null }];
  let refIndex = 0;
  let stateIndex = 0;
  const browser = {
    get scrollY() { return scrollY; },
    scrollTo: ({ top }: { top: number }) => { scrollY = Math.max(0, Math.round(top)); events.dispatchEvent(new Event('scroll')); },
    localStorage: { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) },
    addEventListener: events.addEventListener.bind(events), removeEventListener: events.removeEventListener.bind(events), dispatchEvent: events.dispatchEvent.bind(events),
  };
  Object.defineProperty(globalThis, 'window', { configurable: true, value: browser });
  const history = { state: {}, pushState: (_state: unknown, _unused: string, url: string) => { location.href = new URL(url, location).href; }, replaceState: (_state: unknown, _unused: string, url: string) => { location.href = new URL(url, location).href; } };
  const code = stripTypeScriptTypes(readFileSync(new URL('../src/components/guide-reading-nav.tsx', import.meta.url), 'utf8')
    .replace(/^import[\s\S]*?;\s*/gm, '')
    .replace('export function GuideReadingNav', 'function GuideReadingNav')
    .replace(/\n  return <>[\s\S]*$/, '\nreturn { navigate };\n}'));
  class BrowserElement {
    target = '';
    href: string;
    constructor(href: string) { this.href = href; }
    closest() { return this; }
    hasAttribute() { return false; }
  }
  const load = new Function('window', 'document', 'location', 'history', 'performance', 'Element', 'ResizeObserver', 'requestAnimationFrame', 'cancelAnimationFrame', 'getComputedStyle', 'useEffect', 'useRef', 'useState', 'flushSync', 'createElement', 'Fragment', 'ArrowDownRight', 'ChevronDown', ...Object.keys(positions), `${code}\nreturn GuideReadingNav;`);
  const render = load(browser, document, location, history, { getEntriesByType: () => [{ type: traversal ? 'back_forward' : 'navigate' }], now: () => now }, BrowserElement, class { constructor(callback: () => void) { resize = callback; } observe() {} disconnect() {} },
    (callback: FrameRequestCallback) => { frames.set(++nextFrame, callback); return nextFrame; }, (id: number) => frames.delete(id), () => ({ scrollPaddingTop: '110px' }),
    (callback: () => () => void) => { effect = callback; }, () => references[refIndex++], (value: unknown) => { const index = stateIndex++; state[index] = value; return [value, (next: unknown) => { state[index] = typeof next === 'function' ? next(state[index]) : next; }]; },
    (callback: () => void) => callback(), (...args: unknown[]) => args, Symbol('fragment'), () => null, () => null, ...Object.values(positions));
  const handlers = render({ guideId: 'project-overview', updatedAt: guideRevision('project-overview'), sections: nodes.map((node) => ({ title: node.id })), related: true });
  const cleanup = effect!();
  const flush = () => { for (let count = 0; frames.size && count < 12; count++) { now += 16; const batch = [...frames.values()]; frames.clear(); batch.forEach(callback => callback(now)); } };
  return {
    flush, location, document, targets, state, storage, input: (name = 'wheel') => events.dispatchEvent(new Event(name)),
    scroll(top: number) { browser.scrollTo({ top }); flush(); },
    resize(height: number) { headerHeight = height; resize(); flush(); },
    history(hash: string) { location.hash = hash; events.dispatchEvent(new Event('popstate')); events.dispatchEvent(new Event('hashchange')); flush(); },
    fragment(hash: string) { location.hash = hash; events.dispatchEvent(new Event('hashchange')); flush(); },
    click(url: string) { const event = new Event('click'); Object.defineProperties(event, { target: { value: new BrowserElement(url) }, button: { value: 0 } }); documentEvents.dispatchEvent(event); },
    navigate(id: string) { handlers.navigate({ button: 0, preventDefault() {} }, id); flush(); },
    startOver() { const reset = references[3].current; if (typeof reset === 'function') reset(); flush(); },
    get scrollY() { return scrollY; },
    close() { cleanup(); Reflect.deleteProperty(globalThis, 'window'); },
  };
}

for (const width of [390, 1440]) test(`native checklist fragment uses the measured sticky clearance at ${width}px`, () => {
  const page = readingPage({ width });
  try {
    page.flush();
    const top = page.targets[1].getBoundingClientRect().top;
    assert.ok(Math.abs(top - (width === 390 ? 141 : 156)) <= 1, `actual target top ${top} must match the measured reading line`);
    assert.equal(page.state[0], 'section-2', 'the visible destination must be the current section');
    assert.equal((page.document.activeElement as { id: string }).id, 'section-2', 'settled fragment focus follows the content');
  } finally { page.close(); }
});

test('fractional native scroll rounding does not leave the previous current label', () => {
  const page = readingPage();
  try {
    page.input();
    page.scroll(page.scrollY + 17);
    assert.equal(page.state[0], 'section-2', '141.21875px is within one pixel of the 141px reading line');
  } finally { page.close(); }
});

test('fractional current-section tolerance also saves the visible destination', () => {
  const page = readingPage();
  page.flush(); page.input(); page.scroll(1135);
  page.close();
  const saved = JSON.parse(page.storage.get(positions.GUIDE_READING_POSITION_KEY)!);
  assert.equal(saved[0].section, 'section-2', 'resuming must not land at the previous section after a rounded fragment landing');
});

test('later wheel input releases fragment reconciliation and manual reading follows geometry', () => {
  const page = readingPage();
  try {
    page.flush(); page.input(); page.scroll(page.scrollY + 400);
    const top = page.scrollY;
    page.document.activeElement = { id: 'search-input', matches: () => true };
    page.resize(104);
    assert.equal(page.scrollY, top, 'late header/font layout must not undo deliberate scrolling');
    assert.equal((page.document.activeElement as { id: string }).id, 'search-input');
    assert.equal(page.state[0], 'section-3', 'the original hash must not pin the current label');
  } finally { page.close(); }
});

test('same-guide native fragment changes and history each reconcile the new destination', () => {
  const page = readingPage();
  try {
    page.flush(); page.input();
    page.fragment('#guide-source');
    assert.equal(page.state[0], 'guide-source');
    assert.equal((page.document.activeElement as { id: string }).id, 'guide-source');
    page.history('#section-3');
    assert.equal(page.state[0], 'section-3');
    assert.equal((page.document.activeElement as { id: string }).id, 'section-3');
  } finally { page.close(); }
});

test('no-hash saved reading still restores without focus and start-over clears its position', () => {
  const page = readingPage({ hash: '', saved: true });
  try {
    page.scroll(0); page.flush();
    assert.equal(page.state[5], true);
    assert.equal((page.document.activeElement as { id: string }).id, '');
    page.startOver();
    assert.equal(page.state[5], false);
    assert.equal(page.location.hash, '');
    assert.deepEqual(JSON.parse(page.storage.get(positions.GUIDE_READING_POSITION_KEY)!), []);
    assert.equal((page.document.activeElement as { id: string }).id, 'guide-heading');
  } finally { page.close(); }
});

test('same-guide query and fragment intent wins over a saved position before Next commits the URL', () => {
  const page = readingPage({ hash: '', saved: true, initialScroll: 0 });
  try {
    page.click('https://osey.app/guides/project-overview?from=%2Fguides#section-3');
    page.flush();
    assert.equal(page.state[5], false, 'pending explicit navigation must not resume an unrelated saved offset');
    page.location.search = '?from=%2Fguides'; page.location.hash = '#section-3'; page.flush();
    assert.equal(page.state[0], 'section-3');
    assert.equal((page.document.activeElement as { id: string }).id, 'section-3');
  } finally { page.close(); }
});

test('input before the first fragment frame prevents later focus and layout jumps', () => {
  for (const input of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
    const page = readingPage();
    try {
      const before = page.scrollY; page.input(input); page.flush(); page.resize(120);
      assert.equal(page.scrollY, before, input);
      assert.equal(page.document.activeElement, page.document.body, input);
    } finally { page.close(); }
  }
});

test('passive fragments protect an active form control while an explicit TOC link focuses its destination', () => {
  const page = readingPage({ toolbarHeight: 96 });
  try {
    const control = { id: 'search-input', matches: () => true };
    page.document.activeElement = control; const before = page.scrollY; page.flush();
    assert.equal(page.scrollY, before);
    assert.equal(page.document.activeElement, control);
    page.navigate('guide-related');
    assert.equal(page.location.hash, '#guide-related');
    assert.equal(page.state[0], 'guide-related');
    assert.ok(Math.abs(page.targets.at(-1)!.getBoundingClientRect().top - 186) <= 1, 'enlarged toolbar uses its measured height');
    assert.equal((page.document.activeElement as { id: string }).id, 'guide-related');
    page.input(); page.scroll(page.scrollY - 400);
    assert.equal(page.state[0], 'section-3');
  } finally { page.close(); }
});

test('same-hash history and full-document traversal retain the browser manual reading offset', () => {
  const page = readingPage();
  try {
    page.flush(); page.input(); page.scroll(page.scrollY + 400); const before = page.scrollY;
    page.history('#section-2');
    assert.equal(page.scrollY, before);
    assert.equal(page.state[0], 'section-3');
  } finally { page.close(); }
  const restored = readingPage({ traversal: true });
  try {
    const before = restored.scrollY; restored.flush(); restored.resize(120);
    assert.equal(restored.scrollY, before, 'a remounted history entry does not realign its old hash');
    assert.equal(restored.document.activeElement, restored.document.body);
  } finally { restored.close(); }
});
