import type { SiteLocale } from './locales';
import type { SiteHelpVideoKind } from './site-help-video-media';

type CurrentGuideKind = 'source-check' | 'staking-period';
type CurrentGuide = {
  title: string;
  description: string;
  steps: readonly { title: string; description: string }[];
  href: string;
  action: string;
  warning: string;
};
type CurrentGuideLabels = {
  summary: string; archive: string; archiveTitle: string; back: string;
  previous: string; next: string; libraryDescription: string;
};

export const siteHelpCurrentGuideLabels: Record<SiteLocale, CurrentGuideLabels> = {
  ko: { summary: '현재 화면 안내 · 3단계', archive: '이전 화면 영상 보기', archiveTitle: '이전 화면 영상', back: '현재 화면 안내로 돌아가기', previous: '이전 안내', next: '다음 안내', libraryDescription: '현재 화면 안내와 언어별 이용 영상을 주제별로 모았습니다.' },
  en: { summary: 'Current screen guide · 3 steps', archive: 'Watch the previous-screen video', archiveTitle: 'Previous-screen video', back: 'Back to the current screen guide', previous: 'Previous guide', next: 'Next guide', libraryDescription: 'Browse current screen guides and videos in each language by topic.' },
  'zh-CN': { summary: '当前界面指南 · 3步', archive: '观看旧版界面视频', archiveTitle: '旧版界面视频', back: '返回当前界面指南', previous: '上一个指南', next: '下一个指南', libraryDescription: '按主题查看当前界面指南及各语言使用视频。' },
  ja: { summary: '現在の画面ガイド・3ステップ', archive: '以前の画面の動画を見る', archiveTitle: '以前の画面の動画', back: '現在の画面ガイドに戻る', previous: '前のガイド', next: '次のガイド', libraryDescription: '現在の画面ガイドと各言語の使い方動画をテーマ別にまとめています。' },
  es: { summary: 'Guía de la pantalla actual · 3 pasos', archive: 'Ver el vídeo de la pantalla anterior', archiveTitle: 'Vídeo de la pantalla anterior', back: 'Volver a la guía de la pantalla actual', previous: 'Guía anterior', next: 'Siguiente guía', libraryDescription: 'Consulta por tema las guías de la pantalla actual y los vídeos en cada idioma.' },
  id: { summary: 'Panduan tampilan saat ini · 3 langkah', archive: 'Tonton video tampilan lama', archiveTitle: 'Video tampilan lama', back: 'Kembali ke panduan tampilan saat ini', previous: 'Panduan sebelumnya', next: 'Panduan berikutnya', libraryDescription: 'Temukan panduan tampilan saat ini dan video berbagai bahasa berdasarkan topik.' },
  vi: { summary: 'Hướng dẫn giao diện hiện tại · 3 bước', archive: 'Xem video giao diện cũ', archiveTitle: 'Video giao diện cũ', back: 'Về hướng dẫn giao diện hiện tại', previous: 'Hướng dẫn trước', next: 'Hướng dẫn tiếp theo', libraryDescription: 'Xem hướng dẫn giao diện hiện tại và video từng ngôn ngữ theo chủ đề.' },
};

// These two recordings describe retired controls. Keep the original media as
// an explicit reference, and make the current written steps the first view.
const currentGuides: Record<SiteLocale, Record<CurrentGuideKind, Omit<CurrentGuide, 'href'>>> = {
  ko: {
    'source-check': {
      title: '출처와 원문 확인하기', description: '자료 상세 글에서 설명의 근거를 확인하세요.',
      steps: [
        { title: '자료 상세 글 열기', description: '자료실에서 필요한 가이드를 골라 본문을 읽으세요.' },
        { title: '출처와 확인 상태 보기', description: '글 아래에서 문서명과 인용 쪽수, 자료 기준일을 확인하세요.' },
        { title: '공개 원문과 비공개 PDF 구분하기', description: '공개된 공지 이미지는 원문 링크로 볼 수 있습니다. V5 발표자료·계정 가이드·본사 Q&A의 PDF는 비공개이며 다운로드를 제공하지 않습니다.' },
      ],
      action: '자료 출처 안내 읽기', warning: '이 영상은 이전 화면입니다. 영상 속 PDF 열기 버튼은 현재 제공하지 않습니다. 출처 확인은 현재 글 안내를 따라주세요.',
    },
    'staking-period': {
      title: '스테이킹 기간 비교 방법', description: '현재 화면에서 기간을 고르고 자료상 기준을 비교하세요.',
      steps: [
        { title: '기간 고르기', description: '자유형·360일·540일·720일 중 하나를 선택하세요. 30일·90일·180일은 신규 선택에서 제외됐습니다.' },
        { title: '선택한 조건 읽기', description: '선택한 기간의 배수와 설명을 확인하세요. 배수만으로 실제 지급 수량이나 현금 수익을 계산할 수 없습니다.' },
        { title: '신청 전 조건 확인하기', description: '적용 M, 시작일·만기 처리, 중도 해제·출금 조건은 공식 안내에서 확인하세요. 이 화면은 예치를 신청하는 기능이 아닙니다.' },
      ],
      action: '현재 기간별 조건 보기', warning: '이 영상은 변경 전 다섯 가지 옵션을 설명합니다. 현재는 자유형·360일·540일·720일을 비교할 수 있습니다. 최신 조건은 현재 글 안내를 따라주세요.',
    },
  },
  en: {
    'source-check': {
      title: 'Check sources and originals', description: 'Check the evidence behind each explanation in the detailed guide.',
      steps: [
        { title: 'Open a detailed guide', description: 'Choose the guide you need in the library and read its text.' },
        { title: 'Check the source and verification status', description: 'Below the article, check the document name, cited pages and source date.' },
        { title: 'Distinguish public originals from private PDFs', description: 'Public notice images can be opened through their original links. The V5 presentation, account guide and headquarters Q&A PDFs are private and cannot be downloaded here.' },
      ],
      action: 'Read the source guide', warning: 'This video shows a previous screen. Its PDF-opening button is no longer available. Follow the current written guide to check sources.',
    },
    'staking-period': {
      title: 'Compare staking periods', description: 'Choose a period on the current screen and compare the documented terms.',
      steps: [
        { title: 'Choose a period', description: 'Select Flexible, 360, 540 or 720 days. The 30-, 90- and 180-day options are no longer available for new selections.' },
        { title: 'Read the selected terms', description: 'Check the multiplier and explanation for your selection. A multiplier alone cannot determine an actual payout or cash return.' },
        { title: 'Check conditions before applying', description: 'Check the applicable M, start date, maturity handling, early release and withdrawal conditions in official guidance. This screen does not submit a deposit.' },
      ],
      action: 'View current period terms', warning: 'This video describes the previous five options. The current screen compares Flexible, 360, 540 and 720 days. Follow the current written guide for the latest terms.',
    },
  },
  'zh-CN': {
    'source-check': {
      title: '核对来源与原文', description: '在详细指南中核对说明的依据。',
      steps: [
        { title: '打开详细指南', description: '在资料库中选择所需指南并阅读正文。' },
        { title: '查看来源与核实状态', description: '在文章下方核对文件名称、引用页码和资料基准日期。' },
        { title: '区分公开原文与非公开PDF', description: '公开公告图片可通过原文链接查看。V5演示资料、账户指南及总部问答PDF不公开，本网站不提供下载。' },
      ],
      action: '阅读资料来源指南', warning: '此视频展示旧版界面。视频中的PDF打开按钮目前不再提供。请按当前文字指南核对来源。',
    },
    'staking-period': {
      title: '比较质押期限', description: '在当前界面选择期限，比较资料中的条件。',
      steps: [
        { title: '选择期限', description: '选择活期、360天、540天或720天。30天、90天和180天选项已不再供新选择。' },
        { title: '阅读所选条件', description: '查看所选期限的倍数及说明。仅凭倍数无法计算实际发放数量或现金收益。' },
        { title: '申请前核实条件', description: '请在官方说明中核实适用M、起始日、到期处理、提前解除及提现条件。此界面不办理存入申请。' },
      ],
      action: '查看当前各期限条件', warning: '此视频介绍变更前的五种选项。当前可比较活期、360天、540天和720天。最新条件请以当前文字指南为准。',
    },
  },
  ja: {
    'source-check': {
      title: '出典と原文を確認する', description: '詳しいガイドで説明の根拠を確認します。',
      steps: [
        { title: '詳しいガイドを開く', description: '資料一覧から必要なガイドを選び、本文を読みます。' },
        { title: '出典と確認状況を見る', description: '記事の下部で文書名、引用ページ、資料の基準日を確認します。' },
        { title: '公開原文と非公開PDFを区別する', description: '公開された告知画像は原文リンクから見られます。V5発表資料、アカウントガイド、本社Q&AのPDFは非公開で、ダウンロードは提供していません。' },
      ],
      action: '資料の出典ガイドを読む', warning: 'この動画は以前の画面です。動画内のPDFを開くボタンは現在提供していません。出典は現在の文章ガイドに沿って確認してください。',
    },
    'staking-period': {
      title: 'ステーキング期間を比較する', description: '現在の画面で期間を選び、資料上の条件を比較します。',
      steps: [
        { title: '期間を選ぶ', description: '自由型・360日・540日・720日から選びます。30日・90日・180日は新規選択の対象外です。' },
        { title: '選んだ条件を読む', description: '選択した期間の倍率と説明を確認します。倍率だけでは実際の支給数量や現金収益を計算できません。' },
        { title: '申請前に条件を確認する', description: '適用M、開始日、満期時の処理、途中解除・出金条件は公式案内で確認してください。この画面では預入申請は行いません。' },
      ],
      action: '現在の期間別条件を見る', warning: 'この動画は変更前の5つの選択肢を説明しています。現在は自由型・360日・540日・720日を比較できます。最新条件は現在の文章ガイドをご覧ください。',
    },
  },
  es: {
    'source-check': {
      title: 'Comprobar fuentes y originales', description: 'Comprueba las fuentes de cada explicación en la guía detallada.',
      steps: [
        { title: 'Abrir una guía detallada', description: 'Elige la guía que necesites en la biblioteca y lee su contenido.' },
        { title: 'Consultar la fuente y su estado de verificación', description: 'Debajo del artículo, consulta el nombre del documento, las páginas citadas y la fecha de referencia.' },
        { title: 'Distinguir originales públicos y PDF privados', description: 'Las imágenes de avisos públicos se abren desde sus enlaces originales. Los PDF de la presentación V5, la guía de cuenta y las preguntas de la sede son privados y no se descargan aquí.' },
      ],
      action: 'Leer la guía de fuentes', warning: 'Este vídeo muestra una pantalla anterior. El botón para abrir PDF ya no está disponible. Sigue la guía escrita actual para comprobar las fuentes.',
    },
    'staking-period': {
      title: 'Comparar periodos de staking', description: 'Elige un periodo en la pantalla actual y compara las condiciones documentadas.',
      steps: [
        { title: 'Elegir un periodo', description: 'Selecciona flexible, 360, 540 o 720 días. Las opciones de 30, 90 y 180 días ya no están disponibles para nuevas selecciones.' },
        { title: 'Leer las condiciones elegidas', description: 'Consulta el multiplicador y su explicación. Un multiplicador por sí solo no permite calcular pagos reales ni rentabilidad en efectivo.' },
        { title: 'Comprobar las condiciones antes de solicitar', description: 'Confirma M, fecha de inicio, vencimiento, cancelación anticipada y retiros en la información oficial. Esta pantalla no tramita depósitos.' },
      ],
      action: 'Ver las condiciones actuales', warning: 'Este vídeo describe las cinco opciones anteriores. La pantalla actual compara flexible, 360, 540 y 720 días. Consulta la guía escrita actual para conocer las condiciones vigentes.',
    },
  },
  id: {
    'source-check': {
      title: 'Periksa sumber dan dokumen asli', description: 'Periksa dasar setiap penjelasan dalam panduan lengkap.',
      steps: [
        { title: 'Buka panduan lengkap', description: 'Pilih panduan yang diperlukan di perpustakaan dan baca isinya.' },
        { title: 'Periksa sumber dan status verifikasi', description: 'Di bawah artikel, periksa nama dokumen, halaman yang dikutip, dan tanggal acuan sumber.' },
        { title: 'Bedakan sumber publik dan PDF privat', description: 'Gambar pengumuman publik dapat dibuka melalui tautan aslinya. PDF presentasi V5, panduan akun, dan tanya jawab kantor pusat bersifat privat dan tidak tersedia untuk diunduh di sini.' },
      ],
      action: 'Baca panduan sumber', warning: 'Video ini menampilkan tampilan lama. Tombol membuka PDF dalam video sudah tidak tersedia. Ikuti panduan tertulis saat ini untuk memeriksa sumber.',
    },
    'staking-period': {
      title: 'Bandingkan periode staking', description: 'Pilih periode pada tampilan saat ini dan bandingkan ketentuan dalam dokumen.',
      steps: [
        { title: 'Pilih periode', description: 'Pilih Fleksibel, 360, 540, atau 720 hari. Opsi 30, 90, dan 180 hari tidak lagi tersedia untuk pilihan baru.' },
        { title: 'Baca ketentuan pilihan', description: 'Periksa pengali dan penjelasannya. Pengali saja tidak cukup untuk menghitung pembayaran aktual atau imbal hasil tunai.' },
        { title: 'Periksa ketentuan sebelum mengajukan', description: 'Periksa M yang berlaku, tanggal mulai, penanganan jatuh tempo, pencairan awal, dan penarikan melalui panduan resmi. Tampilan ini tidak mengajukan setoran.' },
      ],
      action: 'Lihat ketentuan periode saat ini', warning: 'Video ini menjelaskan lima opsi lama. Tampilan saat ini membandingkan Fleksibel, 360, 540, dan 720 hari. Ikuti panduan tertulis saat ini untuk ketentuan terbaru.',
    },
  },
  vi: {
    'source-check': {
      title: 'Kiểm tra nguồn và bản gốc', description: 'Kiểm tra căn cứ của từng phần giải thích trong bài hướng dẫn chi tiết.',
      steps: [
        { title: 'Mở hướng dẫn chi tiết', description: 'Chọn hướng dẫn cần tìm trong thư viện và đọc nội dung.' },
        { title: 'Xem nguồn và trạng thái xác minh', description: 'Dưới bài viết, kiểm tra tên tài liệu, trang được trích dẫn và ngày tham chiếu của nguồn.' },
        { title: 'Phân biệt bản gốc công khai và PDF không công khai', description: 'Có thể xem ảnh thông báo công khai qua liên kết bản gốc. PDF thuyết trình V5, hướng dẫn tài khoản và hỏi đáp trụ sở không công khai, không cung cấp tải xuống tại đây.' },
      ],
      action: 'Đọc hướng dẫn về nguồn tài liệu', warning: 'Video này dùng giao diện cũ. Nút mở PDF trong video hiện không còn được cung cấp. Hãy theo hướng dẫn bằng chữ hiện tại để kiểm tra nguồn.',
    },
    'staking-period': {
      title: 'So sánh kỳ hạn staking', description: 'Chọn kỳ hạn trên giao diện hiện tại và so sánh điều kiện trong tài liệu.',
      steps: [
        { title: 'Chọn kỳ hạn', description: 'Chọn linh hoạt, 360, 540 hoặc 720 ngày. Các kỳ hạn 30, 90 và 180 ngày không còn dành cho lựa chọn mới.' },
        { title: 'Đọc điều kiện đã chọn', description: 'Xem hệ số và phần giải thích của kỳ hạn. Chỉ dựa vào hệ số không thể tính lượng chi trả thực tế hay lợi nhuận tiền mặt.' },
        { title: 'Kiểm tra điều kiện trước khi đăng ký', description: 'Kiểm tra M áp dụng, ngày bắt đầu, xử lý đáo hạn, mở khóa sớm và rút tiền qua hướng dẫn chính thức. Giao diện này không thực hiện yêu cầu gửi tài sản.' },
      ],
      action: 'Xem điều kiện kỳ hạn hiện tại', warning: 'Video này giải thích năm lựa chọn trước đây. Giao diện hiện tại so sánh linh hoạt, 360, 540 và 720 ngày. Hãy đọc hướng dẫn bằng chữ hiện tại để biết điều kiện mới nhất.',
    },
  },
};

export function getSiteHelpCurrentGuide(kind: SiteHelpVideoKind, locale: SiteLocale): CurrentGuide | undefined {
  if (kind !== 'source-check' && kind !== 'staking-period') return undefined;
  return { ...currentGuides[locale][kind], href: kind === 'source-check' ? '/guides/reading-sources#section-1' : '/staking#staking-selection-title' };
}
