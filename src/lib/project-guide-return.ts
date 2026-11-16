import guides from '../data/guides.json' with { type: 'json' };
import { addSearchOrigin, searchOriginTarget } from '../i18n/search-origin.ts';

// Only this added project reading has a return handoff. Existing library,
// checklist and learning-path returns keep their own narrower contracts.
const supportedGuideId = 'stockfi-overview';
const guideIds = new Set(guides.map(guide => guide.id));
const categories = { project: '프로젝트', participation: 'ODS·참여', vision: '사업 구상' } as const;
type CategoryId = keyof typeof categories;
export type ProjectGuideOrigin = 'home' | 'about' | 'academy' | 'lesson-08';
export type ProjectGuideReturn = { href: string; kind: ProjectGuideOrigin };
const originIds: readonly string[] = ['home', 'about', 'academy', 'lesson-08'];
const tokenNames = ['reading_origin', 'reading_q', 'reading_category', 'reading_list', 'reading_search'] as const;
const homePath = '/';
const searchPath = '/search';

type Literal = { present: boolean; valid: boolean; value: string };
function parameter(search: string, name: string): Literal {
  const entries = search.replace(/^\?/, '').split('&').filter(entry => new URLSearchParams(entry).has(name));
  if (!entries.length) return { present: false, valid: true, value: '' };
  if (entries.length !== 1 || !entries[0].startsWith(`${name}=`)) return { present: true, valid: false, value: '' };
  try {
    const value = decodeURIComponent(entries[0].slice(name.length + 1).replace(/\+/g, ' '));
    return { present: true, valid: value.isWellFormed() && !/[\u0000-\u001f\u007f-\u009f]/u.test(value), value };
  } catch { return { present: true, valid: false, value: '' }; }
}
function categoryId(value: string): CategoryId | undefined {
  return (Object.keys(categories) as CategoryId[]).find(key => categories[key] === value);
}
function academyState(search: string) {
  const query = parameter(search, 'q'), category = parameter(search, 'category');
  if (!query.valid || !category.valid) return null;
  return { q: query.value.slice(0, 160), category: categoryId(category.value) };
}
function exactURL(value: string) {
  if (!value.startsWith('/') || value.startsWith('//') || value.length > 4096 || /[\\\u0000-\u001f\u007f]/u.test(value) || /%(?![\da-f]{2})/iu.test(value)) return null;
  try {
    const url = new URL(value, 'https://osey.app');
    return url.origin === 'https://osey.app' && value.split(/[?#]/u, 1)[0] === url.pathname ? url : null;
  } catch { return null; }
}
function appendListState(params: URLSearchParams, state: NonNullable<ReturnType<typeof academyState>>) {
  if (state.q) params.set('reading_q', state.q);
  if (state.category) params.set('reading_category', state.category);
}
function academySearch(query: string, category?: CategoryId) {
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  if (category) params.set('category', categories[category]);
  return params.size ? `?${params}` : '';
}

/** Encode known page kinds and bounded query state, never an arbitrary return URL. */
export function projectGuideEntryHref(guideId: string, current?: string): string {
  if (!guideIds.has(guideId)) return '/guides';
  const destination = `/guides/${guideId}`;
  if (guideId !== supportedGuideId || !current) return destination;
  const url = exactURL(current);
  if (!url) return destination;
  const params = new URLSearchParams();
  if (url.pathname === '/') params.set('reading_origin', 'home');
  else if (url.pathname === '/about') params.set('reading_origin', 'about');
  else if (url.pathname === '/academy') {
    const state = academyState(url.search);
    if (!state) return destination;
    params.set('reading_origin', 'academy'); appendListState(params, state);
  } else if (url.pathname === '/academy/08') {
    params.set('reading_origin', 'lesson-08');
    const from = parameter(url.search, 'from');
    if (!from.valid) return destination;
    if (from.present) {
      const search = searchOriginTarget(from.value, searchPath);
      if (search) {
        // Keep only query state so the return can use the current site language.
        params.set('reading_search', search.slice(searchPath.length));
      } else {
        const list = exactURL(from.value);
        if (!list || list.pathname !== '/academy' || list.hash) return destination;
        const state = academyState(list.search);
        if (!state) return destination;
        params.set('reading_list', '1'); appendListState(params, state);
      }
    }
  } else return destination;
  return `${destination}?${params}`;
}

/** The handoff survives a language change because all routes/labels are rebuilt locally. */
export function getProjectGuideReturn(guideId: string | undefined, search: string): ProjectGuideReturn | null {
  if (guideId !== supportedGuideId || search.length > 4096 || new URLSearchParams(search).has('from')) return null;
  const values = Object.fromEntries(tokenNames.map(name => [name, parameter(search, name)])) as Record<typeof tokenNames[number], Literal>;
  if (Object.values(values).some(value => !value.valid)) return null;
  const origin = values.reading_origin;
  if (!origin.present || !originIds.includes(origin.value)) return null;
  // Route selectors are generated literal ASCII, not another decoding surface.
  for (const name of ['reading_origin', 'reading_category', 'reading_list'] as const) {
    const token = values[name];
    if (token.present && !search.replace(/^\?/, '').split('&').includes(`${name}=${token.value}`)) return null;
  }
  const query = values.reading_q, category = values.reading_category, list = values.reading_list;
  if (values.reading_search.present) {
    if (origin.value !== 'lesson-08' || query.present || category.present || list.present) return null;
    const search = searchPath + values.reading_search.value;
    if (searchOriginTarget(search, searchPath) !== search) return null;
    return { href: addSearchOrigin('/academy/08#stockfi-update', search), kind: 'lesson-08' };
  }
  if (query.present && (!query.value || query.value.length > 160)) return null;
  if (category.present && !Object.hasOwn(categories, category.value)) return null;
  if (list.present && list.value !== '1') return null;
  if ((origin.value === 'home' || origin.value === 'about') && (query.present || category.present || list.present)) return null;
  if (origin.value === 'academy' && list.present || origin.value === 'lesson-08' && !list.present && (query.present || category.present)) return null;
  const categoryKey = category.present ? category.value as CategoryId : undefined;
  const listPath = `/academy${academySearch(query.value, categoryKey)}`;
  if (origin.value === 'home') return { href: `${homePath}#home-stockfi`, kind: 'home' };
  if (origin.value === 'about') return { href: '/about#stockfi-update', kind: 'about' };
  if (origin.value === 'academy') return { href: `${listPath}#stockfi-update`, kind: 'academy' };
  const params = list.present ? `?${new URLSearchParams({ from: listPath })}` : '';
  return { href: `/academy/08${params}#stockfi-update`, kind: 'lesson-08' };
}
