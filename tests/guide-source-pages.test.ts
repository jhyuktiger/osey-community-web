import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { GUIDE_SOURCE_PAGE_COUNT, guideSourcePages } from '../src/data/guide-source-pages.ts';

test('known VIP, staking and node citations retain their verified PDF positions', () => {
  for (const [id, page] of [
    ['vip-rewards', 37], ['staking-terms', 38], ['staking-howto', 38],
    ['node-basics', 39], ['node-purchase', 39], ['issuance-supply', 36],
  ] as const) {
    assert.equal(guideSourcePages[id]?.ranges[0].viewerFrom, page, id);
  }
});

test('the metadata covers exactly the published guide IDs with finite bounded ranges', async () => {
  const guides = JSON.parse(await fs.readFile(new URL('../src/data/guides.json', import.meta.url), 'utf8')) as { id: string }[];
  assert.deepEqual(Object.keys(guideSourcePages).sort(), guides.map(guide => guide.id).sort());
  assert.equal(GUIDE_SOURCE_PAGE_COUNT, 55);
  for (const [id, citation] of Object.entries(guideSourcePages)) {
    if (!citation) continue;
    assert.ok(citation.ranges.length > 0, id);
    let previousEnd = 0;
    for (const range of citation.ranges) {
      for (const value of [range.from, range.to, range.viewerFrom]) {
        assert.ok(Number.isSafeInteger(value) && value >= 1 && value <= 55, `${id}: ${value}`);
      }
      assert.ok(range.from <= range.to && range.from > previousEnd, id);
      assert.ok(range.viewerFrom + range.to - range.from <= 55, id);
      previousEnd = range.to;
    }
  }
});

test('document length and policy dates are distinct from page citations', () => {
  for (const id of ['reading-sources', 'update-check']) {
    assert.equal(guideSourcePages[id], null, id);
  }
});

test('curated citations are tied to the inspected original PDF bytes', async () => {
  const provenance = JSON.parse(await fs.readFile(new URL('../assets/content/guide-source-page-provenance.json', import.meta.url), 'utf8'));
  const bytes = await fs.readFile(new URL('../ODS_V5_55p.pdf', import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), provenance.sha256);
  assert.equal(provenance.pageCount, 55);
  assert.equal(provenance.pageNumbering, 'one-based-pdf-position; no printed folios');
  const verifiedPages = new Map(provenance.pages.map((page: { citationPage: number; viewerPage: number }) => [page.citationPage, page.viewerPage]));
  for (const [id, citation] of Object.entries(guideSourcePages)) {
    for (const range of citation?.ranges ?? []) {
      for (let page = range.from; page <= range.to; page++) {
        assert.equal(verifiedPages.get(page), range.viewerFrom + page - range.from, `${id}: cited page ${page} does not match its inspected PDF position`);
      }
    }
  }
});
