import type { SiteLocale } from './locales';

const usagePrivacyCopy: Record<SiteLocale, string> = {
  ko: '사이트 개선을 위해 방문·학습 및 영상 링크 이용·재생 시작/종료·읽음 표시·문의와 원문 링크 클릭의 익명 일별 횟수만 최대 90일 집계합니다. 문의 내용과 개인 식별 정보는 집계하지 않으며 브라우저의 추적 거부(DNT·GPC)를 존중합니다.',
  en: 'To improve this site, we retain only anonymous daily counts of visits, learning and video choices, playback starts/ends, read marks, and inquiry/source-link clicks for up to 90 days. Inquiry text and personal identifiers are excluded. Browser Do Not Track and Global Privacy Control are respected.',
  'zh-CN': '为改进网站，我们仅汇总访问、学习和视频链接使用、播放开始/结束、已读标记以及咨询和原文链接点击的匿名每日次数，最长保留90天。不汇总咨询内容或个人身份信息，并尊重浏览器的“请勿跟踪”（DNT）和全球隐私控制（GPC）。',
  ja: 'サイト改善のため、訪問・学習と動画リンクの利用・再生開始/終了・既読マーク・問い合わせと原文リンクのクリックを匿名の日別回数として最大90日間集計します。問い合わせ内容や個人を識別する情報は含めず、ブラウザーの追跡拒否（DNT・GPC）を尊重します。',
  es: 'Para mejorar el sitio, conservamos solo recuentos diarios anónimos de visitas, opciones de aprendizaje y vídeo, inicios/finales de reproducción, marcas de lectura y clics en enlaces de consulta y fuentes durante un máximo de 90 días. Se excluyen el texto de las consultas y los identificadores personales. Respetamos DNT y GPC del navegador.',
  id: 'Untuk memperbaiki situs, kami hanya menyimpan jumlah harian anonim untuk kunjungan, pilihan belajar dan video, pemutaran dimulai/berakhir, tanda sudah dibaca, serta klik tautan pertanyaan dan sumber hingga 90 hari. Isi pertanyaan dan pengenal pribadi tidak dihitung. Pilihan DNT dan GPC pada browser dihormati.',
};

export function UsagePrivacyNote({ locale, className }: { locale: SiteLocale; className?: string }) {
  return <p className={className} lang={locale} data-usage-privacy>{usagePrivacyCopy[locale]}</p>;
}
