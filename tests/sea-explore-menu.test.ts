import assert from 'node:assert/strict';
import test from 'node:test';

const modulePath = '../public/sea/explore-menu.js';
let menu: any;
try { menu = await import(modulePath); } catch (error: any) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
}
const categories = ['places', 'play', 'settings'];
function model(category: any = 'places', options: Record<string, unknown> = {}) {
  assert.equal(typeof menu?.getExploreMenuModel, 'function', 'the grouped menu model must be available');
  return menu.getExploreMenuModel(category, options);
}
function items(value: any): any[] {
  return [...value.direct, ...value.sections.flatMap((section: any) => section.items)];
}

test('the category selector has one selected native-button choice and unknown categories use places', () => {
  for (const category of categories) {
    const value = model(category);
    assert.equal(value.category, category);
    assert.deepEqual(value.categories.map((entry: any) => entry.id), categories);
    assert.deepEqual(value.categories.filter((entry: any) => entry.selected).map((entry: any) => entry.id), [category]);
  }
  for (const category of ['unknown', '__proto__', 'constructor', '', null, undefined]) {
    assert.equal(model(category).category, 'places');
  }
});

test('boats and the private result inbox stay directly reachable in every category', () => {
  for (const category of categories) {
    const value = model(category, { inboxLabel: '도전 결과함 · 새 결과 2개' });
    assert.deepEqual(value.direct.slice(0, 2).map((item: any) => item.action), ['fleet', 'sled-inbox']);
    assert.match(value.direct[0].label, /종이배.*답장/);
    assert.equal(value.direct[1].label, '도전 결과함 · 새 결과 2개');
    assert.equal(items(value).filter(item => item.action === 'sled-inbox').length, 1);
  }
});

test('visiting and mining shortcuts appear only when their current state permits them', () => {
  for (const category of categories) {
    assert.ok(!items(model(category)).some(item => ['return-home-beach', 'mining-dock'].includes(item.action)));
    const visiting = model(category, { visiting: true });
    assert.ok(visiting.direct.some((item: any) => item.action === 'return-home-beach'));
    assert.ok(!visiting.direct.some((item: any) => item.action === 'mining-dock'));
    const glowing = model(category, { hasMiningGlow: true });
    assert.ok(glowing.direct.some((item: any) => item.action === 'mining-dock'));
    assert.ok(!glowing.direct.some((item: any) => item.action === 'return-home-beach'));
  }
});

test('the category union preserves the original actions, destinations and all scenery choices', () => {
  const all = categories.flatMap(category => items(model(category, { visiting: true, hasMiningGlow: true })));
  const actions = new Set(all.filter(item => item.kind === 'action').map(item => item.action));
  const originalActions = ['skipping', 'evening', 'photo', 'museum', 'social', 'camera-menu', 'mining-overview', 'stargaze', 'sound',
    'wardrobe', 'sled-records', 'sled-inbox', 'quality', 'recovery', 'connection', 'help', 'return-home-beach', 'mining-dock'];
  for (const action of [...originalActions, 'fleet', 'map', 'verification', 'invite']) assert.ok(actions.has(action), action);
  assert.deepEqual([...new Set(all.filter(item => item.kind === 'go').map(item => item.go))].sort(), ['bench', 'dock', 'mining', 'shore', 'sled']);
  assert.deepEqual(all.filter(item => item.kind === 'atmosphere').map(item => item.atmosphere), ['day', 'sunset', 'night']);
  assert.ok(!actions.has('profile'), 'the existing header remains the profile entry');
});

test('places keeps direct destination travel and adds the existing map entry', () => {
  const value = items(model('places'));
  assert.deepEqual(value.filter(item => item.kind === 'go').map(item => item.go), ['dock', 'bench', 'shore', 'mining']);
  for (const action of ['evening', 'map']) assert.ok(value.some(item => item.action === action));
  assert.ok(value.filter(item => item.kind === 'go').every(item => item.description.length > 0));
});

test('only a matching destination receives the current location marker', () => {
  for (const currentPlace of ['dock', 'bench', 'shore', 'mining']) {
    const value = items(model('places', { currentPlace }));
    assert.deepEqual(value.filter(item => item.current).map(item => item.go), [currentPlace]);
  }
  assert.deepEqual(items(model('play', { currentPlace: 'sled' })).filter(item => item.current).map(item => item.go), ['sled']);
  for (const currentPlace of ['unknown', null, 'bench']) {
    assert.ok(!items(model('play', { currentPlace })).some(item => item.current));
  }
});

test('playing together preserves the sled destination and original game and invitation actions', () => {
  const value = items(model('play'));
  assert.deepEqual(value.filter(item => item.kind === 'go').map(item => [item.id, item.go]), [['sled-visit', 'sled']]);
  for (const action of ['skipping', 'photo', 'museum', 'social', 'verification', 'invite']) assert.ok(value.some(item => item.action === action), action);
  assert.ok(!value.some(item => item.action === 'sled-visit'), 'sled travel keeps the existing data-go contract');
});

test('settings reflects actual scenery, sound and reading continuation state', () => {
  for (const atmosphere of ['day', 'sunset', 'night']) {
    const value = items(model('settings', { atmosphere }));
    assert.deepEqual(value.filter(item => item.kind === 'atmosphere' && item.pressed).map(item => item.atmosphere), [atmosphere]);
  }
  const soundOff = items(model('settings')).find(item => item.action === 'sound');
  const soundOn = items(model('settings', { soundEnabled: true })).find(item => item.action === 'sound');
  assert.equal(soundOff.pressed, false);
  assert.equal(soundOn.pressed, true);
  assert.match(soundOff.label, /켜기/);
  assert.match(soundOn.label, /끄기/);
  assert.doesNotMatch(items(model('play')).find(item => item.action === 'museum').label, /이어 읽기/);
  assert.match(items(model('play', { museumResume: true })).find(item => item.action === 'museum').label, /이어 읽기/);
  assert.deepEqual(items(model('settings', { atmosphere: '__proto__' })).filter(item => item.kind === 'atmosphere' && item.pressed).map(item => item.atmosphere), ['sunset']);
});

test('each category has unique item identities and caller changes cannot alter a future model', () => {
  for (const category of categories) {
    const value = model(category, { visiting: true, hasMiningGlow: true });
    const before = structuredClone(value);
    const all = items(value);
    assert.equal(new Set(all.map(item => item.id)).size, all.length, category);
    value.categories[0].label = 'changed';
    value.direct[0].label = 'changed';
    value.sections[0].items.length = 0;
    assert.deepEqual(model(category, { visiting: true, hasMiningGlow: true }), before);
  }
});

class Element extends EventTarget {
  tagName: string; type = ''; textContent = ''; className = ''; id = ''; dataset: Record<string, string> = {};
  attributes = new Map<string, string>(); children: Element[] = [];
  readonly ownerDocument: { createElement: (tag: string) => Element };
  constructor(tag: string, ownerDocument: { createElement: (tag: string) => Element }) { super(); this.tagName = tag.toUpperCase(); this.ownerDocument = ownerDocument; }
  append(...children: Element[]) { this.children.push(...children); }
  replaceChildren(...children: Element[]) { this.children = children; }
  setAttribute(name: string, value: string) { this.attributes.set(name, value); }
  getAttribute(name: string) { return this.attributes.get(name) ?? null; }
  all(): Element[] { return [this, ...this.children.flatMap(child => child.all())]; }
}
function documentFixture() {
  const document = { createElement: (tag: string): Element => new Element(tag, document) };
  return document;
}

test('rendered categories are native pressed buttons and dispatch only the selected category', () => {
  assert.equal(typeof menu?.renderExploreMenu, 'function', 'the grouped menu renderer must be available');
  const document = documentFixture(), body = document.createElement('div'), selected: string[] = [];
  const createAction = (action: string, label: string, className: string) => {
    const node = document.createElement('button'); node.type = 'button'; node.textContent = label; node.className = className; node.dataset.action = action; return node;
  };
  menu.renderExploreMenu({ body, category: 'places', onCategory: (id: string) => selected.push(id), createAction });
  const buttons = body.all().filter(node => node.dataset.exploreCategory);
  assert.equal(buttons.length, 3);
  for (const node of buttons) {
    assert.equal(node.tagName, 'BUTTON');
    assert.equal(node.type, 'button');
    assert.equal(node.id, 'sea-explore-category-' + node.dataset.exploreCategory);
    assert.equal(node.getAttribute('aria-pressed'), String(node.dataset.exploreCategory === 'places'));
    assert.notEqual(node.getAttribute('role'), 'tab');
  }
  buttons[1].dispatchEvent(new Event('click'));
  assert.deepEqual(selected, ['play']);
  assert.equal(body.children.length, 1, 'changing a category is owned by the caller');
});

test('the renderer preserves delegated action, go and scenery contracts without extra navigation', () => {
  assert.equal(typeof menu?.renderExploreMenu, 'function');
  const document = documentFixture(), body = document.createElement('div');
  const createAction = (action: string, label: string, className: string) => {
    const node = document.createElement('button'); node.type = 'button'; node.textContent = label; node.className = className; node.dataset.action = action; return node;
  };
  menu.renderExploreMenu({ body, category: 'play', onCategory() {}, createAction, inboxLabel: '도전 결과함 · 새 결과 2개', museumResume: true });
  assert.equal(body.all().find(node => node.dataset.go === 'sled')?.tagName, 'BUTTON');
  assert.equal(body.all().find(node => node.dataset.action === 'sled-inbox')?.textContent, '도전 결과함 · 새 결과 2개');
  assert.match(body.all().find(node => node.dataset.action === 'museum')?.textContent ?? '', /이어 읽기/);
  menu.renderExploreMenu({ body, category: 'settings', onCategory() {}, createAction, atmosphere: 'night', soundEnabled: true });
  assert.equal(body.children.length, 1, 'rerender replaces previous category contents');
  const scenery = body.all().filter(node => node.dataset.atmosphere);
  assert.deepEqual(scenery.map(node => node.dataset.atmosphere), ['day', 'sunset', 'night']);
  assert.deepEqual(scenery.map(node => node.getAttribute('aria-pressed')), ['false', 'false', 'true']);
  assert.equal(body.all().find(node => node.dataset.action === 'sound')?.getAttribute('aria-pressed'), 'true');
  menu.renderExploreMenu({ body, category: 'places', onCategory() {}, createAction, currentPlace: 'dock' });
  assert.deepEqual(body.all().filter(node => node.getAttribute('aria-current') === 'location').map(node => node.dataset.go), ['dock']);
});
