// Curated against the original PDF, never inferred from dates or source prose.
// These slides have no printed folios: citations use one-based PDF positions.
// Verification and original-byte provenance: assets/content/guide-source-page-provenance.json.
export const GUIDE_SOURCE_PAGE_COUNT = 55;

export type GuideSourcePageRange = {
  readonly from: number;
  readonly to: number;
  readonly viewerFrom: number;
};

export type GuideSourceCitation = {
  readonly ranges: readonly GuideSourcePageRange[];
};

export const guideSourcePages: Readonly<Record<string, GuideSourceCitation | null>> = {
  'botchain-carypact': { ranges: [{ from: 16, to: 16, viewerFrom: 16 }, { from: 33, to: 34, viewerFrom: 33 }] },
  'project-overview': { ranges: [{ from: 16, to: 19, viewerFrom: 16 }, { from: 33, to: 35, viewerFrom: 33 }, { from: 41, to: 41, viewerFrom: 41 }, { from: 54, to: 54, viewerFrom: 54 }] },
  'oneai-overview': { ranges: [{ from: 17, to: 21, viewerFrom: 17 }, { from: 39, to: 39, viewerFrom: 39 }] },
  'wallet-check': { ranges: [{ from: 21, to: 21, viewerFrom: 21 }, { from: 39, to: 39, viewerFrom: 39 }] },
  'signup-guide': { ranges: [{ from: 21, to: 21, viewerFrom: 21 }, { from: 39, to: 39, viewerFrom: 39 }] },
  'node-basics': { ranges: [{ from: 39, to: 39, viewerFrom: 39 }] },
  'node-purchase': { ranges: [{ from: 39, to: 39, viewerFrom: 39 }] },
  'staking-terms': { ranges: [{ from: 38, to: 38, viewerFrom: 38 }] },
  'staking-howto': { ranges: [{ from: 38, to: 38, viewerFrom: 38 }] },
  'rewards-and-withdrawals': { ranges: [{ from: 36, to: 38, viewerFrom: 36 }] },
  // A general V5 reference accompanies the policy notice; it cites no V5 page.
  'update-check': null,
  'market-connection': { ranges: [{ from: 16, to: 16, viewerFrom: 16 }, { from: 39, to: 39, viewerFrom: 39 }, { from: 48, to: 54, viewerFrom: 48 }] },
  // StockFi is documented by its own public materials, not by the V5 slides.
  'stockfi-overview': null,
  'global-meeting-2026-11-10': null,
  'issuance-supply': { ranges: [{ from: 36, to: 36, viewerFrom: 36 }] },
  'computing-power': { ranges: [{ from: 36, to: 36, viewerFrom: 36 }, { from: 39, to: 39, viewerFrom: 39 }] },
  'return-pool': { ranges: [{ from: 36, to: 36, viewerFrom: 36 }] },
  'vip-rewards': { ranges: [{ from: 37, to: 37, viewerFrom: 37 }] },
  'reward-weights': { ranges: [{ from: 23, to: 23, viewerFrom: 23 }, { from: 37, to: 39, viewerFrom: 37 }] },
  'node-conditions': { ranges: [{ from: 21, to: 21, viewerFrom: 21 }, { from: 39, to: 39, viewerFrom: 39 }, { from: 48, to: 51, viewerFrom: 48 }] },
  // "V5 (55 pages)" describes the document length, not a citation to page 55.
  'reading-sources': null,
};
