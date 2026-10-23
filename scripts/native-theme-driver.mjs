import assert from 'node:assert/strict';
import { pressKey } from './browser-engine.mjs';

/** Select the actual native control and restore a menu opened only for this action. */
export async function selectTheme(page, mode) {
  assert.ok(['system', 'light', 'dark'].includes(mode), 'Use an explicit supported appearance mode');
  const header = page.locator('select[data-theme-toggle="header"]');
  const mobile = !(await header.isVisible());
  const openedMenu = mobile && !(await page.locator('#mobile-navigation').isVisible());
  if (openedMenu) await page.locator('#menu-toggle').click();
  const control = mobile ? page.locator('select[data-theme-toggle="menu"]') : header;
  await control.focus();
  await control.selectOption(mode);
  await page.waitForFunction(mode => document.documentElement.dataset.theme === (mode === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light' : mode), mode);
  assert.equal(await control.inputValue(), mode, 'Native appearance selection reflects the requested mode');
  assert.equal(await control.evaluate(element => document.activeElement === element), true, 'Selecting an appearance retains control focus');
  if (openedMenu) {
    await pressKey(page, 'Escape');
    await page.waitForFunction(() => !document.querySelector('#mobile-navigation'));
    assert.equal(await page.locator('#menu-toggle').evaluate(element => document.activeElement === element), true, 'Menu cleanup returns focus to its opener');
  }
  return control;
}
