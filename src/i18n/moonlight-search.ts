import type { SiteLocale } from './locales.ts';

const copy = {
  ko: { title: '달빛별모래', description: '친구와 밤바다를 걷고 종이배를 띄워요.', action: '해변에 들어가기', aliases: '해변 밤바다 종이배 친구' },
  en: { title: 'Moonlight Beach', description: 'Walk the moonlit shore and launch paper boats with friends.', action: 'Enter the beach', aliases: 'beach shore paper boat friends' },
  'zh-CN': { title: '月光星沙', description: '和朋友漫步月光下的海滩，放一艘纸船。', action: '进入海滩', aliases: '海滩 夜海 纸船 朋友' },
  ja: { title: '月明かりの星砂', description: '友だちと夜の浜辺を歩き、紙の舟を浮かべよう。', action: '浜辺に行く', aliases: '浜辺 海辺 夜の海 紙の舟 友だち' },
  es: { title: 'Playa a la luz de la luna', description: 'Pasea por la orilla y echa barquitos de papel al agua con tus amigos.', action: 'Entrar a la playa', aliases: 'playa orilla mar barquitos papel amigos' },
  id: { title: 'Pantai Cahaya Bulan', description: 'Susuri pantai dan hanyutkan perahu kertas bersama teman.', action: 'Masuk ke pantai', aliases: 'pantai laut perahu kertas teman' },
  vi: { title: 'Bãi biển Ánh Trăng', description: 'Dạo biển đêm và thả thuyền giấy cùng bạn bè.', action: 'Vào bãi biển', aliases: 'bãi biển đêm thuyền giấy bạn bè' },
} satisfies Record<SiteLocale, { title: string; description: string; action: string; aliases: string }>;

export function moonlightHomeCopy(locale: SiteLocale) { return copy[locale]; }
export const moonlightHref = '/sea';
export const moonlightPageId = 'page-moonlight';

/** The beach has one standalone route; site language does not imply game support. */
export function moonlightSearchEntry(locale: SiteLocale) {
  const entry = copy[locale];
  return { id: moonlightPageId, title: entry.title, description: entry.description, href: moonlightHref,
    text: [entry.title, entry.description, entry.aliases, ...Object.values(copy).map(item => item.title)].join(' '),
    sources: [entry.description] };
}
