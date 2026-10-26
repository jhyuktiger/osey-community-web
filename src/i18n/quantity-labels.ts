import type { SiteLocale } from './locales';

export function sourceResourceCountLabel(locale: SiteLocale, count: number): string {
  switch (locale) {
    case 'ko': return `원문 자료 ${count}개`;
    case 'en': return `${count} source document${count === 1 ? '' : 's'}`;
    case 'zh-CN': return `原文资料 ${count} 份`;
    case 'ja': return `原文資料 ${count} 件`;
    case 'es': return `${count} documento${count === 1 ? '' : 's'} original${count === 1 ? '' : 'es'}`;
    case 'id': return `${count} dokumen sumber`;
    case 'vi': return `${count} tài liệu gốc`;
  }
}

export type QuantityKind = 'months' | 'minutes';

export function quantityText(locale: SiteLocale, kind: QuantityKind, count: number): string {
  if (kind === 'months') {
    switch (locale) {
      case 'ko': return `${count}개월`;
      case 'en': return `${count} month${count === 1 ? '' : 's'}`;
      case 'zh-CN': return `${count}个月`;
      case 'ja': return `${count}か月`;
      case 'es': return `${count} ${count === 1 ? 'mes' : 'meses'}`;
      case 'id': return `${count} bulan`;
    case 'vi': return `${count} tháng`;
    }
  }
  switch (locale) {
    case 'ko': return `${count}분`;
    case 'en': return `${count} minute${count === 1 ? '' : 's'}`;
    case 'zh-CN': return `${count}分钟`;
    case 'ja': return `${count}分`;
    case 'es': return `${count} minuto${count === 1 ? '' : 's'}`;
    case 'id': return `${count} menit`;
    case 'vi': return `${count} phút`;
  }
}

export function readingTimeText(locale: SiteLocale, count: number): string {
  const prefixes = { ko: '약 ', en: 'About ', 'zh-CN': '约', ja: '約', es: 'Aprox. ', id: 'Sekitar ', vi: 'Khoảng ' };
  return prefixes[locale] + quantityText(locale, 'minutes', count);
}

export function secondaryDisplayName(localized: string, canonical: string): string | null {
  const normalize = (name: string) => name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
  return normalize(localized) === normalize(canonical) ? null : canonical;
}

export function formatDisplayName(localized: string, canonical: string): string {
  const secondary = secondaryDisplayName(localized, canonical);
  return secondary ? `${localized} ${secondary}` : localized;
}
