import type { SiteLocale } from './locales';

type BotComputingScheduleLabels = {
  title: string; firstBatchIssuer: string; subscription: string; distributed: string; rewards: string;
  throughPrefix: string; throughSuffix: string; caption: string; fullSchedule: string;
  firstPeriodNote: (date: string) => string;
  accountCheck: string;
  futureCycles: string; qualification: string; source: string; sourceFormat: string; newTab: string;
};

export const botComputingScheduleLabels: Record<SiteLocale, BotComputingScheduleLabels> = {
  ko: {
    title: 'BOT 컴퓨팅 파워 지급 일정', firstBatchIssuer: 'ODYSSEY 글로벌 운영부 공지',
    subscription: '노드 청약 기간', distributed: 'BOT 컴퓨팅 파워 지급일', rewards: 'BOT 보상 시작일',
    throughPrefix: '', throughSuffix: '까지', caption: '2026년 · 1차 이후는 005호 공고의 노드 구매(인정) 기간 기준',
    fullSchedule: '전체 지급 일정 보기',
    firstPeriodNote: date => `${date}까지 노드 청약을 마친 사용자가 1차 지급 대상입니다.`,
    accountCheck: '지급이 끝나면 ODYSSEY DApp에 로그인해 개인 계정에서 BOT 컴퓨팅 파워 지급 내역을 확인할 수 있습니다.',
    futureCycles: '표 이후 집계·지급 주기는 본사 확인 후 안내합니다.',
    qualification: '보상 시작일은 보상이 발생하기 시작하는 날입니다. 현금 지급·출금 일정은 별도로 확인하세요.',
    source: '이전 공고 원문 보기', sourceFormat: 'PNG 이미지', newTab: '새 탭에서 열림',
  },
  en: {
    title: 'BOT computing power allocation schedule', firstBatchIssuer: 'ODYSSEY Global Operations notice',
    subscription: 'Node subscription period', distributed: 'BOT computing power allocation date', rewards: 'BOT rewards start date',
    throughPrefix: 'Through ', throughSuffix: '', caption: '2026 · Later periods follow the node purchase (recognition) dates in notice 005',
    fullSchedule: 'View the full distribution schedule',
    firstPeriodNote: date => `Users who completed their node subscription by ${date} qualify for the first allocation.`,
    accountCheck: 'After allocation, sign in to the ODYSSEY DApp and open your account to check your BOT computing power allocation history.',
    futureCycles: 'Collection and allocation cycles after this table will be announced once confirmed by headquarters.',
    qualification: 'The rewards start date marks when rewards begin to accrue. Check cash payment and withdrawal schedules separately.',
    source: 'View the earlier notice', sourceFormat: 'PNG image', newTab: 'Opens in a new tab',
  },
  'zh-CN': {
    title: 'BOT 算力发放时间表', firstBatchIssuer: 'ODYSSEY 全球运营部公告',
    subscription: '节点申购期间', distributed: 'BOT 算力发放日期', rewards: 'BOT 奖励开始日期',
    throughPrefix: '截至', throughSuffix: '（含）', caption: '2026年 · 后续批次采用第005号公告的节点购买（认定）期间',
    fullSchedule: '查看完整发放时间表',
    firstPeriodNote: date => `截至${date}（含）完成节点申购的用户均属于首批发放对象。`,
    accountCheck: '发放完成后，请登录 ODYSSEY DApp，在个人账户中查看 BOT 算力发放记录。',
    futureCycles: '表中日期之后的汇总及发放周期，将在总部确认后另行通知。',
    qualification: '奖励自所列日期起开始产生。现金支付和提现时间请另行确认。',
    source: '查看此前的公告', sourceFormat: 'PNG 图片', newTab: '在新标签页中打开',
  },
  ja: {
    title: 'BOT 計算力の付与日程', firstBatchIssuer: 'ODYSSEY グローバル運営部のお知らせ',
    subscription: 'ノード申込期間', distributed: 'BOT 計算力の付与日', rewards: 'BOT 報酬の発生開始日',
    throughPrefix: '', throughSuffix: 'まで', caption: '2026年 · 2回目以降は第005号公告のノード購入（認定）期間に基づきます',
    fullSchedule: '付与日程をすべて見る',
    firstPeriodNote: date => `${date}までにノードの申込手続きを完了した利用者が、初回の付与対象です。`,
    accountCheck: '付与完了後、ODYSSEY DApp にログインすると、個人アカウントで BOT 計算力の付与履歴を確認できます。',
    futureCycles: '表以降の集計・付与周期は、本社の確認後にご案内します。',
    qualification: '記載の日付から報酬が発生します。現金の支払日や出金日程は別途ご確認ください。',
    source: '以前の公告の原文を見る', sourceFormat: 'PNG 画像', newTab: '新しいタブで開きます',
  },
  es: {
    title: 'Calendario de asignación de potencia de cómputo BOT', firstBatchIssuer: 'Comunicado de Operaciones Globales de ODYSSEY',
    subscription: 'Periodo de suscripción de nodos', distributed: 'Fecha de asignación de potencia de cómputo BOT', rewards: 'Fecha de inicio de las recompensas BOT',
    throughPrefix: 'Hasta el ', throughSuffix: ' inclusive', caption: '2026 · Los periodos posteriores corresponden a las fechas de compra (reconocimiento) del aviso 005',
    fullSchedule: 'Ver el calendario completo de distribución',
    firstPeriodNote: date => `Quienes completaron la suscripción de un nodo hasta el ${date.replace(' ', ' de ')} inclusive pueden recibir la primera asignación.`,
    accountCheck: 'Una vez completada la asignación, inicia sesión en ODYSSEY DApp y revisa en tu cuenta el historial de asignaciones de potencia de cómputo BOT.',
    futureCycles: 'Los ciclos de registro y asignación posteriores a esta tabla se anunciarán tras la confirmación de la sede central.',
    qualification: 'Las recompensas empiezan a generarse en la fecha indicada. Consulta por separado los calendarios de pago y retiro de efectivo.',
    source: 'Ver el aviso anterior', sourceFormat: 'Imagen PNG', newTab: 'Se abre en una pestaña nueva',
  },
  id: {
    title: 'Jadwal alokasi daya komputasi BOT', firstBatchIssuer: 'Pengumuman Operasional Global ODYSSEY',
    subscription: 'Periode pemesanan node', distributed: 'Tanggal alokasi daya komputasi BOT', rewards: 'Tanggal mulai perolehan imbalan BOT',
    throughPrefix: 'Sampai ', throughSuffix: '', caption: '2026 · Periode berikutnya mengikuti tanggal pembelian (pengakuan) node dalam pengumuman 005',
    fullSchedule: 'Lihat jadwal distribusi lengkap',
    firstPeriodNote: date => `Pengguna yang menyelesaikan pemesanan node hingga ${date} berhak menerima alokasi pertama.`,
    accountCheck: 'Setelah alokasi selesai, masuk ke ODYSSEY DApp dan buka akun Anda untuk melihat riwayat alokasi daya komputasi BOT.',
    futureCycles: 'Siklus pendataan dan alokasi setelah tabel ini akan diumumkan setelah dikonfirmasi oleh kantor pusat.',
    qualification: 'Imbalan mulai diperoleh pada tanggal yang tercantum. Periksa jadwal pembayaran dan penarikan tunai secara terpisah.',
    source: 'Lihat pengumuman sebelumnya', sourceFormat: 'Gambar PNG', newTab: 'Dibuka di tab baru',
  },
  vi: {
    title: 'Lịch cấp năng lực tính toán BOT', firstBatchIssuer: 'Thông báo của Bộ phận Vận hành Toàn cầu ODYSSEY',
    subscription: 'Thời gian đăng ký mua node', distributed: 'Ngày cấp năng lực tính toán BOT', rewards: 'Ngày bắt đầu phát sinh phần thưởng BOT',
    throughPrefix: 'Đến hết ngày ', throughSuffix: '', caption: 'Năm 2026 · Các đợt sau theo thời gian mua (ghi nhận) node trong thông báo số 005',
    fullSchedule: 'Xem toàn bộ lịch phân phối',
    firstPeriodNote: date => `Người hoàn tất đăng ký mua node đến hết ngày ${date} thuộc diện nhận đợt cấp đầu tiên.`,
    accountCheck: 'Sau khi cấp xong, hãy đăng nhập vào ODYSSEY DApp và kiểm tra lịch sử cấp năng lực tính toán BOT trong tài khoản cá nhân.',
    futureCycles: 'Chu kỳ tổng hợp và cấp phát sau bảng này sẽ được thông báo sau khi trụ sở chính xác nhận.',
    qualification: 'Phần thưởng bắt đầu phát sinh vào ngày ghi trong bảng. Hãy kiểm tra riêng lịch thanh toán và rút tiền mặt.',
    source: 'Xem thông báo trước đó', sourceFormat: 'Ảnh PNG', newTab: 'Mở trong thẻ mới',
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
