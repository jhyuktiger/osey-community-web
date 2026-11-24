import guides from '../data/guides.json' with { type: 'json' };
import type { GuideFilters } from './guide-filters.ts';

const guideIds = new Set(guides.map(guide => guide.id));
const relatedGuideIds = new Map(guides.map(guide => [guide.id, guide.related]));
const stages = new Set(guides.map(guide => guide.stage));
const topics = new Set(guides.map(guide => guide.topic));
export const GUIDE_LIST_POSITION_KEY = 'odyssey-osey-guide-list-position-v1';

function isLibraryRoute(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 4096 &&
    /^\/guides(?:\?[^#\\\u0000-\u001f\u007f]*)?$/.test(value);
}

/** Accept only the library route; never decode or normalize another pathname. */
export function getGuideReturnTarget(value: string | null): string {
  if (!isLibraryRoute(value)) return '/guides';
  const input = new URLSearchParams(value.split('?').slice(1).join('?'));
  const params = new URLSearchParams();
  const q = (input.get('q') || '').slice(0, 160);
  if (q) params.set('q', q);
  for (const [key, allowed] of [['stage', stages], ['topic', topics]] as const) {
    const choice = input.get(key);
    if (choice && allowed.has(choice)) params.set(key, choice);
  }
  const sort = input.get('sort');
  if (sort === 'updated' || sort === 'title') params.set('sort', sort);
  if (input.get('recent') === '1') params.set('recent', '1');
  if (input.get('saved') === '1') params.set('saved', '1');
  if ((input.get('view') || input.get('mode')) === 'grid') params.set('view', 'grid');
  if (input.get('expanded') === '1') params.set('expanded', '1');
  const query = params.toString();
  return `/guides${query ? `?${query}` : ''}`;
}

export function guideListReturnTarget(state: GuideFilters & { view: 'grid' | 'list'; expanded?: boolean }): string {
  const params = new URLSearchParams({ q: state.q, stage: state.stage, topic: state.topic, sort: state.sort, recent: state.recent ? '1' : '0', saved: state.saved ? '1' : '0', view: state.view });
  if (state.expanded) params.set('expanded', '1');
  return getGuideReturnTarget(`/guides?${params}`);
}

export function guideResultHref(id: string, returnTo: string): string {
  if (!guideIds.has(id)) return '/guides';
  return `/guides/${id}?${new URLSearchParams({ from: getGuideReturnTarget(returnTo) })}`;
}

/** Only the published related link carries an existing library origin. */
export function guideRelatedHref(id: string, currentId: string, from: string | null): string {
  if (!guideIds.has(id)) return '/guides';
  return relatedGuideIds.get(currentId) === id && isLibraryRoute(from)
    ? guideResultHref(id, from)
    : `/guides/${id}`;
}

export type GuideListPosition = { id: string; target: string; scrollY: number; offset: number };

export function parseGuideListPosition(raw: string | null): GuideListPosition | null {
  if (!raw || raw.length > 4096) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object') return null;
    const { id, target, scrollY, offset } = value as Record<string, unknown>;
    if (typeof id !== 'string' || !guideIds.has(id) || !isLibraryRoute(target) ||
      typeof scrollY !== 'number' || !Number.isFinite(scrollY) || scrollY < 0 || scrollY > 100000 ||
      typeof offset !== 'number' || !Number.isFinite(offset) || Math.abs(offset) > 10000) return null;
    return { id, target: getGuideReturnTarget(target), scrollY, offset };
  } catch { return null; }
}

let memoryPosition: GuideListPosition | null = null;
let memoryOnly = false;
let requestedPosition: GuideListPosition | null = null;
// Permission lasts only in this client session and is bounded by published IDs.
const continuedGuideIds = new Set<string>();
let continuedPosition: string | null = null;

export function rememberGuideListPosition(value: GuideListPosition) {
  requestedPosition = null;
  continuedGuideIds.clear();
  continuedPosition = null;
  const position = parseGuideListPosition(JSON.stringify({
    id: value.id, target: value.target,
    scrollY: Math.max(0, Math.min(100000, value.scrollY)),
    offset: Math.max(-10000, Math.min(10000, value.offset)),
  }));
  if (!position) return;
  memoryPosition = position;
  try {
    window.sessionStorage.setItem(GUIDE_LIST_POSITION_KEY, JSON.stringify(position));
    memoryOnly = false;
  } catch { memoryOnly = true; }
}

function savedGuideListPosition() {
  let position = memoryPosition;
  if (!memoryOnly) {
    try { position = parseGuideListPosition(window.sessionStorage.getItem(GUIDE_LIST_POSITION_KEY)); }
    catch { /* The in-memory position remains useful when storage is blocked. */ }
  }
  return position;
}

function isOriginOrContinuation(position: GuideListPosition) {
  if (window.location.pathname === `/guides/${position.id}`) return true;
  const currentId = window.location.pathname.match(/^\/guides\/([^/]+)$/)?.[1];
  return currentId !== undefined && continuedPosition === JSON.stringify(position) && continuedGuideIds.has(currentId);
}

/** Grant continuation only when a published related link navigates in this tab. */
export function continueGuideListRestore(id: string, currentId: string, from: string | null) {
  requestedPosition = null;
  if (!guideIds.has(id) || relatedGuideIds.get(currentId) !== id || !isLibraryRoute(from) ||
    window.location.pathname !== `/guides/${currentId}`) return;
  const position = savedGuideListPosition();
  if (position?.target !== getGuideReturnTarget(from) || !isOriginOrContinuation(position)) return;
  const source = JSON.stringify(position);
  if (continuedPosition !== source) continuedGuideIds.clear();
  continuedPosition = source;
  continuedGuideIds.add(id);
}

/** An explicit detail return is the only action that requests custom scrolling. */
export function requestGuideListRestore(from: string | null) {
  requestedPosition = null;
  if (!isLibraryRoute(from)) return;
  const position = savedGuideListPosition();
  if (position?.target === getGuideReturnTarget(from) && isOriginOrContinuation(position)) {
    requestedPosition = position;
  }
}

export function takeGuideListRestore(target: string): GuideListPosition | null {
  const position = requestedPosition;
  requestedPosition = null;
  return position?.target === getGuideReturnTarget(target) ? position : null;
}
