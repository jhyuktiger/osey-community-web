import assert from 'node:assert/strict';
import { test } from 'node:test';
import { composeInquiryBody, inquiryContextFromSearch, inquiryContextHref, resolveInquiryContext } from '../src/lib/inquiry-context.ts';
import faqs from '../src/data/faqs.json' with { type: 'json' };
import guides from '../src/data/guides.json' with { type: 'json' };

test('FAQ context resolves its published title, actual inquiry category and canonical FAQ anchor', () => {
  assert.deepEqual(resolveInquiryContext('faq-20'), { id: 'faq-20', title: faqs[19].q, topic: '계정·도움', sourceHref: '/support#faq-20' });
  assert.equal(resolveInquiryContext('faq-6')?.topic, '가입·구독');
});

test('node and update guide contexts use trusted content and supported inquiry topics', () => {
  for (const [id, topic] of [['node-basics', '노드'], ['computing-power', '노드'], ['update-check', '계정·도움'], ['staking-terms', '스테이킹']] as const) {
    assert.deepEqual(resolveInquiryContext(`guide-${id}`), { id: `guide-${id}`, title: guides.find(guide => guide.id === id)!.title, topic, sourceHref: `/guides/${id}` });
  }
});

test('context rejects unknown, noncanonical, encoded, external and oversized identifiers', () => {
  for (const value of [null, undefined, 20, {}, '', 'faq-0', 'faq-020', 'faq-21', 'guide-unknown', 'faq-20?email=private', 'faq-20#x', ' faq-20', 'faq-20\n', '%66aq-20', 'faq%2D20', 'guide-%6eode-basics', 'https://evil.example/faq-20', '//evil.example', 'guide-' + 'a'.repeat(10000)]) {
    assert.equal(resolveInquiryContext(value), null, String(value));
  }
});

test('handoff links contain only one valid identifier and the inquiry anchor', () => {
  assert.equal(inquiryContextHref('faq-20'), '/support?inquiry=faq-20#inquiry');
  assert.equal(inquiryContextHref('guide-node-basics'), '/support?inquiry=guide-node-basics#inquiry');
  assert.equal(inquiryContextHref('https://evil.example/?email=private'), '/support#inquiry');
});

test('prepared message includes selected trusted source without changing the authored body', () => {
  const body = '제가 작성한 질문\n다음 줄';
  const source = resolveInquiryContext('guide-node-basics');
  assert.equal(composeInquiryBody(body, '확인 중인 단계', source), `${body}\n\n상세 상황:\n확인 중인 단계\n\n참고 자료: ${source!.title}\nhttps://osey.app/guides/node-basics`);
  assert.equal(body, '제가 작성한 질문\n다음 줄');
});

test('removing reference omits its title and source while preserving user text and optional situation', () => {
  assert.equal(composeInquiryBody('질문', '', null), '질문');
  assert.equal(composeInquiryBody('질문', '  ', null), '질문');
  assert.equal(composeInquiryBody('질문', '상황', null), '질문\n\n상세 상황:\n상황');
});

 test('query input accepts only a single literal identifier and never carries unrelated query text', () => {
  assert.equal(inquiryContextFromSearch('?inquiry=faq-20&email=private@example.com')?.sourceHref, '/support#faq-20');
  for (const search of ['?inquiry=%66aq-20', '?inquiry=faq%2D20', '?inquiry=faq-20&inquiry=faq-1', '?inquir%79=faq-20', '?inquiry=faq-20&inquir%79=faq-1', '?inquiry=https%3A%2F%2Fevil.example', '?inquiry=faq-20%26email%3Dprivate']) {
    assert.equal(inquiryContextFromSearch(search), null, search);
  }
});

test('email references use the fixed public origin and omit all incoming search parameters', () => {
  const context = inquiryContextFromSearch('?inquiry=guide-update-check&email=private@example.com&from=https://evil.example');
  const message = composeInquiryBody('질문', '', context);
  assert.ok(message.includes('https://osey.app/guides/update-check'));
  assert.ok(!message.includes('private') && !message.includes('evil.example') && !message.includes('?'));
});

test('the real locale compiler resolves translated context and prefixes only trusted internal paths in every locale', async () => {
  const fs = await import('node:fs/promises');
  const path = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const { tmpdir } = await import('node:os');
  const { translateSource, translateData } = await import('../scripts/localize-source.mjs');
  const directory = await fs.mkdtemp(path.join(tmpdir(), 'inquiry-locales-'));
  const source = await fs.readFile('src/lib/inquiry-context.ts', 'utf8');
  try {
    for (const locale of ['en', 'zh-CN', 'ja', 'es', 'id']) {
      const dictionary = JSON.parse(await fs.readFile(`src/i18n/messages/${locale}.json`, 'utf8'));
      const root = path.join(directory, locale);
      await fs.mkdir(path.join(root, 'data'), { recursive: true });
      await fs.mkdir(path.join(root, 'lib'));
      await fs.writeFile(path.join(root, 'data', 'guides.json'), JSON.stringify(translateData(guides, locale, dictionary)));
      await fs.writeFile(path.join(root, 'data', 'faqs.json'), JSON.stringify(translateData(faqs, locale, dictionary)));
      const file = path.join(root, 'lib', 'inquiry-context.ts');
      await fs.writeFile(file, translateSource(source, { locale, file: 'src/lib/inquiry-context.ts', dictionary }));
      const compiled = await import(pathToFileURL(file).href);
      const faq = compiled.resolveInquiryContext('faq-20');
      const node = compiled.resolveInquiryContext('guide-node-basics');
      assert.equal(faq.title, dictionary[faqs[19].q]);
      assert.equal(faq.topic, dictionary['계정·도움']);
      assert.equal(faq.sourceHref, `/${locale}/support#faq-20`);
      assert.equal(node.title, dictionary[guides.find(guide => guide.id === 'node-basics')!.title]);
      assert.equal(node.topic, dictionary['노드']);
      assert.equal(node.sourceHref, `/${locale}/guides/node-basics`);
      assert.equal(compiled.inquiryContextHref('guide-node-basics'), `/${locale}/support?inquiry=guide-node-basics#inquiry`);
      assert.ok(compiled.composeInquiryBody('Question', '', node).includes(`https://osey.app/${locale}/guides/node-basics`));
    }
  } finally { await fs.rm(directory, { recursive: true, force: true }); }
});
