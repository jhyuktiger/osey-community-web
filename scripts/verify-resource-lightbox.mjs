import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, pressKey, navigateDocument } from './browser-engine.mjs';
import AxeBuilder from '@axe-core/playwright';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'screenshots/resource-lightbox');
const browser = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const errors = [];
const results = [];
page.on('pageerror', error => errors.push(error.message));
page.setDefaultTimeout(5000);
const dialog = page.getByRole('dialog', { name: /첫 페이지 미리보기/ });
const sources = [
  { title: 'ODYSSEY 사업 발표자료 V5', href: '/sources/odyssey-v5.pdf', pages: 55, width: 960, height: 540 },
  { title: '계정 등록·활성화 가이드', href: '/sources/account-guide.pdf', pages: 13, width: 680, height: 880 },
  { title: 'ODYSSEY 본사 시장 백문백답 · 2026년 10월 기준', href: '/sources/odyssey-headquarters-qa-2026-10.pdf', pages: 20, width: 679, height: 960 },
];
await fs.mkdir(output, { recursive: true });
async function check(name, run) {
  await run();
  results.push({ name, status: 'PASS' });
  console.log(`PASS ${name}`);
}
async function goto(target = page) {
  const response = await navigateDocument(target, `${base}/support`, { waitUntil: 'networkidle' });
  await assertDocumentResponse(response);
}
function opener(source) { return page.getByRole('button', { name: `${source.title} 첫 페이지 확대`, exact: true }); }
async function settleMotion() {
  await page.waitForFunction(() => document.getAnimations().every(animation => animation.playState !== 'running' && !animation.pending));
}
async function open(source) {
  await opener(source).focus();
  await pressKey(page, 'Enter');
  await dialog.waitFor({ state: 'visible' });
  await settleMotion();
}
async function close(source, method = 'Escape') {
  if (method === 'Escape') await pressKey(page, 'Escape');
  else await dialog.getByRole('button', { name: '미리보기 닫기', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  await page.waitForFunction(title => document.activeElement?.getAttribute('aria-label') === `${title} 첫 페이지 확대`, source.title);
  await page.waitForFunction(() => document.body.style.overflow === '');
  assert.equal(await page.evaluate(() => document.body.style.overflow), '');
}
async function geometry(source) {
  await dialog.locator('img').evaluate(image => image.decode());
  await settleMotion();
  const bounds = await dialog.evaluate(element => {
    const box = element.getBoundingClientRect();
    const image = element.querySelector('img');
    const imageBox = image.getBoundingClientRect();
    const stage = element.querySelector('.resource-lightbox-stage').getBoundingClientRect();
    const close = element.querySelector('button').getBoundingClientRect();
    return {
      box: { left: box.left, top: box.top, right: box.right, bottom: box.bottom },
      image: { left: imageBox.left, top: imageBox.top, right: imageBox.right, bottom: imageBox.bottom, width: imageBox.width, height: imageBox.height },
      stage: { left: stage.left, top: stage.top, right: stage.right, bottom: stage.bottom },
      close: { width: close.width, height: close.height },
      viewport: { width: innerWidth, height: innerHeight },
      horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
    };
  });
  assert.ok(bounds.box.left >= 0 && bounds.box.top >= 0 && bounds.box.right <= bounds.viewport.width + 1 && bounds.box.bottom <= bounds.viewport.height + 1, 'Dialog stays inside viewport');
  assert.ok(bounds.image.left >= bounds.stage.left - 1 && bounds.image.top >= bounds.stage.top - 1 && bounds.image.right <= bounds.stage.right + 1 && bounds.image.bottom <= bounds.stage.bottom + 1, 'Complete first page fits its stage');
  assert.ok(Math.abs(bounds.image.width / bounds.image.height - source.width / source.height) < 0.01, 'Original page proportions remain intact');
  assert.ok(bounds.image.width <= source.width + 1 && bounds.image.height <= source.height + 1, 'Preview never upscales the source');
  assert.ok(bounds.close.width >= 44 && bounds.close.height >= 44, 'Close target is at least 44px');
  assert.equal(bounds.horizontalOverflow, false);
}
async function audit(name) {
  await settleMotion();
  const result = await new AxeBuilder({ page }).include('#resource-lightbox').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  await page.bringToFront();
  await fs.writeFile(path.join(output, `${name}-accessibility.json`), JSON.stringify(result.violations, null, 2));
  assert.deepEqual(result.violations.map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.map(node => node.target) })), []);
}

try {
  await goto();
  await check('Each supplied resource has a separate first-page control and a direct original PDF link', async () => {
    assert.equal(await page.getByRole('button', { name: /첫 페이지 확대$/ }).count(), 2, 'Two first-page lightbox controls are available');
    for (const source of sources) {
      assert.equal(await opener(source).evaluate(button => button.closest('a') !== null), false, 'No nested interaction inside the PDF anchor');
      const original = page.locator(`.source-preview-action[href="${source.href}"]`);
      assert.equal(await original.count(), 1);
      assert.equal(await original.getAttribute('target'), '_blank');
    }
  });
  await check('Modal opens from the keyboard, isolates focus, describes the first page and restores its exact opener', async () => {
    for (const source of sources) {
      await open(source);
      assert.equal(await dialog.evaluate(element => element.matches(':modal')), true);
      assert.equal(await page.evaluate(() => document.body.style.overflow), 'hidden');
      assert.ok(await dialog.getByText(`첫 페이지 미리보기 · 전체 ${source.pages}쪽`, { exact: true }).isVisible());
      assert.equal(await dialog.getByRole('link', { name: /원문 PDF 열기/ }).getAttribute('href'), source.href);
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), '미리보기 닫기');
      for (const key of ['Tab', 'Tab', 'Shift+Tab', 'Shift+Tab']) {
        await pressKey(page, key);
        assert.ok(await dialog.evaluate(element => element.contains(document.activeElement)), `Focus stays in modal after ${key}`);
      }
      await page.locator('.site-header .brand').evaluate(element => element.focus());
      assert.ok(await dialog.evaluate(element => element.contains(document.activeElement)), 'Background is inert');
      await pressKey(page, 'Control+k');
      assert.equal(await page.locator('dialog:modal').count(), 1, 'Background search shortcut cannot open another modal');
      await close(source, source === sources[0] ? 'Escape' : 'button');
    }
    await open(sources[0]);
    const bounds = await dialog.boundingBox();
    await page.mouse.click(bounds.x - 5, bounds.y + bounds.height / 2);
    await dialog.waitFor({ state: 'hidden' });
    await page.waitForFunction(() => document.body.style.overflow === '');
    assert.equal(await opener(sources[0]).evaluate(element => element === document.activeElement), true);
    assert.equal(await page.evaluate(() => document.body.style.overflow), '');
  });
  await check('Both page orientations fit light and dark desktop/mobile viewports without clipping or upscaling', async () => {
    for (const theme of ['light', 'dark']) {
      await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
      for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }, { width: 320, height: 568 }, { width: 844, height: 390 }]) {
        await page.setViewportSize(viewport);
        for (const source of sources) {
          await open(source);
          await geometry(source);
          if (viewport.width === 1440 || viewport.width === 390) {
            const name = `${source.width > source.height ? 'landscape' : 'portrait'}-${theme}-${viewport.width}`;
            await audit(name);
            await page.screenshot({ path: path.join(output, `${name}.png`) });
          }
          await close(source);
        }
      }
    }
  });
  await check('Reduced motion disables dialog movement and closing still restores focus and body scroll', async () => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(sources[0]);
    const motion = await dialog.evaluate(element => ({ transition: getComputedStyle(element).transitionDuration, animation: getComputedStyle(element).animationDuration }));
    assert.ok(motion.transition.split(',').every(value => parseFloat(value) === 0));
    assert.ok(motion.animation.split(',').every(value => parseFloat(value) === 0));
    await close(sources[0]);
  });
  await check('A failed first-page image keeps an accessible fallback and the original PDF available', async () => {
    await page.route('**/previews/odyssey-v5-cover.webp', route => route.abort());
    await goto();
    await open(sources[0]);
    await dialog.getByRole('status').waitFor();
    assert.ok(await dialog.getByText('첫 페이지를 표시할 수 없습니다.', { exact: true }).isVisible());
    assert.equal(await dialog.getByRole('link', { name: /원문 PDF 열기/ }).getAttribute('href'), sources[0].href);
    await audit('image-failure');
    await close(sources[0]);
    assert.equal(await page.locator(`.source-preview-action[href="${sources[0].href}"]`).count(), 1);
    await page.unroute('**/previews/odyssey-v5-cover.webp');
  });
  await check('Navigating away with a preview open releases modal state and body scroll', async () => {
    await goto();
    await open(sources[1]);
    await page.locator('.site-header .brand').evaluate(element => element.click());
    await page.waitForURL(`${base}/`);
    await page.waitForFunction(() => document.body.style.overflow === '');
    assert.equal(await page.locator('#resource-lightbox').count(), 0);
    assert.equal(await page.evaluate(() => document.body.style.overflow), '');
    assert.equal(await page.locator('dialog:modal').count(), 0);
  });
  await check('Original documents remain usable without JavaScript', async () => {
    const noJsContext = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    try {
      const noJsPage = await noJsContext.newPage();
      await goto(noJsPage);
      for (const source of sources) {
        const original = noJsPage.locator(`.source-preview-action[href="${source.href}"]`);
        assert.ok(await original.isVisible());
        const response = await noJsContext.request.get(`${base}${source.href}`);
        assert.equal(response.status(), 200);
        assert.ok(response.headers()['content-type'].includes('application/pdf'));
      }
    } finally { await noJsContext.close(); }
  });
  await check('Resource preview interactions have no browser runtime errors', async () => assert.deepEqual(errors, []));
} catch (error) {
  results.push({ status: 'FAIL', error: error.stack });
  console.error(error);
  process.exitCode = 1;
} finally {
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(results, null, 2));
  await browser.close();
}
