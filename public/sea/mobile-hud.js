/** Keep one relevant action within thumb reach; navigation lives in the place menu. */
export function mobileContextAction(type, { travelling = false, mining = false, overview = false } = {}) {
  return !travelling && !mining && !overview && ['stand', 'player', 'mining-info', 'beach-life', 'mining', 'bench', 'dock', 'skipping', 'block-verify', 'evening', 'sled'].includes(type);
}
export const COMPACT_HUD_QUERY = [
  '(max-width: 599px)',
  '(max-width: 900px) and (pointer: coarse)',
  '(max-width: 950px) and (max-height: 500px) and (orientation: landscape)',
  '(max-width: 1100px) and (max-height: 500px) and (orientation: landscape) and (pointer: coarse)',
].join(', ');
