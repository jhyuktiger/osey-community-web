import type { SiteLocale } from './locales.ts';

type CatalogLabels = { all: (count: number) => string; description: (count: number) => string };
const labels: Record<SiteLocale, CatalogLabels> = {
  ko: {
    all: count => `${count}개 가이드 전체 보기`,
    description: count => `ODYSSEY의 프로젝트, 노드, OneAI, 스테이킹과 계정 이용 안내 ${count}개를 검색하고 학습 단계별로 읽어보세요.`,
  },
  en: {
    all: count => `View ${count === 1 ? '' : 'all '}${count} guide${count === 1 ? '' : 's'}`,
    description: count => `Search ${count} guide${count === 1 ? '' : 's'} on the ODYSSEY project, nodes, OneAI, staking, and accounts, and read ${count === 1 ? 'it' : 'them'} by learning stage.`,
  },
  'zh-CN': {
    all: count => `查看全部${count}篇指南`,
    description: count => `搜索 ODYSSEY 项目、节点、OneAI、质押与账户使用的${count}篇指南，按学习阶段阅读。`,
  },
  ja: {
    all: count => `全${count}ガイドを見る`,
    description: count => `ODYSSEYのプロジェクト・ノード・OneAI・ステーキング・アカウント利用に関する${count}のガイドを検索し、学習段階に合わせてお読みください。`,
  },
  es: {
    all: count => `Ver ${count === 1 ? '' : 'las '}${count} guía${count === 1 ? '' : 's'}`,
    description: count => `Busque ${count === 1 ? '' : 'las '}${count} guía${count === 1 ? '' : 's'} de ODYSSEY sobre el proyecto, nodos, OneAI, staking y cuentas, y ${count === 1 ? 'léala' : 'léalas'} según su etapa de aprendizaje.`,
  },
  id: {
    all: count => `Lihat seluruh ${count} panduan`,
    description: count => `Cari ${count} panduan ODYSSEY tentang proyek, node, OneAI, staking, dan akun, lalu baca sesuai tahap belajar.`,
  },
  vi: {
    all: count => `Xem tất cả ${count} bài hướng dẫn`,
    description: count => `Tìm kiếm ${count} bài hướng dẫn về dự án ODYSSEY, node, OneAI, staking và tài khoản, rồi đọc theo từng giai đoạn học.`,
  },
};

export function guideCatalogLinkLabel(locale: SiteLocale, count: number): string {
  return labels[locale].all(count);
}

export function GuideCatalogLinkLabel({ locale, count }: { locale: SiteLocale; count: number }) {
  return guideCatalogLinkLabel(locale, count);
}

/** The static compiler prefixes this authored route for each language. */
export function guideCatalogDescription(pathname: string, count: number): string {
  const prefix = pathname.split('/')[1];
  const locale = Object.hasOwn(labels, prefix) ? prefix as SiteLocale : 'ko';
  return labels[locale].description(count);
}
