import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { LOCALES } from '../src/i18n/locales.ts';
import { GUIDE_SOURCE_PAGE_COUNT, guideSourcePages } from '../src/data/guide-source-pages.ts';
import { guideSourcePdfLinkProps } from '../src/i18n/guide-source-labels.ts';

test('known VIP, staking and node citations open their verified PDF positions', () => {
  for (const [id, page] of [
    ['vip-rewards', 37], ['staking-terms', 38], ['staking-howto', 38],
    ['node-basics', 39], ['node-purchase', 39], ['issuance-supply', 36],
  ] as const) {
    assert.equal(guideSourcePdfLinkProps(id, 'ko').page, page, id);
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

test('document length and policy dates never become page destinations', () => {
  for (const id of ['reading-sources', 'update-check', 'not-a-published-guide', 'toString', '__proto__']) {
    const props = guideSourcePdfLinkProps(id, 'ko');
    assert.equal(props.resourceId, 'odyssey-v5');
    assert.equal(props.page, undefined, id);
    assert.equal(props.label, 'V5 발표자료 전체 원문 보기', id);
  }
});

test('multiple page ranges remain visible while the first verified range is the destination', () => {
  assert.deepEqual(guideSourcePdfLinkProps('project-overview', 'ko'), {
    resourceId: 'odyssey-v5', page: 16, label: 'V5 발표자료 16–19, 33–35, 41, 54쪽 보기',
  });
  assert.deepEqual(guideSourcePdfLinkProps('node-conditions', 'en'), {
    resourceId: 'odyssey-v5', page: 21, label: 'View V5 presentation pp. 21, 39, 48–51',
  });
  assert.equal(guideSourcePdfLinkProps('rewards-and-withdrawals', 'en').label, 'View V5 presentation pp. 36–38');
  assert.equal(guideSourcePdfLinkProps('botchain-carypact', 'ko').label, 'V5 발표자료 16, 33–34쪽 보기');
});

test('each locale provides a usable page caption and a complete-document fallback', () => {
  const expected = {
    ko: ['V5 발표자료 39쪽 보기', 'V5 발표자료 전체 원문 보기'],
    en: ['View V5 presentation p. 39', 'View complete V5 presentation'],
    'zh-CN': ['查看V5演示资料第39页', '查看完整V5演示资料'],
    ja: ['V5発表資料 39ページを見る', 'V5発表資料の全文を見る'],
    es: ['Ver presentación V5, p. 39', 'Ver presentación V5 completa'],
    id: ['Lihat presentasi V5, hlm. 39', 'Lihat presentasi V5 lengkap'],
    vi: ['Xem bản trình bày V5, trang 39', 'Xem toàn bộ bản trình bày V5'],
  };
  for (const locale of LOCALES) {
    assert.equal(guideSourcePdfLinkProps('node-basics', locale).label, expected[locale][0]);
    assert.equal(guideSourcePdfLinkProps('reading-sources', locale).label, expected[locale][1]);
    assert.equal(guideSourcePdfLinkProps('node-basics', locale).page, 39);
  }
});

test('curated destinations are tied to the inspected original PDF bytes', async () => {
  const provenance = JSON.parse(await fs.readFile(new URL('../assets/content/guide-source-page-provenance.json', import.meta.url), 'utf8'));
  const bytes = await fs.readFile(new URL('../public/sources/odyssey-v5.pdf', import.meta.url));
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
