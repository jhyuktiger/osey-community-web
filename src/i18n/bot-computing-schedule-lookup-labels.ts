import type { SiteLocale } from './locales';

type BotComputingScheduleLookupLabels = {
  title: string;
  date: string;
  hint: string;
  submit: string;
  result: string;
  invalid: string;
  unpublished: string;
};

export const botComputingScheduleLookupLabels: Record<SiteLocale, BotComputingScheduleLookupLabels> = {
  ko: {
    title: '청약일로 일정 찾기',
    date: '노드 청약일',
    hint: 'ODYSSEY에 표시된 청약 날짜를 선택하세요.',
    submit: '일정 확인',
    result: '선택한 날짜가 속한 공지 일정',
    invalid: '청약 날짜를 선택하거나 올바른 날짜로 다시 입력해 주세요.',
    unpublished: '이 날짜에 해당하는 지급 일정이 공지에 없습니다. 다음 공지를 확인하세요.',
  },
  en: {
    title: 'Find the schedule for your subscription date',
    date: 'Node subscription date',
    hint: 'Select the subscription date shown in ODYSSEY.',
    submit: 'Check schedule',
    result: 'Published schedule for the selected date',
    invalid: 'Select your subscription date or enter a valid date.',
    unpublished: 'The notice does not list an allocation schedule for this date. Check the next notice.',
  },
  'zh-CN': {
    title: '按申购日期查询时间表',
    date: '节点申购日期',
    hint: '请选择ODYSSEY中显示的申购日期。',
    submit: '查看时间表',
    result: '所选日期对应的公告时间表',
    invalid: '请选择申购日期或输入有效日期。',
    unpublished: '公告未列出此日期对应的发放时间，请查看后续公告。',
  },
  ja: {
    title: '申込日から日程を調べる',
    date: 'ノードの申込日',
    hint: 'ODYSSEYに表示されている申込日を選んでください。',
    submit: '日程を確認',
    result: '選択した日付に対応する公告の日程',
    invalid: '申込日を選ぶか、有効な日付を入力してください。',
    unpublished: 'この日付に対応する付与日程は公告に記載されていません。次のお知らせをご確認ください。',
  },
  es: {
    title: 'Buscar el calendario por fecha de suscripción',
    date: 'Fecha de suscripción del nodo',
    hint: 'Selecciona la fecha de suscripción que aparece en ODYSSEY.',
    submit: 'Consultar calendario',
    result: 'Calendario publicado para la fecha seleccionada',
    invalid: 'Selecciona tu fecha de suscripción o introduce una fecha válida.',
    unpublished: 'El aviso no incluye un calendario de asignación para esta fecha. Consulta el próximo aviso.',
  },
  id: {
    title: 'Cari jadwal berdasarkan tanggal pemesanan',
    date: 'Tanggal pemesanan node',
    hint: 'Pilih tanggal pemesanan yang tertera di ODYSSEY.',
    submit: 'Periksa jadwal',
    result: 'Jadwal yang diumumkan untuk tanggal pilihan',
    invalid: 'Pilih tanggal pemesanan atau masukkan tanggal yang valid.',
    unpublished: 'Pengumuman belum mencantumkan jadwal alokasi untuk tanggal ini. Periksa pengumuman berikutnya.',
  },
  vi: {
    title: 'Tìm lịch theo ngày đăng ký',
    date: 'Ngày đăng ký mua node',
    hint: 'Chọn ngày đăng ký hiển thị trong ODYSSEY.',
    submit: 'Xem lịch',
    result: 'Lịch trong thông báo ứng với ngày đã chọn',
    invalid: 'Hãy chọn ngày đăng ký hoặc nhập một ngày hợp lệ.',
    unpublished: 'Thông báo chưa có lịch cấp ứng với ngày này. Hãy xem thông báo tiếp theo.',
  },
};
