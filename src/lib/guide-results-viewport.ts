type Bounds = { top: number; bottom: number };
type FilterViewport = {
  desktop: boolean;
  explicitFilter: boolean;
  scrollY: number;
  viewportHeight: number;
  headerBottom: number;
  count: Bounds;
  firstResult: Bounds | null;
  keyboardFocus?: Bounds | null;
};

/** Only an explicit desktop filter may reveal results; never hide keyboard focus. */
export function guideResultsScrollTarget(viewport: FilterViewport): number | null {
  const { desktop, explicitFilter, scrollY, viewportHeight, headerBottom, count, firstResult, keyboardFocus } = viewport;
  if (!desktop || !explicitFilter || viewportHeight <= 0 || ![scrollY, viewportHeight, headerBottom, count.top, count.bottom, ...(firstResult ? [firstResult.top, firstResult.bottom] : []), ...(keyboardFocus ? [keyboardFocus.top, keyboardFocus.bottom] : [])].every(Number.isFinite)) return null;
  const clearance = Math.max(0, headerBottom) + 16;
  const obscured = count.top < clearance || count.bottom > viewportHeight || !!firstResult && (firstResult.top < clearance || firstResult.top >= viewportHeight);
  if (!obscured) return null;
  const target = Math.max(0, scrollY + count.top - clearance);
  const delta = target - scrollY;
  if (keyboardFocus && (keyboardFocus.top - delta < clearance || keyboardFocus.bottom - delta > viewportHeight - 8)) return null;
  return target;
}
