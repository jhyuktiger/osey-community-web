// Read on 2026-11-08: the public StockFi Notion, stockfi.pro homepage,
// and StockFi's issuer-supplied announcement dated 2026-11-06.
// This is an added reading, not part of the already-published EP.08 video.
// Authored topic aliases are shared by the guide and the added reading. Keep
// them out of visible source excerpts, and do not relax other query tokens.
export const stockfiSearchAliases = ['StockFi', '스톡파이', '미국 주식', '미국주식'];
export const stockfiReadingUpdate = {
  id: 'stockfi-update',
  title: 'StockFi: 미국 주식과 온체인 시장',
  text: 'StockFi는 BNB Chain에서 미국 주식 토큰과 밈 커뮤니티를 연결하는 플랫폼으로 소개됩니다. 어떤 구조인지, 지금 공개된 내용과 앞으로의 계획을 나눠 살펴보세요.',
  guideId: 'stockfi-overview',
  publishedAt: '2026-11-06',
  aliases: stockfiSearchAliases,
};

export function withStockfiGuideAliases(text: string, guideId: string): string {
  return guideId === stockfiReadingUpdate.guideId ? [text, ...stockfiSearchAliases].join(' ') : text;
}
