import type { SiteLocale } from './locales';

type Labels = {
  summary: string; provenance: string; unavailable: string; eligibility: string;
  distribution: string; rewards: string; accountTitle: string; account: string; unverified: string;
};

// A summary of the notice text supplied to OSEY, not a newly located public original.
export const botProvidedNoticeLabels: Record<SiteLocale, Labels> = {
  ko: {
    summary: '제공받은 공지 내용 보기', provenance: '제공받은 공지 문구의 핵심 내용을 정리했습니다. 문구에 적힌 발행자는 ODYSSEY 글로벌 운영부입니다.',
    unavailable: '공개 원문 주소·이미지는 확보하지 못했습니다.',
    eligibility: '이 날짜까지 ODYSSEY 노드 청약을 완료한 모든 사용자', distribution: 'BOT 컴퓨팅 파워 일괄 지급', rewards: 'BOT 컴퓨팅 파워 보상 발생 시작',
    accountTitle: '지급 내역 확인 방법', account: '지급 완료 후 ODYSSEY DAPP에 로그인하여 개인 계정 내 관련 페이지에서 지급 내역과 관련 정보를 확인합니다.',
    unverified: '이 안내는 공지 내용의 요약이며, 개인별 실제 지급을 확인한 것은 아닙니다.',
  },
  en: {
    summary: 'Read the supplied notice summary', provenance: 'This summarizes the notice text supplied to OSEY. The text names ODYSSEY Global Operations as its issuer.',
    unavailable: 'A public original URL or image has not been obtained.',
    eligibility: 'All users who completed an ODYSSEY node subscription by this date', distribution: 'BOT computing power allocated in one batch', rewards: 'BOT computing power rewards begin to accrue',
    accountTitle: 'How to check allocation history', account: 'After allocation is complete, sign in to ODYSSEY DAPP and check the relevant page in your personal account for allocation history and related information.',
    unverified: 'This is a summary of the notice, not verification that any individual account has received an allocation.',
  },
  'zh-CN': {
    summary: '查看所提供公告的摘要', provenance: '这里整理了提供给 OSEY 的公告文字要点。文字中署名的发布方为 ODYSSEY 全球运营部。',
    unavailable: '尚未取得公开原文链接或图片。',
    eligibility: '截至该日期（含）完成 ODYSSEY 节点申购的所有用户', distribution: '统一发放 BOT 算力', rewards: '开始产生 BOT 算力奖励',
    accountTitle: '如何查看发放记录', account: '发放完成后，登录 ODYSSEY DAPP，在个人账户的相关页面查看发放记录及相关信息。',
    unverified: '本说明是公告内容摘要，不代表已核实任何个人账户的实际到账情况。',
  },
  ja: {
    summary: '提供されたお知らせの要約を見る', provenance: 'OSEY に提供されたお知らせの文章から要点をまとめています。文章に記載された発行者は ODYSSEY グローバル運営部です。',
    unavailable: '公開原文の URL・画像は入手できていません。',
    eligibility: 'この日までに ODYSSEY ノードの申込手続きを完了したすべての利用者', distribution: 'BOT 計算力を一括付与', rewards: 'BOT 計算力による報酬の発生開始',
    accountTitle: '付与履歴の確認方法', account: '付与完了後、ODYSSEY DAPP にログインし、個人アカウント内の該当ページで付与履歴と関連情報を確認します。',
    unverified: 'これはお知らせの要約であり、個々のアカウントへの実際の付与を確認したものではありません。',
  },
  es: {
    summary: 'Leer el resumen del aviso facilitado', provenance: 'Este resumen recoge el texto del aviso facilitado a OSEY. El texto atribuye su emisión a Operaciones Globales de ODYSSEY.',
    unavailable: 'No se ha obtenido una URL ni una imagen pública del original.',
    eligibility: 'Todos los usuarios que completaron la suscripción de un nodo ODYSSEY hasta esta fecha inclusive', distribution: 'Asignación de potencia de cómputo BOT en un solo lote', rewards: 'Comienzan a generarse las recompensas de potencia de cómputo BOT',
    accountTitle: 'Cómo consultar el historial de asignaciones', account: 'Una vez completada la asignación, inicia sesión en ODYSSEY DAPP y consulta la página correspondiente de tu cuenta personal para ver el historial y la información relacionada.',
    unverified: 'Este es un resumen del aviso; no verifica que una cuenta individual haya recibido una asignación.',
  },
  id: {
    summary: 'Baca ringkasan pengumuman yang diberikan', provenance: 'Ini merangkum teks pengumuman yang diberikan kepada OSEY. Teks tersebut mencantumkan Operasional Global ODYSSEY sebagai penerbitnya.',
    unavailable: 'URL atau gambar asli yang tersedia untuk publik belum diperoleh.',
    eligibility: 'Semua pengguna yang menyelesaikan pemesanan node ODYSSEY hingga tanggal ini', distribution: 'Daya komputasi BOT dialokasikan sekaligus', rewards: 'Imbalan daya komputasi BOT mulai diperoleh',
    accountTitle: 'Cara memeriksa riwayat alokasi', account: 'Setelah alokasi selesai, masuk ke ODYSSEY DAPP dan periksa halaman terkait dalam akun pribadi untuk melihat riwayat alokasi dan informasi terkait.',
    unverified: 'Ini adalah ringkasan pengumuman, bukan verifikasi bahwa akun tertentu telah menerima alokasi.',
  },
  vi: {
    summary: 'Đọc tóm tắt thông báo được cung cấp', provenance: 'Đây là bản tóm tắt nội dung thông báo được cung cấp cho OSEY. Văn bản ghi đơn vị phát hành là Bộ phận Vận hành Toàn cầu ODYSSEY.',
    unavailable: 'Chưa thu thập được đường dẫn hoặc hình ảnh bản gốc công khai.',
    eligibility: 'Tất cả người dùng hoàn tất đăng ký mua node ODYSSEY đến hết ngày này', distribution: 'Cấp năng lực tính toán BOT trong một đợt', rewards: 'Bắt đầu phát sinh phần thưởng năng lực tính toán BOT',
    accountTitle: 'Cách kiểm tra lịch sử cấp phát', account: 'Sau khi cấp xong, đăng nhập ODYSSEY DAPP và mở trang liên quan trong tài khoản cá nhân để xem lịch sử cấp phát và thông tin liên quan.',
    unverified: 'Đây là bản tóm tắt thông báo, không phải xác nhận rằng một tài khoản cá nhân đã thực nhận phân bổ.',
  },
};
