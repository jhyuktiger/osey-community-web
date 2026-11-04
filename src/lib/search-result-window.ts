export const SEARCH_RESULT_BATCH = 24;

/** Only bounded whole batches are accepted from browser history or shared URLs. */
export function searchResultWindow(search: string): number {
  const values = new URLSearchParams(search).getAll('shown');
  if (values.length !== 1 || !/^[1-9]\d{0,4}$/.test(values[0])) return SEARCH_RESULT_BATCH;
  const value = Number(values[0]);
  return value >= SEARCH_RESULT_BATCH && value % SEARCH_RESULT_BATCH === 0 ? value : SEARCH_RESULT_BATCH;
}
