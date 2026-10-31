import type { Metadata } from 'next';
import { languageAlternates } from '../i18n/locales.ts';

export const PRIMARY_SITE_URL = 'https://osey.app';
export const PUBLIC_INDEXABLE_PATHS = Object.freeze([
  '/', '/about', '/start', '/guides', '/guides/project-overview',
  '/guides/botchain-carypact', '/guides/wallet-check', '/guides/reading-sources', '/academy', '/academy/01',
  '/academy/bitcoin', '/academy/bitcoin/resources', '/academy/bitcoin/money-and-trust',
  '/academy/bitcoin/what-is-bitcoin', '/academy/bitcoin/blocks-miners-and-nodes',
  '/academy/bitcoin/wallets-and-keys', '/academy/bitcoin/transactions-and-fees',
  '/academy/bitcoin/lightning-payments', '/academy/bitcoin/risks-and-scams', '/academy/bitcoin/reading-and-verifying',
  '/academy/bitcoin/topics/money-history',
  '/academy/bitcoin/topics/bitcoin-origins',
  '/academy/bitcoin/topics/cryptography-and-consensus',
  '/academy/bitcoin/topics/utxo-and-privacy',
  '/academy/bitcoin/topics/saving-and-risk',
  '/academy/bitcoin/topics/volatility-and-bias',
  '/academy/bitcoin/topics/charts-and-data',
  '/academy/bitcoin/topics/myths-and-limits',
  '/academy/bitcoin/topics/energy-and-mining',
  '/academy/bitcoin/topics/upgrades-and-scaling',
  '/academy/bitcoin/topics/policy-and-institutions',
  '/academy/bitcoin/topics/reading-books-and-research',
  '/academy/bitcoin/topics/economic-role',
  '/academy/bitcoin/topics/custody-and-backups',
  '/academy/bitcoin/topics/lightning-in-practice',
  '/academy/bitcoin/topics/payments-and-refunds',
  '/academy/bitcoin/topics/merchants-and-records',
  '/academy/bitcoin/topics/gifts-and-communities',
] as const);

const approvedPaths: ReadonlySet<string> = new Set(PUBLIC_INDEXABLE_PATHS);

export function isPublicIndexingEnabled(siteUrl = process.env.SITE_URL, mode = process.env.SITE_INDEXING): boolean {
  // Compare the full configuration value: URL normalization would hide an explicit :443 or credentials.
  return mode === 'public-guides' && (siteUrl === PRIMARY_SITE_URL || siteUrl === `${PRIMARY_SITE_URL}/`);
}

export function indexablePaths(siteUrl = process.env.SITE_URL, mode = process.env.SITE_INDEXING): readonly string[] {
  return isPublicIndexingEnabled(siteUrl, mode) ? PUBLIC_INDEXABLE_PATHS : [];
}

export function indexingMetadata(pathname: string, siteUrl = process.env.SITE_URL, mode = process.env.SITE_INDEXING): Metadata {
  // App routes use plain local segments; never normalize an untrusted URL into a canonical path.
  const validPath = typeof pathname === 'string' && /^\/(?:[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*)?$/.test(pathname);
  const index = validPath && isPublicIndexingEnabled(siteUrl, mode) && approvedPaths.has(pathname);
  return {
    robots: { index, follow: index },
    ...(validPath ? { alternates: { canonical: `${PRIMARY_SITE_URL}${pathname}`, languages: languageAlternates(pathname) } } : {}),
  };
}
