import { dubaiSummitSourceUrls } from '../i18n/dubai-summit.ts';

const resourceHosts = new Set(['www.botchain.ai', 'botchain.ai', 'dev-docs.botchain.ai', 'apps.apple.com', 'carypact.notion.site', 't.me', 'www.odyssey.site', 'www.youtube.com']);
// Only the five exact event links supplied by the user; no broader Notion access.
const dubaiSummitResourceUrls = new Set(Object.values(dubaiSummitSourceUrls));
// Reviewed public issuer material. Keep transactional DApp
// fragments, referral parameters and other articles outside this exact list.
const stockfiResourceUrls = new Set([
  'https://stockfi.notion.site/',
  'https://stockfi.pro/',
  'https://rss.globenewswire.com/news-release/2026/11/06/3397674/0/en/stockfi-announces-phased-launch-of-u-s-stock-tokenization-platform-on-bsc-bridging-traditional-equities-with-the-meme-ecosystem.html',
  'https://stockfivip.medium.com/stockfi-and-the-next-phase-of-stock-tokenization-e004b3201d9f',
  'https://stockfivip.medium.com/feed',
]);
// Bitcoin references allow reviewed documents only, not arbitrary pages on
// these publishers' domains or GitHub account/repository actions.
const bitcoinResourceUrls = new Set([
  'https://bitcoin.org/bitcoin.pdf',
  'https://bitcoin.org/en/how-it-works',
  'https://bitcoin.org/en/faq',
  'https://developer.bitcoin.org/devguide/block_chain.html',
  'https://developer.bitcoin.org/devguide/transactions.html',
  'https://github.com/bitcoin/bips/blob/master/bip-0141.mediawiki',
  'https://bitcoin.org/en/secure-your-wallet',
  'https://bitcoin.org/en/you-need-to-know',
  'https://bitcoin.org/en/scams',
  'https://github.com/lightning/bolts/blob/master/00-introduction.md',
  'https://github.com/lightning/bolts/blob/master/07-routing-gossip.md',
  'https://github.com/lightning/bolts/blob/master/04-onion-routing.md',
  'https://atomicbtc.notion.site/ATOMIC-ITCOIN-8808cd293d9e4fd294a03fdd590c2131',
  'https://www.bankofengland.co.uk/quarterly-bulletin/2014/q1/money-creation-in-the-modern-economy',
  'https://bitcoin.org/en/development',
  'https://bitcoin.org/en/protect-your-privacy',
  'https://www.investor.gov/introduction-investing/investing-basics/glossary/dollar-cost-averaging',
  'https://www.sec.gov/newsroom/speeches-statements/gensler-statement-spot-bitcoin-011023',
  'https://ccaf.io/cbnsi/cbeci/methodology',
  'https://ccaf.io/cbnsi/cbeci/ghg/methodology',
  'https://github.com/bitcoin/bips/blob/master/bip-0341.mediawiki',
  'https://rgb.tech/',
  'https://www.whitehouse.gov/presidential-actions/2025/03/establishment-of-the-strategic-bitcoin-reserve-and-united-states-digital-asset-stockpile/',
  'https://www.fidelitydigitalassets.com/research-and-insights/bitcoin-first-revisited',
  'https://github.com/bitcoin/bips/blob/master/bip-0032.mediawiki',
  'https://github.com/bitcoin/bips/blob/master/bip-0039.mediawiki',
  'https://github.com/lightning/bolts/blob/master/11-payment-encoding.md',
  'https://bitcoin.org/en/bitcoin-for-businesses',
  'https://dspace.mit.edu/entities/publication/8ac6037b-efd6-4ecd-a57f-2b75c965c889',
  'https://github.com/MyFirstBitcoin/mfb-curriculum',
  // Reviewed section anchors only; retain exact document/fragment matching.
  'https://bitcoin.org/en/secure-your-wallet#online',
  'https://bitcoin.org/en/secure-your-wallet#backup',
  'https://bitcoin.org/en/secure-your-wallet#backupmany',
  'https://bitcoin.org/en/secure-your-wallet#offlinetestament',
  'https://github.com/bitcoin/bips/blob/master/bip-0039.mediawiki#from-mnemonic-to-seed',
  'https://github.com/bitcoin/bips/blob/master/bip-0032.mediawiki#the-key-tree',
]);

export function safeExternalUrl(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (stockfiResourceUrls.has(raw)) return raw;
    if (bitcoinResourceUrls.has(raw)) return raw;
    if (dubaiSummitResourceUrls.has(raw)) return raw;
    if (url.protocol !== 'https:' || url.username || url.password || url.port || !resourceHosts.has(url.hostname) || url.search) return null;
    // Public read-only pages only. No invitation parameters or service transactions.
    if (url.hostname === 't.me' && url.pathname !== '/s/CaryPactGlobal') return null;
    if (url.hostname === 'apps.apple.com' && !url.pathname.endsWith('/bo-wallet/id6760277225')) return null;
    if (url.hostname === 'www.odyssey.site' && (url.pathname !== '/' || url.hash)) return null;
    if (url.hostname === 'www.youtube.com' && (url.pathname !== '/@Osey-j7t' || url.hash)) return null;
    return url.href;
  } catch { return null; }
}

export function youtubeVideoId(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
    const id = url.hostname === 'youtu.be' ? url.pathname.slice(1) : ['youtube.com', 'www.youtube.com'].includes(url.hostname)
      ? url.pathname === '/watch' ? url.searchParams.get('v') : url.pathname.match(/^\/shorts\/([A-Za-z0-9_-]{11})\/?$/)?.[1]
      : null;
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch { return null; }
}
