import type { SiteLocale } from './locales';

const labels = {
  ko: { basic: (n: number) => `기초 ${n}편`, topics: (n: number) => `해설 ${n}편` },
  en: { basic: (n: number) => `${n} basic lessons`, topics: (n: number) => `${n} topic articles` },
  'zh-CN': { basic: (n: number) => `${n}篇基础课`, topics: (n: number) => `${n}篇主题解读` },
  ja: { basic: (n: number) => `基礎 ${n}編`, topics: (n: number) => `解説 ${n}編` },
  es: { basic: (n: number) => `${n} lecciones básicas`, topics: (n: number) => `${n} artículos temáticos` },
  id: { basic: (n: number) => `${n} pelajaran dasar`, topics: (n: number) => `${n} artikel topik` },
  vi: { basic: (n: number) => `${n} bài cơ bản`, topics: (n: number) => `${n} bài theo chủ đề` },
} satisfies Record<SiteLocale, Record<'basic' | 'topics', (count: number) => string>>;

export function BitcoinArticleCount({ locale, kind, count }: { locale: SiteLocale; kind: 'basic' | 'topics'; count: number }) {
  return <span data-bitcoin-article-count={count}>{labels[locale][kind](count)}</span>;
}
