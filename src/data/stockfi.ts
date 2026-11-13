// Read on 2026-11-08: the public StockFi Notion, stockfi.pro homepage,
// and StockFi's issuer-supplied announcement dated 2026-11-06.
// The issuer's Medium article of the same date was checked via RSS on 2026-11-13.
// This is an added reading, not part of the already-published EP.08 video.
// Authored topic aliases are shared by the guide and the added reading. Keep
// them out of visible source excerpts, and do not relax other query tokens.
export const stockfiSearchAliases = ['StockFi', '스톡파이', '미국 주식', '미국주식'];
export const stockfiReadingUpdate = {
  id: 'stockfi-update',
  title: 'StockFi: 미국 주식과 온체인 시장',
  text: 'StockFi는 BNB Chain에서 미국 주식 한 종목과 밈 커뮤니티를 연결하는 계획을 공개했습니다. 주식 토큰을 보유하면 어떤 권리를 받는지, 거래하거나 되돌려 주기 전에 무엇을 확인해야 하는지 살펴봅니다.',
  guideId: 'stockfi-overview',
  publishedAt: '2026-11-06',
  aliases: stockfiSearchAliases,
};

export function withStockfiGuideAliases(text: string, guideId: string): string {
  return guideId === stockfiReadingUpdate.guideId ? [text, ...stockfiSearchAliases].join(' ') : text;
}
