/** Next copies its current router tree when an external history write omits its markers. */
export function externalHistoryData(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const data = { ...value } as Record<string, unknown>;
  delete data.__NA;
  delete data._N;
  delete data.__PRIVATE_NEXTJS_INTERNALS_TREE;
  return data;
}
