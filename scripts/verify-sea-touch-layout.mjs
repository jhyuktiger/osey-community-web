import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { COMPACT_HUD_QUERY } from '../public/sea/mobile-hud.js';
import { launchBrowser } from './browser-engine.mjs';

// Exercise the shipped HTML and stylesheet cascade without a world/API session.
// Live joystick gestures are checked separately against the local Sea runtime.
const html = await fs.readFile(new URL('../public/sea.html', import.meta.url), 'utf8');
const styles = await Promise.all([...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)]
  .map(([, href]) => fs.readFile(new URL(`../public${href}`, import.meta.url), 'utf8')));
const fixture = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '')
  .replace(/<link\b[^>]*>/g, '').replace(/<img\b[^>]*>/g, '');
const browser = await launchBrowser();
let checks = 0;
try {
  for (const [width, height, hasTouch] of [
    [390, 844, true], [768, 1024, true], [1024, 768, true], [1180, 820, true],
    [1366, 1024, true], [1180, 460, true], [1366, 460, true], [844, 390, true],
    [1024, 768, false], [1180, 820, false], [1440, 900, false],
  ]) {
    const context = await browser.newContext({viewport: {width, height}, hasTouch, reducedMotion: 'reduce'});
    const page = await context.newPage();
    await page.setContent(fixture);
    for (const content of styles) await page.addStyleTag({content});
    const result = await page.evaluate(query => {
      document.querySelector('#sea-entrance').hidden = true;
      document.querySelector('#sea-loading').hidden = true;
      document.querySelector('#sea-chrome').inert = false;
      const geometry = selector => {
        const node = document.querySelector(selector), style = getComputedStyle(node), box = node.getBoundingClientRect();
        return {visible: style.display !== 'none' && box.width > 0 && box.height > 0, x: box.x, y: box.y, right: box.right, bottom: box.bottom, width: box.width, height: box.height};
      };
      const popover = document.querySelector('#sea-camera-popover');
      popover.hidden = false;
      const result = {compact: matchMedia(query).matches, coarse: matchMedia('(pointer: coarse)').matches,
        menu: geometry('#sea-mobile-menu'), joystick: geometry('#sea-joystick'), directions: geometry('.sea-direction-pad'),
        run: geometry('#sea-run-button'), jump: geometry('#sea-jump-button'), map: geometry('#sea-map-button'),
        popover: geometry('#sea-camera-popover'), popoverScrollable: getComputedStyle(popover).overflowY === 'auto'};
      document.querySelector('#sea-entrance').hidden = false;
      document.querySelector('#sea-enter-button').disabled = false;
      result.enter = geometry('#sea-enter-button');
      return result;
    }, COMPACT_HUD_QUERY);
    const label = `${width}x${height} ${hasTouch ? 'touch' : 'fine'}`;
    assert.equal(result.coarse, hasTouch, `${label}: pointer emulation`);
    assert.equal(result.compact, hasTouch, `${label}: JS selects the appropriate HUD`);
    assert.equal(result.joystick.visible, hasTouch, `${label}: joystick follows the HUD selection`);
    assert.equal(result.directions.visible, false, `${label}: no legacy direction pad`);
    assert.equal(result.menu.visible, true, `${label}: destinations/settings remain reachable`);
    for (const key of hasTouch ? ['menu', 'joystick', 'run', 'jump', 'map', 'enter'] : ['menu', 'map', 'enter']) {
      const box = result[key];
      assert.ok(box.visible && box.width >= 44 && box.height >= 44, `${label}: ${key} has a 44px target: ${JSON.stringify(box)}`);
      assert.ok(box.x >= -.5 && box.y >= -.5 && box.right <= width + .5 && box.bottom <= height + .5, `${label}: ${key} remains in the viewport: ${JSON.stringify(box)}`);
    }
    assert.ok(result.popover.x >= -.5 && result.popover.y >= -.5 && result.popover.right <= width + .5 && result.popover.bottom <= height + .5,
      `${label}: camera popover remains in the viewport: ${JSON.stringify(result.popover)}`);
    if (hasTouch) assert.equal(result.popoverScrollable, true, `${label}: popover scrolls on touch`);
    checks++;
    process.stdout.write(`PASS ${label}\n`);
    await context.close();
  }
} finally {
  await browser.close();
}
process.stdout.write(`PASS ${checks} shipped Sea layout cases\n`);
