import test from 'node:test';
import assert from 'node:assert/strict';

type Label = { textContent: string };
type Link = {
  textContent: string;
  querySelector?: (selector: string) => Label | null;
  setAttribute(name: string, value: string): void;
};
type Runtime = {
  setGameLinkLabel(link: Link, text: string): void;
  gameCopy: Record<string, { home: string; academy: string; back: string }>;
};
async function runtime() { return await import(new URL('../public/game/runtime.js', import.meta.url).href) as Runtime; }

function richLink() {
  const icon = Object.freeze({ tagName: 'svg', ariaHidden: true });
  const label = { textContent: 'Initial label' };
  const children = [icon, label];
  const attributes = new Map<string, string>();
  const onClick = () => 'existing navigation listener';
  const link = {
    href: '/en/academy', onClick, children,
    querySelector(selector: string) { assert.equal(selector, '[data-game-label]'); return label; },
    setAttribute(name: string, value: string) { attributes.set(name, value); },
    get textContent() { return label.textContent; },
    set textContent(_value: string) { throw new Error('Replacing anchor content would remove its icon'); },
    set innerHTML(_value: string) { throw new Error('Navigation labels must be plain text'); },
  };
  return { link, label, icon, children, attributes, onClick };
}

test('seven-language toolbar updates preserve icon nodes and the existing anchor navigation', async () => {
  const game = await runtime();
  assert.equal(typeof game.setGameLinkLabel, 'function');
  const view = richLink();
  for (const language of ['ko', 'en', 'zh', 'ja', 'es', 'id', 'vi']) {
    for (const key of ['home', 'academy', 'back'] as const) {
      const text = game.gameCopy[language][key];
      game.setGameLinkLabel(view.link, text);
      assert.equal(view.label.textContent, text);
      assert.equal(view.attributes.get('aria-label'), text);
      assert.equal(view.link.children, view.children);
      assert.equal(view.link.children[0], view.icon);
      assert.equal(view.link.children[1], view.label);
      assert.equal(view.link.href, '/en/academy');
      assert.equal(view.link.onClick, view.onClick);
    }
  }
});

test('toolbar captions remain literal text rather than interpreted markup', async () => {
  const game = await runtime();
  assert.equal(typeof game.setGameLinkLabel, 'function');
  const view = richLink(), text = '<img src=x onerror=alert(1)> & OSEY';
  game.setGameLinkLabel(view.link, text);
  assert.equal(view.label.textContent, text);
  assert.equal(view.attributes.get('aria-label'), text);
  assert.equal(view.link.children.length, 2);
});

test('plain anchors without a reserved caption retain the legacy text fallback', async () => {
  const game = await runtime();
  assert.equal(typeof game.setGameLinkLabel, 'function');
  for (const querySelector of [undefined, () => null]) {
    const attributes = new Map<string, string>();
    const link: Link = { textContent: 'Old label', querySelector, setAttribute: (name, value) => { attributes.set(name, value); } };
    game.setGameLinkLabel(link, 'サイトのホーム');
    assert.equal(link.textContent, 'サイトのホーム');
    assert.equal(attributes.get('aria-label'), 'サイトのホーム');
  }
});
