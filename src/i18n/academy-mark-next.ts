import type { SiteLocale } from './locales';

export const academyMarkNextLabels = {
  ko: { next: '읽음 표시하고 다음 글', finish: '읽음 표시하고 마치기', skip: '체크 없이 계속 보기', sessionOnly: '현재 탭에서만 읽음 표시가 유지됩니다.' },
  en: { next: 'Mark as read and continue', finish: 'Mark as read and finish', skip: 'Continue without marking', sessionOnly: 'Read marks are kept only in this tab.' },
  'zh-CN': { next: '标为已读并继续', finish: '标为已读并完成', skip: '不标记，继续浏览', sessionOnly: '已读标记仅保存在当前标签页中。' },
  ja: { next: '既読にして次へ', finish: '既読にして終了', skip: '既読にせずに進む', sessionOnly: '既読の記録はこのタブでのみ保持されます。' },
  es: { next: 'Marcar como leído y continuar', finish: 'Marcar como leído y terminar', skip: 'Continuar sin marcar', sessionOnly: 'Las marcas de lectura se conservan solo en esta pestaña.' },
  id: { next: 'Tandai sudah dibaca dan lanjut', finish: 'Tandai sudah dibaca dan selesai', skip: 'Lanjut tanpa menandai', sessionOnly: 'Tanda sudah dibaca hanya tersimpan di tab ini.' },
  vi: { next: 'Đánh dấu đã đọc và tiếp tục', finish: 'Đánh dấu đã đọc và hoàn tất', skip: 'Tiếp tục mà không đánh dấu', sessionOnly: 'Dấu đã đọc chỉ được lưu trong thẻ này.' },
} satisfies Record<SiteLocale, { next: string; finish: string; skip: string; sessionOnly: string }>;
