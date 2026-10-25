import assert from 'node:assert/strict';
import { test } from 'node:test';
import guides from '../src/data/guides.json' with { type: 'json' };
import { getGuideReturnTarget, guideResultHref } from '../src/lib/guide-return.ts';

const publishedLinks = [
  ['address', 'wallet-check', '/guides/wallet-check?checklist=address#section-1'],
  ['network', 'wallet-check', '/guides/wallet-check?checklist=network#section-2'],
  ['referrer', 'signup-guide', '/guides/signup-guide?checklist=referrer#section-4'],
  ['subscription', 'signup-guide', '/guides/signup-guide?checklist=subscription#section-5'],
  ['withdrawal', 'rewards-and-withdrawals', '/guides/rewards-and-withdrawals?checklist=withdrawal#section-2'],
  ['withdrawal', 'staking-howto', '/guides/staking-howto?checklist=withdrawal#section-1'],
] as const;

test('every checklist action opens its published guide section with one bounded origin', async () => {
  const { participationChecklist } = await import('../src/data/participation-checklist.ts');
  const { checklistGuideHref } = await import('../src/lib/participation-checklist.ts');
  const actions = participationChecklist.flatMap(item => item.links.map(link => [item.id, link.guideId, checklistGuideHref(item.id, link.guideId)]));
  assert.deepEqual(actions, publishedLinks);
});

test('unknown items, stale guides and forged item-guide pairs fall back to the checklist', async () => {
  const { checklistGuideHref } = await import('../src/lib/participation-checklist.ts');
  for (const [item, guide] of [
    ['unknown', 'wallet-check'], ['address', 'removed-guide'], ['address', 'signup-guide'],
    ['network', 'staking-howto'], ['withdrawal', 'wallet-check'],
    ['', 'wallet-check'], ['address', '../nodes'], ['address', 'wallet-check?from=/guides'],
    ['%61ddress', 'wallet-check'], ['address', '%77allet-check'], ['Address', 'wallet-check'],
  ]) {
    assert.equal(checklistGuideHref(item, guide), '/start#participation-checklist', `${item}/${guide}`);
  }
});

test('a matched checklist guide returns to the originating item with or without the query marker', async () => {
  const { getChecklistReturnTarget } = await import('../src/lib/participation-checklist.ts');
  for (const [id, guideId] of publishedLinks) {
    for (const marker of ['', '?']) {
      assert.deepEqual(getChecklistReturnTarget(guideId, `${marker}checklist=${id}`), { id, href: `/start#checklist-${id}` });
    }
  }
});

test('a wallet checklist origin survives its published signup and OneAI related cycle', async () => {
  const { getChecklistReturnTarget } = await import('../src/lib/participation-checklist.ts');
  let current = guides.find(guide => guide.id === 'wallet-check');
  for (let hop = 0; hop < 60; hop++) {
    assert.ok(current);
    assert.deepEqual(getChecklistReturnTarget(current.id, '?checklist=network'), { id: 'network', href: '/start#checklist-network' }, current.id);
    current = guides.find(guide => guide.id === current?.related);
  }
});

test('checklist returns stay within each origin’s published reachable guides', async () => {
  const { getChecklistReturnTarget } = await import('../src/lib/participation-checklist.ts');
  const reachable = {
    address: ['wallet-check', 'signup-guide', 'oneai-overview'],
    network: ['wallet-check', 'signup-guide', 'oneai-overview'],
    referrer: ['signup-guide', 'oneai-overview'],
    subscription: ['signup-guide', 'oneai-overview'],
    withdrawal: ['rewards-and-withdrawals', 'update-check', 'reading-sources', 'staking-howto', 'staking-terms'],
  };
  for (const [id, allowed] of Object.entries(reachable)) {
    for (const guide of guides) {
      assert.deepEqual(getChecklistReturnTarget(guide.id, `?checklist=${id}`), allowed.includes(guide.id) ? { id, href: `/start#checklist-${id}` } : null, `${id}/${guide.id}`);
    }
  }
});

test('checklist return rejects unrelated guides and every nonliteral or ambiguous query', async () => {
  const { getChecklistReturnTarget } = await import('../src/lib/participation-checklist.ts');
  for (const guide of ['node-basics', 'staking-howto', 'removed-guide', '../wallet-check', '']) {
    assert.equal(getChecklistReturnTarget(guide, '?checklist=address'), null, guide);
  }
  for (const search of [
    '', '?', '?checklist=', '?checklist=unknown', '?checklist=Address',
    '?checklist=address&checklist=address', '?checklist=address&checklist=network',
    '?checklist=address&from=%2Fguides', '?from=%2Fguides&checklist=address',
    '?checklist=address&learning=overview', '?learning=overview&checklist=address',
    '?checklist=address&search=wallet', '?checklist=address&anything=else',
    '?checklist=address&', '?checklist=address#section-1', '?checklist=address/path',
    '?checklist=%61ddress', '?checklist=addres%73', '?checkl%69st=address',
    '?checklist=address+extra', '?checklist=address%26from%3D%2Fguides',
    '??checklist=address', '/guides/wallet-check?checklist=address',
    'https://example.com/?checklist=address', '?checklist=address\n',
  ]) {
    assert.equal(getChecklistReturnTarget('wallet-check', search), null, search);
  }
});

test('only the published next edge carries a checklist origin without a section hash', async () => {
  const model = await import('../src/lib/participation-checklist.ts');
  assert.equal(typeof model.checklistRelatedHref, 'function');
  for (const [id, currentId] of publishedLinks) {
    const next = guides.find(guide => guide.id === currentId)?.related;
    assert.ok(next);
    assert.equal(model.checklistRelatedHref(next, currentId, `?checklist=${id}`), `/guides/${next}?checklist=${id}`);
    assert.deepEqual(model.getChecklistReturnTarget(next, `?checklist=${id}`), { id, href: `/start#checklist-${id}` });
  }
  assert.equal(model.checklistRelatedHref('oneai-overview', 'signup-guide', 'checklist=network'), '/guides/oneai-overview?checklist=network');
  assert.equal(model.checklistGuideHref('network', 'signup-guide'), '/start#participation-checklist', 'related reachability must not authorize a new direct checklist action');
});

test('forged edges, stale IDs and competing context cannot extend a checklist chain', async () => {
  const model = await import('../src/lib/participation-checklist.ts');
  assert.equal(typeof model.checklistRelatedHref, 'function');
  for (const [next, current, search] of [
    ['node-basics', 'wallet-check', '?checklist=network'],
    ['wallet-check', 'signup-guide', '?checklist=network'],
    ['node-conditions', 'node-basics', '?checklist=network'],
    ['signup-guide', 'removed-guide', '?checklist=network'],
    ['removed-guide', 'wallet-check', '?checklist=network'],
    ['../signup-guide', 'wallet-check', '?checklist=network'],
    ['https://example.com', 'wallet-check', '?checklist=network'],
    ['signup-guide', '%77allet-check', '?checklist=network'],
    ['signup-guide', 'wallet-check', '?checklist=unknown'],
    ['signup-guide', 'wallet-check', '?checklist=withdrawal'],
    ['signup-guide', 'wallet-check', '?checklist=%6eetwork'],
    ['signup-guide', 'wallet-check', '?checklist=network&checklist=network'],
    ['signup-guide', 'wallet-check', '?checklist=network&checklist=address'],
    ['signup-guide', 'wallet-check', '?checklist=network&from=%2Fguides'],
    ['signup-guide', 'wallet-check', '?from=%2Fguides&checklist=network'],
    ['signup-guide', 'wallet-check', '?checklist=network&learning=overview'],
    ['signup-guide', 'wallet-check', '?learning=overview&checklist=network'],
    ['signup-guide', 'wallet-check', '?checklist=network&return=https://example.com'],
    ['signup-guide', 'wallet-check', '?checklist=network#section-2'],
    ['signup-guide', 'wallet-check', 'https://example.com?checklist=network'],
    ['signup-guide', 'wallet-check', ''],
  ]) {
    assert.equal(model.checklistRelatedHref(next, current, search), null, `${current} → ${next} ${search}`);
  }
});

test('checklist destinations point to real numbered sections in the published guide data', async () => {
  const { participationChecklist } = await import('../src/data/participation-checklist.ts');
  for (const item of participationChecklist) {
    for (const link of item.links) {
      const guide = guides.find(candidate => candidate.id === link.guideId);
      assert.ok(guide, `published guide ${link.guideId}`);
      assert.ok(Number.isSafeInteger(link.section) && link.section > 0);
      assert.ok(guide.sections[link.section - 1], `${link.guideId} section ${link.section}`);
    }
  }
});

test('checklist handling leaves the filtered library return contract independent', async () => {
  const { getChecklistReturnTarget } = await import('../src/lib/participation-checklist.ts');
  const library = '/guides?q=wallet&stage=start&topic=wallet&view=grid';
  assert.equal(guideResultHref('wallet-check', library), '/guides/wallet-check?from=%2Fguides%3Fq%3Dwallet%26stage%3Dstart%26topic%3Dwallet%26view%3Dgrid');
  assert.equal(getGuideReturnTarget(`${library}&checklist=address`), library);
  assert.equal(getChecklistReturnTarget('wallet-check', '?from=%2Fguides%3Fq%3Dwallet'), null);
});

test('the real locale compiler translates the checklist and preserves bounded links and returns in all five locales', async () => {
  const fs = await import('node:fs/promises');
  const path = await import('node:path');
  const { tmpdir } = await import('node:os');
  const { pathToFileURL } = await import('node:url');
  const { translateData, translateSource } = await import('../scripts/localize-source.mjs');
  const { participationChecklist } = await import('../src/data/participation-checklist.ts');
  const directory = await fs.mkdtemp(path.join(tmpdir(), 'checklist-locales-'));
  const files = ['src/data/participation-checklist.ts', 'src/lib/participation-checklist.ts'];
  const sources = await Promise.all(files.map(async file => ({ file, source: await fs.readFile(file, 'utf8') })));
  try {
    for (const locale of ['en', 'zh-CN', 'ja', 'es', 'id']) {
      const dictionary = JSON.parse(await fs.readFile(`src/i18n/messages/${locale}.json`, 'utf8'));
      const root = path.join(directory, locale);
      await fs.mkdir(path.join(root, 'data'), { recursive: true });
      await fs.mkdir(path.join(root, 'lib'));
      await fs.writeFile(path.join(root, 'data', 'guides.json'), JSON.stringify(translateData(guides, locale, dictionary)));
      for (const { file, source } of sources) {
        await fs.writeFile(path.join(root, file.slice(4)), translateSource(source, { locale, file, dictionary }));
      }
      const localized = await import(pathToFileURL(path.join(root, 'lib', 'participation-checklist.ts')).href);
      const data = await import(pathToFileURL(path.join(root, 'data', 'participation-checklist.ts')).href);
      assert.deepEqual(data.participationChecklist, translateData(participationChecklist, locale, dictionary));
      for (const [id, guideId, href] of publishedLinks) {
        assert.equal(localized.checklistGuideHref(id, guideId), `/${locale}${href}`);
        assert.deepEqual(localized.getChecklistReturnTarget(guideId, `?checklist=${id}`), { id, href: `/${locale}/start#checklist-${id}` });
      }
      assert.equal(localized.checklistGuideHref('address', 'signup-guide'), `/${locale}/start#participation-checklist`);
      assert.equal(localized.checklistRelatedHref('signup-guide', 'wallet-check', '?checklist=network'), `/${locale}/guides/signup-guide?checklist=network`);
      assert.equal(localized.checklistRelatedHref('oneai-overview', 'signup-guide', '?checklist=network'), `/${locale}/guides/oneai-overview?checklist=network`);
      assert.equal(localized.checklistRelatedHref('signup-guide', 'oneai-overview', '?checklist=network'), `/${locale}/guides/signup-guide?checklist=network`);
      assert.deepEqual(localized.getChecklistReturnTarget('oneai-overview', '?checklist=network'), { id: 'network', href: `/${locale}/start#checklist-network` });
      assert.equal(localized.checklistRelatedHref('node-basics', 'wallet-check', '?checklist=network'), null);
      assert.equal(localized.checklistRelatedHref('signup-guide', 'wallet-check', '?checklist=network&learning=overview'), null);
      assert.equal(localized.getChecklistReturnTarget('wallet-check', '?checklist=address&from=%2Fguides'), null);
      assert.equal(localized.getChecklistReturnTarget('wallet-check', '?checklist=%61ddress'), null);
    }
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});
