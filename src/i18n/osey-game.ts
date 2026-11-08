import type { SiteLocale } from './locales.ts';

const copy = {
  ko: { navigation: '게임', title: '출항! 오세이호', description: '오세이와 함께 떠나는 세계 여행 게임.', play: '게임 시작하기', category: '세계 여행 게임', aliases: '게임 세계 여행 세계여행 오세이호 출항 출항!오세이호 game OSEY' },
  en: { navigation: 'Game', title: 'Set Sail! OSEY', description: 'A world travel game with OSEY.', play: 'Play the game', category: 'World travel game', aliases: 'game world travel voyage set sail OSEY' },
  'zh-CN': { navigation: '游戏', title: '起航！OSEY号', description: '和OSEY一起环游世界的游戏。', play: '开始游戏', category: '世界旅行游戏', aliases: '游戏 世界旅行 环球旅行 起航 OSEY game' },
  ja: { navigation: 'ゲーム', title: '出航！オセイ号', description: 'オセイと一緒に世界を旅するゲーム。', play: 'ゲームを始める', category: '世界旅行ゲーム', aliases: 'ゲーム 世界旅行 出航 オセイ OSEY game' },
  es: { navigation: 'Juego', title: '¡Zarpamos! OSEY', description: 'Un juego para viajar por el mundo con OSEY.', play: 'Empezar a jugar', category: 'Juego de viajes', aliases: 'juego viaje mundo zarpar OSEY game' },
  id: { navigation: 'Game', title: 'Berlayar! OSEY', description: 'Game keliling dunia bersama OSEY.', play: 'Mulai bermain', category: 'Game keliling dunia', aliases: 'game permainan keliling dunia berlayar OSEY' },
  vi: { navigation: 'Trò chơi', title: 'Ra khơi! OSEY', description: 'Trò chơi du lịch thế giới cùng OSEY.', play: 'Bắt đầu chơi', category: 'Trò chơi du lịch', aliases: 'trò chơi du lịch thế giới ra khơi OSEY game' },
} satisfies Record<SiteLocale, { navigation: string; title: string; description: string; play: string; category: string; aliases: string }>;

export function oseyGameCopy(locale: SiteLocale) { return copy[locale]; }

export function oseyGameHref(locale: SiteLocale): string {
  return `/game?lang=${locale === 'zh-CN' ? 'zh' : locale}`;
}

/** The standalone game has one global route and its own language parameter. */
export function isOseyGameHref(href: string): boolean {
  return /^\/game\?lang=(?:ko|en|zh|ja|es|id|vi)$/u.test(href) && !/[\r\n]/u.test(href);
}

export function oseyGameLocale(pathname: string): SiteLocale {
  const first = pathname.split('/')[1] as SiteLocale;
  return Object.hasOwn(copy, first) ? first : 'ko';
}

export function oseyGameSearchEntry(locale: SiteLocale) {
  const text = copy[locale];
  return { id: 'page-game', title: text.title, description: text.description,
    href: oseyGameHref(locale), text: [text.title, text.category, text.aliases].join(' ') };
}
