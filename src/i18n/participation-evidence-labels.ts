import type { SiteLocale } from './locales';

type Labels = { applicability: string; pending: string; confirmedAt: string; unconfirmed: string; historicalSource: string };

export const participationEvidenceLabels: Record<SiteLocale, Labels> = {
  ko: { applicability: '현행 적용 대상·시작일', pending: '공식 확인 필요', confirmedAt: '현행 조건 확인일', unconfirmed: '아직 확인되지 않음', historicalSource: '이전에 제공된 자료의 설명' },
  en: { applicability: 'Current scope and start date', pending: 'Official confirmation needed', confirmedAt: 'Current terms confirmed on', unconfirmed: 'Not yet confirmed', historicalSource: 'Explanation in previously supplied materials' },
  'zh-CN': { applicability: '现行适用对象及开始日期', pending: '需官方确认', confirmedAt: '现行条件确认日期', unconfirmed: '尚未确认', historicalSource: '此前提供的资料中的说明' },
  ja: { applicability: '現在の適用対象・開始日', pending: '公式確認が必要', confirmedAt: '現行条件の確認日', unconfirmed: '未確認', historicalSource: '以前に提供された資料の説明' },
  es: { applicability: 'Ámbito y fecha de inicio actuales', pending: 'Requiere confirmación oficial', confirmedAt: 'Fecha de confirmación de las condiciones actuales', unconfirmed: 'Aún sin confirmar', historicalSource: 'Explicación de los materiales facilitados anteriormente' },
  id: { applicability: 'Cakupan dan tanggal mulai saat ini', pending: 'Perlu konfirmasi resmi', confirmedAt: 'Tanggal konfirmasi ketentuan saat ini', unconfirmed: 'Belum dikonfirmasi', historicalSource: 'Penjelasan dalam materi yang diberikan sebelumnya' },
  vi: { applicability: 'Đối tượng và ngày bắt đầu áp dụng hiện tại', pending: 'Cần xác nhận chính thức', confirmedAt: 'Ngày xác nhận điều kiện hiện hành', unconfirmed: 'Chưa được xác nhận', historicalSource: 'Giải thích trong tài liệu đã được cung cấp trước đây' },
};
