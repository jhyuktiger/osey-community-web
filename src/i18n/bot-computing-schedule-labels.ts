import type { SiteLocale } from './locales';

type BotComputingScheduleLabels = {
  title: string; published: string; subscription: string; distributed: string; rewards: string;
  throughPrefix: string; throughSuffix: string; caption: string; fullSchedule: string;
  firstPeriodNote: (date: string) => string;
  futureCycles: string; qualification: string; source: string; sourceFormat: string; newTab: string;
};

export const botComputingScheduleLabels: Record<SiteLocale, BotComputingScheduleLabels> = {
  ko: {
    title: 'BOT 연산력 지급 및 수익 배분 일정', published: '공고일',
    subscription: '노드 구매(인정) 기간', distributed: 'BOT 연산력 지급일', rewards: 'BOT 수익 배분 시작일',
    throughPrefix: '', throughSuffix: ' 이전', caption: '2026년 · 공지의 노드 구매(인정) 기간 기준',
    fullSchedule: '전체 지급 일정 보기',
    firstPeriodNote: date => `${date}이 첫 구간에 포함되는지는 본사 확인 중입니다.`,
    futureCycles: '표 이후 집계·지급 주기는 본사 확인 후 안내합니다.',
    qualification: '수익 배분 시작일은 현금 지급·출금일을 뜻하지 않습니다. 지급일과 혜택 비율은 별도로 확인하세요.',
    source: '공고 원문 보기', sourceFormat: 'PNG 이미지', newTab: '새 탭에서 열림',
  },
  en: {
    title: 'BOT computing-power allocation and income distribution schedule', published: 'Published',
    subscription: 'Node purchase (recognition) period', distributed: 'BOT computing-power allocation date', rewards: 'BOT income distribution start date',
    throughPrefix: 'Before ', throughSuffix: '', caption: '2026 · Based on the node purchase (recognition) periods in the notice',
    fullSchedule: 'View the full distribution schedule',
    firstPeriodNote: date => `Whether ${date} is included in the first period is pending confirmation from headquarters.`,
    futureCycles: 'Collection and allocation cycles after this table will be announced once confirmed by headquarters.',
    qualification: 'The income distribution start date is not a cash payment or withdrawal date. Check distribution dates and benefit rates separately.',
    source: 'View the original notice', sourceFormat: 'PNG image', newTab: 'Opens in a new tab',
  },
  'zh-CN': {
    title: 'BOT 算力发放及收益分配时间表', published: '公告日期',
    subscription: '节点购买（认定）期间', distributed: 'BOT 算力发放日期', rewards: 'BOT 收益分配开始日期',
    throughPrefix: '', throughSuffix: '之前', caption: '2026年 · 以公告中的节点购买（认定）期间为准',
    fullSchedule: '查看完整发放时间表',
    firstPeriodNote: date => `${date}是否计入首个期间，仍待总部确认。`,
    futureCycles: '表中日期之后的汇总及发放周期，将在总部确认后另行通知。',
    qualification: '收益分配开始日期不代表现金支付或提现日期。请分别确认发放日期和权益比例。',
    source: '查看公告原文', sourceFormat: 'PNG 图片', newTab: '在新标签页中打开',
  },
  ja: {
    title: 'BOT 計算力の付与・収益分配日程', published: '公告日',
    subscription: 'ノード購入（認定）期間', distributed: 'BOT 計算力付与日', rewards: 'BOT 収益分配開始日',
    throughPrefix: '', throughSuffix: 'より前', caption: '2026年 · 公告のノード購入（認定）期間に基づく',
    fullSchedule: '付与日程をすべて見る',
    firstPeriodNote: date => `${date}が最初の期間に含まれるかどうかは、本社の確認を待っています。`,
    futureCycles: '表以降の集計・付与周期は、本社の確認後にご案内します。',
    qualification: '収益分配開始日は現金の支払日・出金日を意味しません。付与日と特典の比率は別々に確認してください。',
    source: '公告の原文を見る', sourceFormat: 'PNG 画像', newTab: '新しいタブで開きます',
  },
  es: {
    title: 'Calendario de asignación de potencia de cómputo BOT y distribución de ingresos', published: 'Publicado',
    subscription: 'Periodo de compra (reconocimiento) del nodo', distributed: 'Fecha de asignación de potencia de cómputo BOT', rewards: 'Fecha de inicio de la distribución de ingresos BOT',
    throughPrefix: 'Antes del ', throughSuffix: '', caption: '2026 · Según los periodos de compra (reconocimiento) del nodo indicados en el aviso',
    fullSchedule: 'Ver el calendario completo de distribución',
    firstPeriodNote: date => `Si el ${date.replace(' ', ' de ')} está incluido en el primer periodo queda pendiente de confirmación por la sede central.`,
    futureCycles: 'Los ciclos de registro y asignación posteriores a esta tabla se anunciarán tras la confirmación de la sede central.',
    qualification: 'La fecha de inicio de la distribución de ingresos no es una fecha de pago ni de retirada de efectivo. Consulta por separado las fechas de distribución y los porcentajes de beneficios.',
    source: 'Ver el aviso original', sourceFormat: 'Imagen PNG', newTab: 'Se abre en una pestaña nueva',
  },
  id: {
    title: 'Jadwal alokasi daya komputasi BOT dan pembagian pendapatan', published: 'Diumumkan',
    subscription: 'Periode pembelian (pengakuan) node', distributed: 'Tanggal alokasi daya komputasi BOT', rewards: 'Tanggal mulai pembagian pendapatan BOT',
    throughPrefix: 'Sebelum ', throughSuffix: '', caption: '2026 · Berdasarkan periode pembelian (pengakuan) node dalam pengumuman',
    fullSchedule: 'Lihat jadwal distribusi lengkap',
    firstPeriodNote: date => `Apakah ${date} termasuk dalam periode pertama masih menunggu konfirmasi dari kantor pusat.`,
    futureCycles: 'Siklus pendataan dan alokasi setelah tabel ini akan diumumkan setelah dikonfirmasi oleh kantor pusat.',
    qualification: 'Tanggal mulai pembagian pendapatan bukan tanggal pembayaran atau penarikan tunai. Periksa tanggal distribusi dan persentase manfaat secara terpisah.',
    source: 'Lihat pengumuman asli', sourceFormat: 'Gambar PNG', newTab: 'Dibuka di tab baru',
  },
  vi: {
    title: 'Lịch cấp năng lực tính toán BOT và phân chia thu nhập', published: 'Ngày thông báo',
    subscription: 'Thời gian mua (ghi nhận) node', distributed: 'Ngày cấp năng lực tính toán BOT', rewards: 'Ngày bắt đầu phân chia thu nhập BOT',
    throughPrefix: 'Trước ngày ', throughSuffix: '', caption: 'Năm 2026 · Theo thời gian mua (ghi nhận) node trong thông báo',
    fullSchedule: 'Xem toàn bộ lịch phân phối',
    firstPeriodNote: date => `Việc ngày ${date} có được tính vào kỳ đầu tiên hay không đang chờ xác nhận từ trụ sở chính.`,
    futureCycles: 'Chu kỳ tổng hợp và cấp phát sau bảng này sẽ được thông báo sau khi trụ sở chính xác nhận.',
    qualification: 'Ngày bắt đầu phân chia thu nhập không phải ngày thanh toán hay rút tiền mặt. Hãy kiểm tra riêng ngày phân phối và tỷ lệ quyền lợi.',
    source: 'Xem thông báo gốc', sourceFormat: 'Ảnh PNG', newTab: 'Mở trong thẻ mới',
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
