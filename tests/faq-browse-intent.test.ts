import assert from 'node:assert/strict';
import test from 'node:test';

test('explicit all-FAQ intent survives until its exact destination and is consumed once', async t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { dispatchEvent() {} } });
  t.after(() => { if (previous) Object.defineProperty(globalThis, 'window', previous); else Reflect.deleteProperty(globalThis, 'window'); });
  const api = await import('../src/i18n/faq-browse-intent.ts');
  for (const prefix of ['', '/en', '/zh-CN', '/ja', '/es', '/id', '/vi']) {
    const href = `${prefix}/support?faq_view=all#faq`;
    api.requestFaqBrowseAll(href);
    assert.equal(api.takeFaqBrowseAll(`${prefix}/support#faq`), false);
    assert.equal(api.takeFaqBrowseAll(`${prefix}/search?q=phone`), false);
    assert.equal(api.takeFaqBrowseAll(href), true);
    assert.equal(api.takeFaqBrowseAll(href), false, 'Back cannot replay an already-consumed reset');
  }
  for (const href of ['https://osey.app/support?faq_view=all#faq', '//example.com/support?faq_view=all#faq', '/fr/support?faq_view=all#faq', '/support?faq_view=all&faq_q=node#faq', '/support?faq_view=all#faq-9', '/support?faq_view=%61ll#faq', '/support?faq_view=all#faq?x']) {
    api.requestFaqBrowseAll(href);
    assert.equal(api.takeFaqBrowseAll(href), false, href);
  }
});
