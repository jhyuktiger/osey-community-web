import type { SiteLocale } from './locales';

export const searchExpansionLabels: Record<SiteLocale, { more: string; all: string; shown: (shown: number, total: number) => string }> = {
  ko: { more: '결과 더 보기', all: '전체 검색 결과 보기', shown: (shown, total) => `전체 ${total}개 중 ${shown}개 표시` },
  en: { more: 'Show more results', all: 'View all search results', shown: (shown, total) => `Showing ${shown} of ${total} ${total === 1 ? 'result' : 'results'}` },
  'zh-CN': { more: '显示更多结果', all: '查看全部搜索结果', shown: (shown, total) => `共${total}条结果，已显示${shown}条` },
  ja: { more: '検索結果をさらに表示', all: 'すべての検索結果を見る', shown: (shown, total) => `${total}件中${shown}件を表示` },
  es: { more: 'Mostrar más resultados', all: 'Ver todos los resultados', shown: (shown, total) => `Mostrando ${shown} de ${total} ${total === 1 ? 'resultado' : 'resultados'}` },
  id: { more: 'Tampilkan hasil lainnya', all: 'Lihat semua hasil pencarian', shown: (shown, total) => `Menampilkan ${shown} dari ${total} hasil` },
  vi: { more: 'Xem thêm kết quả', all: 'Xem tất cả kết quả tìm kiếm', shown: (shown, total) => `Đang hiển thị ${shown}/${total} kết quả` },
};
