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
