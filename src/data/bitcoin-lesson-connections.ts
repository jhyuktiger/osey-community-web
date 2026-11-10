// Beginner lesson IDs point to existing topic slugs without importing either catalogue.
export const bitcoinLessonConnections: Readonly<Record<string, readonly string[]>> = {
  'btc-money-and-trust': ['money-history', 'bitcoin-origins'],
  'btc-what-is-bitcoin': ['bitcoin-origins', 'economic-role'],
  'btc-blocks-miners-and-nodes': ['cryptography-and-consensus', 'energy-and-mining'],
  'btc-wallets-and-keys': ['custody-and-backups', 'utxo-and-privacy'],
  'btc-transactions-and-fees': ['utxo-and-privacy', 'payments-and-refunds'],
  'btc-lightning-payments': ['lightning-in-practice', 'upgrades-and-scaling'],
  'btc-risks-and-scams': ['volatility-and-bias', 'custody-and-backups'],
  'btc-reading-and-verifying': ['reading-books-and-research', 'myths-and-limits'],
};

// Related foundations for direct topic visits, in reading order. This includes
// reverse lesson connections and editorial choices for the remaining topics.
// Keep IDs here so URL validation never has to load the full article catalogues.
export const bitcoinTopicBasics: Readonly<Record<string, readonly string[]>> = {
  'money-history': ['btc-money-and-trust'],
  'bitcoin-origins': ['btc-money-and-trust', 'btc-what-is-bitcoin'],
  'cryptography-and-consensus': ['btc-blocks-miners-and-nodes'],
  'utxo-and-privacy': ['btc-wallets-and-keys', 'btc-transactions-and-fees'],
  'saving-and-risk': ['btc-risks-and-scams'],
  'volatility-and-bias': ['btc-risks-and-scams'],
  'charts-and-data': ['btc-reading-and-verifying'],
  'myths-and-limits': ['btc-reading-and-verifying'],
  'energy-and-mining': ['btc-blocks-miners-and-nodes'],
  'upgrades-and-scaling': ['btc-lightning-payments'],
  'policy-and-institutions': ['btc-reading-and-verifying'],
  'reading-books-and-research': ['btc-reading-and-verifying'],
  'economic-role': ['btc-what-is-bitcoin'],
  'custody-and-backups': ['btc-wallets-and-keys', 'btc-risks-and-scams'],
  'lightning-in-practice': ['btc-lightning-payments'],
  'payments-and-refunds': ['btc-transactions-and-fees'],
  'merchants-and-records': ['btc-transactions-and-fees', 'btc-lightning-payments'],
  'gifts-and-communities': ['btc-wallets-and-keys', 'btc-risks-and-scams'],
};

export function bitcoinTopicBasicLinkId(topicSlug: string, lessonSlug: string): string | null {
  return Object.hasOwn(bitcoinTopicBasics, topicSlug) && bitcoinTopicBasics[topicSlug].includes(`btc-${lessonSlug}`)
    ? `topic-basic-${lessonSlug}` : null;
}
