import { lessons } from '../data/academy.ts';

const lessonIds = new Set(lessons.map(lesson => lesson.id));
const categories = new Set(lessons.map(lesson => lesson.category));
export const ACADEMY_LIST_POSITION_KEY = 'odyssey-osey-academy-list-position-v1';

function isAcademyRoute(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 4096 &&
    /^\/academy(?:\?[^#\\\u0000-\u001f\u007f]*)?$/.test(value);
}

/** Keep the exact Academy pathname; never decode or normalize another route. */
export function getAcademyReturnTarget(value: string | null): string {
  if (!isAcademyRoute(value)) return '/academy';
  const input = new URLSearchParams(value.split('?').slice(1).join('?'));
  const params = new URLSearchParams();
  const q = (input.get('q') || '').slice(0, 160);
  if (q) params.set('q', q);
  const category = input.get('category');
  if (category && categories.has(category)) params.set('category', category);
  const query = params.toString();
  return `/academy${query ? `?${query}` : ''}`;
}

export function academyListReturnTarget(state: { q: string; category: string }): string {
  return getAcademyReturnTarget(`/academy?${new URLSearchParams(state)}`);
}

export function academyResultHref(id: string, returnTo: string): string {
  if (!lessonIds.has(id)) return '/academy';
  return `/academy/${id}?${new URLSearchParams({ from: getAcademyReturnTarget(returnTo) })}`;
}

export type AcademyListPosition = { id: string; target: string; scrollY: number; offset: number };

export function parseAcademyListPosition(raw: string | null): AcademyListPosition | null {
  if (!raw || raw.length > 4096) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object') return null;
    const { id, target, scrollY, offset } = value as Record<string, unknown>;
    if (typeof id !== 'string' || !lessonIds.has(id) || !isAcademyRoute(target) ||
      typeof scrollY !== 'number' || !Number.isFinite(scrollY) || scrollY < 0 || scrollY > 100000 ||
      typeof offset !== 'number' || !Number.isFinite(offset) || Math.abs(offset) > 10000) return null;
    return { id, target: getAcademyReturnTarget(target), scrollY, offset };
  } catch { return null; }
}

let memoryPosition: AcademyListPosition | null = null;
let memoryOnly = false;
let requestedPosition: AcademyListPosition | null = null;

export function rememberAcademyListPosition(value: AcademyListPosition) {
  requestedPosition = null;
  const position = parseAcademyListPosition(JSON.stringify({
    id: value.id, target: value.target,
    scrollY: Math.max(0, Math.min(100000, value.scrollY)),
    offset: Math.max(-10000, Math.min(10000, value.offset)),
  }));
  if (!position) return;
  memoryPosition = position;
  try {
    window.sessionStorage.setItem(ACADEMY_LIST_POSITION_KEY, JSON.stringify(position));
    memoryOnly = false;
  } catch { memoryOnly = true; }
}

/** Only an explicit return from the matching lesson requests custom scrolling. */
export function requestAcademyListRestore(from: string | null) {
  requestedPosition = null;
  if (!isAcademyRoute(from)) return;
  let position = memoryPosition;
  if (!memoryOnly) {
    try { position = parseAcademyListPosition(window.sessionStorage.getItem(ACADEMY_LIST_POSITION_KEY)); }
    catch { /* Keep the in-memory position when browser storage is unavailable. */ }
  }
  if (position?.target === getAcademyReturnTarget(from) && window.location.pathname === `/academy/${position.id}`) requestedPosition = position;
}

export function takeAcademyListRestore(target: string): AcademyListPosition | null {
  const position = requestedPosition;
  requestedPosition = null;
  return position?.target === getAcademyReturnTarget(target) ? position : null;
}
