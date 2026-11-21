import assert from 'node:assert/strict';
import { pressKey } from './browser-engine.mjs';

/** Use the visible appearance control and restore a mobile menu opened only for this action. */
export async function selectTheme(page, mode) {
 assert.ok(['system','light','dark'].includes(mode), 'Use an explicit supported appearance mode');
 const header=page.locator('button[data-theme-toggle="header"]');
 const mobile=!(await header.isVisible());
 const openedMenu=mobile&&!(await page.locator('#mobile-navigation').isVisible());
 if(openedMenu)await page.locator('#menu-toggle').click();
 const utilities=page.locator('#mobile-navigation [data-mobile-utilities]');
 const openedUtilities=mobile&&!(await utilities.evaluate(element=>element.open));
 if(openedUtilities)await utilities.locator(':scope > summary').click();
 const control=mobile?page.locator('fieldset[data-theme-toggle="menu"]'):header;
 if(mobile){const input=control.locator(`input[data-theme-value="${mode}"]`); await input.focus(); await input.locator('..').click(); assert.equal(await input.isChecked(),true);}
 else {await header.click();await page.locator(`[role="menuitemradio"][data-theme-value="${mode}"]`).click();}
 await page.waitForFunction(mode=>document.documentElement.dataset.theme===(mode==='system'?matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light':mode),mode);
 assert.equal(await control.getAttribute('data-theme-mode'),mode,'Appearance control reflects the requested mode');
 if(openedUtilities){await utilities.locator(':scope > summary').focus();await pressKey(page,'Escape');assert.equal(await utilities.evaluate(element=>element.open),false);}
 if(openedMenu){await pressKey(page,'Escape');await page.waitForFunction(()=>!document.querySelector('#mobile-navigation'));assert.equal(await page.locator('#menu-toggle').evaluate(e=>e===document.activeElement),true);}
 return control;
}
