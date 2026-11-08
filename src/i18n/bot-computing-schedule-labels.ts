import type { SiteLocale } from './locales';

type BotComputingScheduleLabels = {
  title: string; published: string; subscription: string; distributed: string; rewards: string;
  throughPrefix: string; throughSuffix: string; caption: string; fullSchedule: string;
  futureCycles: string; qualification: string; source: string; sourceFormat: string; newTab: string;
};

export const botComputingScheduleLabels: Record<SiteLocale, BotComputingScheduleLabels> = {
  ko: {
    title: 'BOT 컴퓨팅 파워 지급 일정', published: '공고일',
    subscription: '노드 청약 기간', distributed: 'BOT 컴퓨팅 파워 지급', rewards: 'BOT 보상 발생 시작',
    throughPrefix: '', throughSuffix: '까지', caption: '2026년 · 노드 청약일별 BOT 컴퓨팅 파워 일정 · 청약 시작일과 마감일 포함',
    fullSchedule: '전체 지급 일정 보기',
    futureCycles: '이후에는 5일 단위로 청약을 모아 다음 날 일괄 지급하고, 지급 다음 날부터 보상이 발생한다고 안내합니다.',
    qualification: '보상 시작일은 현금 지급·출금일을 뜻하지 않습니다. 지급 일정과 혜택 비율은 별도로 확인하세요.',
    source: '공고 원문 보기', sourceFormat: 'JPEG 이미지', newTab: '새 탭에서 열림',
  },
  en: {
    title: 'BOT computing-power distribution schedule', published: 'Published',
    subscription: 'Node subscription period', distributed: 'BOT computing power distributed', rewards: 'Rewards begin',
    throughPrefix: 'Through ', throughSuffix: '', caption: '2026 · BOT computing-power schedule by node subscription date · Period start and end dates included',
    fullSchedule: 'View the full distribution schedule',
    futureCycles: 'The notice says subsequent subscriptions are grouped into five-day cycles, with bulk distribution the next day and rewards beginning the day after distribution.',
    qualification: 'The rewards start date is not a cash payment or withdrawal date. Check distribution dates and benefit rates separately.',
    source: 'View the original notice', sourceFormat: 'JPEG image', newTab: 'Opens in a new tab',
  },
  'zh-CN': {
    title: 'BOT 算力发放时间表', published: '公告日期',
    subscription: '节点认购期间', distributed: 'BOT 算力发放', rewards: '开始产生 BOT 奖励',
    throughPrefix: '截至', throughSuffix: '（含当日）', caption: '2026年 · 按节点认购日期划分的 BOT 算力时间表 · 含认购起止日',
    fullSchedule: '查看完整发放时间表',
    futureCycles: '公告说明，此后每5天汇总认购，次日统一发放，并从发放后的下一天开始产生奖励。',
    qualification: '奖励开始日期不代表现金支付或提现日期。请分别确认发放时间和权益比例。',
    source: '查看公告原文', sourceFormat: 'JPEG 图片', newTab: '在新标签页中打开',
  },
  ja: {
    title: 'BOT コンピューティングパワー付与日程', published: '公告日',
    subscription: 'ノード申込期間', distributed: 'BOT コンピューティングパワー付与', rewards: 'BOT 報酬発生開始',
    throughPrefix: '', throughSuffix: 'まで（当日を含む）', caption: '2026年 · ノード申込日別の BOT コンピューティングパワー日程 · 申込開始日と締切日を含む',
    fullSchedule: '付与日程をすべて見る',
    futureCycles: '公告では、その後は5日単位で申込をまとめ、翌日に一括付与し、付与の翌日から報酬が発生すると案内しています。',
    qualification: '報酬開始日は現金の支払日・出金日を意味しません。付与日程と特典の比率は別々に確認してください。',
    source: '公告の原文を見る', sourceFormat: 'JPEG 画像', newTab: '新しいタブで開きます',
  },
  es: {
    title: 'Calendario de distribución de potencia de cómputo BOT', published: 'Publicado',
    subscription: 'Periodo de suscripción al nodo', distributed: 'Distribución de potencia de cómputo BOT', rewards: 'Inicio de las recompensas',
    throughPrefix: 'Hasta el ', throughSuffix: ' inclusive', caption: '2026 · Calendario de potencia de cómputo BOT según la fecha de suscripción al nodo · Fechas de inicio y fin incluidas',
    fullSchedule: 'Ver el calendario completo de distribución',
    futureCycles: 'El aviso indica que las suscripciones posteriores se agrupan en ciclos de cinco días, con distribución conjunta al día siguiente e inicio de las recompensas un día después de la distribución.',
    qualification: 'La fecha de inicio de las recompensas no es una fecha de pago ni de retirada de efectivo. Consulta por separado las fechas de distribución y los porcentajes de beneficios.',
    source: 'Ver el aviso original', sourceFormat: 'Imagen JPEG', newTab: 'Se abre en una pestaña nueva',
  },
  id: {
    title: 'Jadwal distribusi daya komputasi BOT', published: 'Diumumkan',
    subscription: 'Periode langganan node', distributed: 'Distribusi daya komputasi BOT', rewards: 'Imbalan mulai diperoleh',
    throughPrefix: 'Hingga ', throughSuffix: ' (termasuk tanggal tersebut)', caption: '2026 · Jadwal daya komputasi BOT berdasarkan tanggal langganan node · Termasuk tanggal awal dan akhir periode',
    fullSchedule: 'Lihat jadwal distribusi lengkap',
    futureCycles: 'Pengumuman menyatakan bahwa langganan berikutnya dikumpulkan dalam siklus lima hari, didistribusikan sekaligus pada hari berikutnya, dan mulai menghasilkan imbalan sehari setelah distribusi.',
    qualification: 'Tanggal mulai imbalan bukan tanggal pembayaran atau penarikan tunai. Periksa jadwal distribusi dan persentase manfaat secara terpisah.',
    source: 'Lihat pengumuman asli', sourceFormat: 'Gambar JPEG', newTab: 'Dibuka di tab baru',
  },
  vi: {
    title: 'Lịch phân phối năng lực tính toán BOT', published: 'Ngày thông báo',
    subscription: 'Thời gian đăng ký node', distributed: 'Phân phối năng lực tính toán BOT', rewards: 'Bắt đầu phát sinh phần thưởng',
    throughPrefix: 'Đến hết ngày ', throughSuffix: '', caption: 'Năm 2026 · Lịch năng lực tính toán BOT theo ngày đăng ký node · Bao gồm ngày bắt đầu và kết thúc',
    fullSchedule: 'Xem toàn bộ lịch phân phối',
    futureCycles: 'Thông báo nêu rằng các đăng ký tiếp theo được gom theo chu kỳ năm ngày, phân phối đồng loạt vào ngày kế tiếp và bắt đầu phát sinh phần thưởng từ ngày sau khi phân phối.',
    qualification: 'Ngày bắt đầu phát sinh phần thưởng không phải ngày thanh toán hay rút tiền mặt. Hãy kiểm tra riêng lịch phân phối và tỷ lệ quyền lợi.',
    source: 'Xem thông báo gốc', sourceFormat: 'Ảnh JPEG', newTab: 'Mở trong thẻ mới',
  },
};

const months: Record<'en' | 'es' | 'id', readonly string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'],
  id: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
};

// Format the supplied calendar date without calculating new schedule dates.
export function formatBotScheduleDate(value: string, locale: SiteLocale): string {
  const [, month, day] = value.split('-').map(Number);
  if (locale === 'ko') return `${month}월 ${day}일`;
  if (locale === 'zh-CN') return `${month}月${day}日`;
  if (locale === 'ja') return `${month}月${day}日`;
  if (locale === 'vi') return `${day}/${month}`;
  if (locale === 'en') return `${months.en[month - 1]} ${day}`;
  return `${day} ${months[locale][month - 1]}`;
}
