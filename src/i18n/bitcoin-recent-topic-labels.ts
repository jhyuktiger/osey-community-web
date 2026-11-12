import type { SiteLocale } from './locales';

export const bitcoinRecentTopicLabels = {
  ko: { recent: '최근 읽은 심화 글', temporary: '저장 공간을 사용할 수 없어 최근 글은 이 탭에서만 유지됩니다.' },
  en: { recent: 'Recent topic article', temporary: 'Storage is unavailable, so this recent article is kept only in this tab.' },
  'zh-CN': { recent: '最近阅读的进阶文章', temporary: '存储空间不可用，最近阅读的文章仅保留在此标签页中。' },
  ja: { recent: '最近読んだ応用記事', temporary: '保存領域を利用できないため、最近の記事はこのタブでのみ保持されます。' },
  es: { recent: 'Último artículo avanzado', temporary: 'El almacenamiento no está disponible. Este artículo reciente solo se conserva en esta pestaña.' },
  id: { recent: 'Artikel lanjutan terakhir', temporary: 'Penyimpanan tidak tersedia, jadi artikel terakhir ini hanya disimpan di tab ini.' },
  vi: { recent: 'Bài chuyên sâu đọc gần đây', temporary: 'Không thể sử dụng bộ nhớ, nên bài đọc gần đây chỉ được lưu trong thẻ này.' },
} satisfies Record<SiteLocale, { recent: string; temporary: string }>;
