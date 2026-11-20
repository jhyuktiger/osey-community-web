import type { SiteLocale } from './locales';

type RecapSourceLanguage = 'ko' | 'en' | 'zh-CN' | 'ja' | 'vi';

// User-supplied recap addresses, not a general Notion host allowlist.
export const dubaiSummitSourceUrls: Record<RecapSourceLanguage, string> = {
  ko: 'https://global-odyssey.notion.site/ODYSSEY-VIP-415f7eb8fd228061b39ad73277667e5a?source=copy_link',
  en: 'https://global-odyssey.notion.site/ODYSSEY-Global-VIP-Node-Leaders-Summit-Dubai-Event-Highlights-Recap-415f7eb8fd2280eba43ecab944c45423?source=copy_link',
  'zh-CN': 'https://global-odyssey.notion.site/ODYSSEY-VIP-411f7eb8fd22808f852df4595fe82c80?source=copy_link',
  ja: 'https://global-odyssey.notion.site/ODYSSEY-VIP-415f7eb8fd2280959cc1c8e4ab492c63?source=copy_link',
  vi: 'https://global-odyssey.notion.site/ODYSSEY-H-i-ngh-Th-l-nh-Node-VIP-To-n-c-u-t-i-Dubai-Nh-n-l-i-nh-ng-kho-nh-kh-c-n-i-b-t-415f7eb8fd228028881bec0fe497346b?source=copy_link',
};

type DubaiSummitCopy = {
  title: string;
  navigationLabel: string;
  homeLabel: string;
  description: string;
  linkLabel: string;
  newTabLabel: string;
};

const copy: Record<SiteLocale, DubaiSummitCopy> = {
  ko: {
    title: 'ODYSSEY 글로벌 VIP 노드 리더 서밋 · 두바이',
    navigationLabel: '두바이 서밋',
    homeLabel: '두바이 서밋 요약',
    description: '두바이 서밋 행사 요약을 Notion에서 읽을 수 있습니다.',
    linkLabel: 'Notion에서 행사 요약 읽기',
    newTabLabel: '새 탭에서 열림',
  },
  en: {
    title: 'ODYSSEY Global VIP Node Leaders Summit · Dubai',
    navigationLabel: 'Dubai summit',
    homeLabel: 'Dubai summit recap',
    description: 'Read the Dubai summit recap on Notion.',
    linkLabel: 'Read the recap on Notion',
    newTabLabel: 'Opens in a new tab',
  },
  'zh-CN': {
    title: 'ODYSSEY 全球 VIP 节点领袖峰会 · 迪拜',
    navigationLabel: '迪拜峰会',
    homeLabel: '迪拜峰会回顾',
    description: '在 Notion 阅读迪拜峰会活动回顾。',
    linkLabel: '在 Notion 阅读活动回顾',
    newTabLabel: '在新标签页中打开',
  },
  ja: {
    title: 'ODYSSEY グローバルVIPノードリーダーサミット · ドバイ',
    navigationLabel: 'ドバイサミット',
    homeLabel: 'ドバイサミットの振り返り',
    description: 'ドバイサミットの振り返りをNotionで読めます。',
    linkLabel: 'Notionで振り返りを読む',
    newTabLabel: '新しいタブで開きます',
  },
  es: {
    title: 'Cumbre global de líderes de nodos VIP de ODYSSEY · Dubái',
    navigationLabel: 'Cumbre de Dubái',
    homeLabel: 'Resumen de la cumbre de Dubái',
    description: 'Lee el resumen de la cumbre de Dubái en Notion.',
    linkLabel: 'Leer el resumen en Notion',
    newTabLabel: 'Se abre en una pestaña nueva',
  },
  id: {
    title: 'KTT Global Pemimpin Node VIP ODYSSEY · Dubai',
    navigationLabel: 'KTT Dubai',
    homeLabel: 'Ringkasan KTT Dubai',
    description: 'Baca ringkasan KTT Dubai di Notion.',
    linkLabel: 'Baca ringkasan di Notion',
    newTabLabel: 'Terbuka di tab baru',
  },
  vi: {
    title: 'Hội nghị Thủ lĩnh Node VIP Toàn cầu ODYSSEY · Dubai',
    navigationLabel: 'Hội nghị Dubai',
    homeLabel: 'Tóm tắt hội nghị Dubai',
    description: 'Đọc tóm tắt hội nghị Dubai trên Notion.',
    linkLabel: 'Đọc tóm tắt trên Notion',
    newTabLabel: 'Mở trong thẻ mới',
  },
};

export function dubaiSummitCopy(locale: SiteLocale): DubaiSummitCopy {
  return copy[locale];
}

export function getDubaiSummit(locale: SiteLocale) {
  const sourceLanguage: RecapSourceLanguage = locale === 'es' || locale === 'id' ? 'en' : locale;
  return {
    ...dubaiSummitCopy(locale),
    href: dubaiSummitSourceUrls[sourceLanguage],
    sourceLanguage,
    isFallback: locale !== sourceLanguage,
  };
}

// Aliases aid discovery; source excerpts remain the same text shown on the page.
const searchAliases = ['두바이', '서밋', 'Dubai summit', 'Dubai recap', '迪拜峰会', 'ドバイ', 'hội nghị Dubai', 'cumbre Dubái', 'KTT Dubai'];

export function dubaiSummitSearchContent(locale: SiteLocale): { text: string; sources: string[] } {
  const { title, description, navigationLabel, homeLabel } = dubaiSummitCopy(locale);
  return {
    text: [title, description, navigationLabel, homeLabel, ...searchAliases].join(' '),
    sources: [title, description],
  };
}
