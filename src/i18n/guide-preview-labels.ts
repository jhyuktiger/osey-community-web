import type { SiteLocale } from './locales.ts';

type Labels = { note: (count: number) => string; all: (count: number) => string; collapse: string };
const labels: Record<SiteLocale, Labels> = {
  ko: { note: count => `추천 순서로 가이드 ${count}개를 먼저 보여드려요.`, all: count => `전체 ${count}개 가이드 보기`, collapse: '추가 자료 접기' },
  en: { note: count => `Showing the first ${count} guides in recommended order.`, all: count => `View all ${count} guides`, collapse: 'Hide additional guides' },
  'zh-CN': { note: count => `先按推荐顺序显示${count}篇指南。`, all: count => `查看全部${count}篇指南`, collapse: '收起更多指南' },
  ja: { note: count => `おすすめ順で最初の${count}件を表示しています。`, all: count => `全${count}件のガイドを見る`, collapse: '追加のガイドを閉じる' },
  es: { note: count => `Se muestran primero ${count} guías en el orden recomendado.`, all: count => `Ver las ${count} guías`, collapse: 'Ocultar guías adicionales' },
  id: { note: count => `Menampilkan ${count} panduan pertama sesuai urutan rekomendasi.`, all: count => `Lihat semua ${count} panduan`, collapse: 'Sembunyikan panduan tambahan' },
  vi: { note: count => `Hiển thị trước ${count} bài hướng dẫn theo thứ tự đề xuất.`, all: count => `Xem tất cả ${count} bài hướng dẫn`, collapse: 'Thu gọn các bài bổ sung' },
};

export function GuidePreviewNote({ locale, count }: { locale: SiteLocale; count: number }) {
  return labels[locale].note(count);
}

export function GuidePreviewMore({ locale, expanded, total }: { locale: SiteLocale; expanded: boolean; total: number }) {
  return expanded ? labels[locale].collapse : labels[locale].all(total);
}
