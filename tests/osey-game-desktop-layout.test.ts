import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const html = readFileSync(new URL('../public/game/player.html', import.meta.url), 'utf8');

function fitTitleCard(width: number, height: number, cardHeight: number): Record<string, string | boolean> {
  const overlay = { id: 'start', style: {} as Record<string, string> };
  const classes = new Set<string>();
  const card = { style: {} as Record<string, string>, offsetHeight: cardHeight, parentElement: overlay, classList: { remove(name: string) { classes.delete(name); }, toggle(name: string, enabled: boolean) { if (enabled) classes.add(name); else classes.delete(name); } } };
  const start = html.indexOf('function fitCards('), end = html.indexOf('\naddEventListener', start);
  assert.ok(start >= 0 && end > start);
  const matchMedia = (query: string) => ({
    matches: query.split(',').some(clause => [...clause.matchAll(/\((min|max)-(width|aspect-ratio):\s*([\d./]+)(px)?\)/g)].every(([, bound, property, value]) => {
      const actual = property === 'width' ? width : width / height;
      const [numerator, denominator = '1'] = value.split('/');
      const expected = Number(numerator) / Number(denominator);
      return bound === 'min' ? actual >= expected : actual <= expected;
    })),
  });
  const context = vm.createContext({ innerHeight: height, document: { querySelectorAll: () => [card] }, matchMedia });
  vm.runInContext(html.slice(start, end) + '\nfitCards();', context);
  return { ...overlay.style, bounded: classes.has('scroll-intro') };
}

test('a tall desktop keeps its title card centered instead of receiving the phone layout', () => {
  assert.equal(fitTitleCard(1437, 2369, 600).alignItems, 'safe center');
  assert.equal(fitTitleCard(800, 1200, 600).alignItems, 'safe center');
});

test('a narrow portrait retains the approved bottom-aligned mobile title card', () => {
  assert.equal(fitTitleCard(390, 785, 401).alignItems, 'flex-end');
  assert.equal(fitTitleCard(760, 1000, 401).alignItems, 'flex-end');
});

test('an oversized card remains reachable from the start of the scroll region', () => {
  const style = fitTitleCard(800, 400, 600);
  assert.equal(style.alignItems, 'flex-start');
  assert.equal(style.overflowY, 'auto');
});

test('a title card that overflows the available PC height uses the existing scrollable introduction', () => {
  assert.equal(fitTitleCard(1366, 707, 740).bounded, true);
  assert.equal(fitTitleCard(1440, 839, 600).bounded, false);
});
