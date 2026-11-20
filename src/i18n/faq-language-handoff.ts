import { exactSearchURL } from './search-origin.ts';
import type { SiteLocale } from './locales.ts';
import type { FaqBrowseState } from '../lib/faq-browse-state.ts';

export const FAQ_BROWSE_STATE_KEY = 'odysseyFaqBrowseV1';
const key = 'odysseyFaqLanguageHandoffV1';
const categoryIds = ['all', 'project', 'oneai', 'signup', 'nodes', 'ods', 'staking', 'referral', 'plans', 'account'];
// This shared module reads both the source and destination language labels.
const categories: Record<SiteLocale, readonly string[]> = {
  ko: ['전체', '프로젝트', 'OneAI·구독', '가입·구독', '노드', 'ODS·채굴', '스테이킹', '추천·VIP', '상장·계획', '계정·도움'],
  en: ['All', 'Project', 'OneAI and subscriptions', 'Registration and Subscriptions', 'Nodes', 'ODS and mining', 'Staking', 'Referrals and VIP', 'Listings and plans', 'Accounts and Help'],
  'zh-CN': ['全部', '项目', 'OneAI 与订阅', '注册与订阅', '节点', 'ODS·挖矿', '质押', '推荐·VIP', '上市·计划', '账户与帮助'],
  ja: ['すべて', 'プロジェクト', 'OneAI・契約', '登録・契約', 'ノード', 'ODS・マイニング', 'ステーキング', '紹介・VIP', '上場・計画', 'アカウント・ヘルプ'],
  es: ['Todo', 'Proyecto', 'OneAI y suscripción', 'Registro y suscripción', 'Nodos', 'ODS y minería', 'Staking', 'Referidos y VIP', 'Cotización y planes', 'Cuenta y ayuda'],
  id: ['Semua', 'Proyek', 'OneAI dan langganan', 'Pendaftaran dan langganan', 'Node', 'ODS dan penambangan', 'Staking', 'Referal dan VIP', 'Pencatatan dan rencana', 'Akun dan bantuan'],
  vi: ['Tất cả', 'Dự án', 'OneAI và gói đăng ký', 'Đăng ký và thuê bao', 'Node', 'ODS·Khai thác', 'Staking', 'Giới thiệu·VIP', 'Niêm yết·Kế hoạch', 'Tài khoản và hỗ trợ'],
};
const supportPath = (locale: SiteLocale) => `${locale === 'ko' ? '' : '/' + locale}/support`;
const isQuery = (value: unknown): value is string => typeof value === 'string' && value.length <= 160 && value.isWellFormed() && !/[\u0000-\u001f\u007f-\u009f]/u.test(value);
const questionId = (value: unknown): value is string => typeof value === 'string' && value.length <= 80 && /^(?:faq-[1-9]\d?|qa-[a-z0-9]+(?:-[a-z0-9]+)*)$/u.test(value);

/** Carry only the current FAQ draft, never inquiry content or an arbitrary history object. */
export function rememberFaqLanguageHandoff(current: string, destination: string, historyState: unknown, source: SiteLocale, target: SiteLocale, now = Date.now()) {
  try {
    window.sessionStorage.removeItem(key);
    const from = exactSearchURL(current), to = exactSearchURL(destination);
    if (source === target || from?.pathname !== supportPath(source) || to?.pathname !== supportPath(target)) return;
    const value = (historyState as Record<string, unknown> | null)?.[FAQ_BROWSE_STATE_KEY];
    if (!value || typeof value !== 'object' || Array.isArray(value)) return;
    const state = value as Record<string, unknown>;
    const category = typeof state.category === 'string' ? categories[source].indexOf(state.category) : -1;
    if (!isQuery(state.query) || category < 0 || !Array.isArray(state.openIds)) return;
    const snapshot = {
      query: state.query, category: categoryIds[category], view: state.view === 'all' ? 'all' : 'featured',
      openIds: state.openIds.slice(0, 200).filter(questionId),
      originId: questionId(state.originId) ? state.originId : null,
      hashId: questionId(state.hashId) ? state.hashId : null,
      ...(isQuery(state.handoffQuery) ? { handoffQuery: state.handoffQuery } : {}),
      ...(state.handoffView === 'all' ? { handoffView: 'all' } : {}),
    };
    window.sessionStorage.setItem(key, JSON.stringify({ destination, createdAt: now, snapshot }));
  } catch { /* Language navigation still works when session storage is unavailable. */ }
}

/** An unrelated destination discards the pending handoff before it can be reused. */
export function discardFaqLanguageHandoff(current: string) {
  try {
    const raw = window.sessionStorage.getItem(key);
    if (raw && JSON.parse(raw)?.destination !== current) window.sessionStorage.removeItem(key);
  } catch { /* No usable handoff is required for ordinary navigation. */ }
}

/** Consume once at the exact destination; the localized FAQ parser validates published IDs. */
export function takeFaqLanguageHandoff(current: string, locale: SiteLocale, now = Date.now()): FaqBrowseState | null {
  try {
    const raw = window.sessionStorage.getItem(key);
    window.sessionStorage.removeItem(key);
    if (!raw || raw.length > 20000) return null;
    const { destination, createdAt, snapshot } = JSON.parse(raw);
    if (destination !== current || exactSearchURL(current)?.pathname !== supportPath(locale) || !Number.isFinite(createdAt) || now < createdAt || now - createdAt > 60000 || !snapshot || !isQuery(snapshot.query)) return null;
    const category = categoryIds.indexOf(snapshot.category);
    if (category < 0 || !Array.isArray(snapshot.openIds) || snapshot.openIds.length > 200) return null;
    return {
      query: snapshot.query, category: categories[locale][category], view: snapshot.view === 'all' ? 'all' : 'featured',
      openIds: snapshot.openIds.filter(questionId), originId: questionId(snapshot.originId) ? snapshot.originId : null,
      hashId: questionId(snapshot.hashId) ? snapshot.hashId : null,
      ...(isQuery(snapshot.handoffQuery) ? { handoffQuery: snapshot.handoffQuery } : {}),
      ...(snapshot.handoffView === 'all' ? { handoffView: 'all' } : {}),
    };
  } catch { return null; }
}
