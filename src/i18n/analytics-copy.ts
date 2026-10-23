import type { SiteLocale } from './locales';

type AnalyticsCopy = {
  title: string; intro: string; preferenceTitle: string; preferenceNote: string;
  enable: string; disable: string; enabled: string; disabled: string; loading: string;
  signal: string; unavailable: string; saveFailed: string; noScript: string;
  measurementTitle: string; measurement: string; google: string; completion: string;
  exclusionsTitle: string; exclusions: string; anonymousTitle: string; anonymous: string;
  privacyLink: string; footerLink: string; footerSummary: string; footerNote: string;
};

// Shared, complete copy is also used by server-rendered pages and footer links.
export const analyticsCopy: Record<SiteLocale, AnalyticsCopy> = {
  ko: {
    title: '분석 설정', intro: '공개 학습 페이지와 Academy 영상을 개선하기 위해 방문 경로와 재생 신호를 확인합니다.',
    preferenceTitle: '이 브라우저의 Google Analytics', preferenceNote: '이 선택은 이 브라우저에 저장되며 언제든 변경할 수 있습니다. 브라우저의 추적 거부(DNT·GPC)가 우선 적용됩니다.',
    enable: 'Google Analytics 사용', disable: 'Google Analytics 끄기', enabled: '사용 중', disabled: '꺼짐', loading: '설정 확인 중…',
    signal: '브라우저의 추적 거부가 적용되어 있습니다.', unavailable: '설정을 읽거나 저장할 수 없어 Google Analytics를 사용하지 않습니다.', saveFailed: '선택을 저장하지 못했습니다. Google Analytics는 꺼진 상태로 유지됩니다.',
    noScript: '설정을 변경하려면 JavaScript가 필요합니다. 브라우저의 추적 거부(DNT·GPC)로 선택적 분석을 차단할 수도 있습니다.',
    measurementTitle: '방문 경로와 영상 재생', measurement: 'Google Analytics 4(GA4)로 허용된 공개 페이지의 유입 경로·조회와 Academy 영상의 실제 재생 시작·종료를 측정합니다.',
    google: 'Google은 쿠키와 기기 식별자, 브라우저 정보, 대략적인 지역을 처리할 수 있습니다. 분석 쿠키의 만료 기간은 최대 1년이며 광고 개인화와 Google 신호 데이터는 사용하지 않습니다.',
    completion: '영상 종료는 플레이어가 끝에 도달했다는 뜻입니다. 건너뛰기 후에도 발생할 수 있으므로 전체 영상을 시청했다는 의미는 아닙니다.',
    exclusionsTitle: '분석에 보내지 않는 정보', exclusions: '이름·이메일·문의 내용·금융 입력값·검색어는 보내지 않습니다. 페이지 주소의 쿼리와 해시를 제외하고 검증된 캠페인 값만 사용합니다. 노드·스테이킹·지원·대시보드·검색·분석 설정 페이지에서는 GA4를 수집하지 않습니다.',
    anonymousTitle: '사이트 자체의 익명 집계', anonymous: '사이트는 별도로 방문·학습 및 영상 링크 이용·재생 시작/종료·읽음 표시·문의와 원문 링크 클릭의 익명 일별 횟수를 최대 90일 집계합니다. 이 집계에는 문의 내용과 개인 식별자가 없습니다. 위 선택은 GA4에만 적용되며, 브라우저의 DNT·GPC는 두 집계를 모두 중지합니다.',
    footerSummary: '익명 집계와 Google Analytics 4를 이용합니다.',
    privacyLink: 'Google 개인정보처리방침', footerLink: '분석 안내·설정', footerNote: '사이트 자체 익명 일별 집계(최대 90일)와 Google Analytics 4를 이용합니다. GA4는 쿠키·기기 식별자로 공개 학습 페이지 유입과 영상 재생을 측정하며 설정에서 끌 수 있습니다. 브라우저의 추적 거부(DNT·GPC)를 존중합니다.',
  },
  en: {
    title: 'Analytics settings', intro: 'We measure traffic sources and playback signals to improve public learning pages and Academy videos.',
    preferenceTitle: 'Google Analytics in this browser', preferenceNote: 'This choice is saved in this browser and can be changed at any time. Browser Do Not Track (DNT) and Global Privacy Control (GPC) take priority.',
    enable: 'Enable Google Analytics', disable: 'Turn off Google Analytics', enabled: 'Enabled', disabled: 'Off', loading: 'Checking settings…',
    signal: 'Your browser’s tracking opt-out is active.', unavailable: 'Google Analytics stays off because your preference cannot be read or saved.', saveFailed: 'Your choice could not be saved. Google Analytics remains off.',
    noScript: 'JavaScript is needed to change this preference. Browser DNT or GPC can also block optional analytics.',
    measurementTitle: 'Traffic sources and video playback', measurement: 'Google Analytics 4 (GA4) measures traffic sources and views on allowed public pages, plus actual Academy video playback starts and ends.',
    google: 'Google may process cookies, device identifiers, browser information, and an approximate region. Analytics cookies expire within one year. Advertising personalization and Google signals are disabled.',
    completion: 'A video end means the player reached its end. Seeking can trigger this too, so it does not prove the entire video was watched.',
    exclusionsTitle: 'Information excluded from analytics', exclusions: 'We do not send names, emails, inquiry text, financial inputs, or search terms. Page URLs exclude queries and fragments; only validated campaign values are used. GA4 is not collected on nodes, staking, support, dashboard, search, or analytics settings pages.',
    anonymousTitle: 'The site’s own anonymous counts', anonymous: 'Separately, the site retains anonymous daily counts of visits, learning and video-link choices, playback starts/ends, read marks, and inquiry/source-link clicks for up to 90 days. These counts contain no inquiry text or personal identifiers. The choice above applies only to GA4; browser DNT and GPC stop both types of measurement.',
    footerSummary: 'We use anonymous site counts and Google Analytics 4.',
    privacyLink: 'Google Privacy Policy', footerLink: 'Analytics notice and settings', footerNote: 'We use anonymous daily site counts (up to 90 days) and Google Analytics 4. GA4 uses cookies and device identifiers to measure public learning-page traffic and video playback; you can turn it off in settings. Browser DNT and GPC are respected.',
  },
  'zh-CN': {
    title: '分析设置', intro: '我们通过访问来源和播放信号改进公开学习页面与 Academy 视频。',
    preferenceTitle: '此浏览器中的 Google Analytics', preferenceNote: '此选择保存在当前浏览器中，可随时更改。浏览器的“请勿跟踪”（DNT）和全球隐私控制（GPC）优先适用。',
    enable: '启用 Google Analytics', disable: '关闭 Google Analytics', enabled: '已启用', disabled: '已关闭', loading: '正在检查设置…',
    signal: '浏览器的拒绝跟踪设置已生效。', unavailable: '由于无法读取或保存偏好设置，Google Analytics 保持关闭。', saveFailed: '无法保存您的选择。Google Analytics 保持关闭。',
    noScript: '更改此设置需要 JavaScript。您也可以通过浏览器的 DNT 或 GPC 阻止可选分析。',
    measurementTitle: '访问来源与视频播放', measurement: 'Google Analytics 4（GA4）用于统计允许公开页面的访问来源、浏览量，以及 Academy 视频实际开始和结束播放的信号。',
    google: 'Google 可能处理 Cookie、设备标识符、浏览器信息和大致地区。分析 Cookie 最长一年后到期。广告个性化和 Google 信号数据均已停用。',
    completion: '视频结束仅表示播放器到达结尾。跳转进度也可能触发，因此不代表完整观看了视频。',
    exclusionsTitle: '不发送到分析的信息', exclusions: '我们不发送姓名、电子邮件、咨询内容、财务输入或搜索词。页面地址不含查询参数和片段，仅使用经过验证的广告活动值。节点、质押、支持、仪表板、搜索和分析设置页面不收集 GA4 数据。',
    anonymousTitle: '网站自身的匿名统计', anonymous: '网站还单独保留访问、学习和视频链接选择、播放开始/结束、已读标记以及咨询和原文链接点击的匿名每日次数，最长90天。不包含咨询内容或个人标识符。上方选择仅适用于 GA4；浏览器 DNT 和 GPC 会停止这两类统计。',
    footerSummary: '我们使用网站匿名统计和 Google Analytics 4。',
    privacyLink: 'Google 隐私权政策', footerLink: '分析说明与设置', footerNote: '我们使用网站自身的匿名每日统计（最长90天）和 Google Analytics 4。GA4 使用 Cookie 和设备标识符统计公开学习页面的访问与视频播放，可在设置中关闭。我们尊重浏览器的 DNT 和 GPC。',
  },
  ja: {
    title: 'アクセス解析の設定', intro: '公開学習ページと Academy 動画の改善のため、流入経路と再生の信号を確認します。',
    preferenceTitle: 'このブラウザーの Google Analytics', preferenceNote: '選択はこのブラウザーに保存され、いつでも変更できます。ブラウザーの Do Not Track（DNT）と Global Privacy Control（GPC）が優先されます。',
    enable: 'Google Analytics を有効にする', disable: 'Google Analytics をオフにする', enabled: '有効', disabled: 'オフ', loading: '設定を確認中…',
    signal: 'ブラウザーの追跡拒否が適用されています。', unavailable: '設定を読み取りまたは保存できないため、Google Analytics はオフのままです。', saveFailed: '選択を保存できませんでした。Google Analytics はオフのままです。',
    noScript: '設定の変更には JavaScript が必要です。ブラウザーの DNT または GPC でも任意の解析を停止できます。',
    measurementTitle: '流入経路と動画再生', measurement: 'Google Analytics 4（GA4）で、許可された公開ページの流入経路と閲覧数、Academy 動画の実際の再生開始と終了を測定します。',
    google: 'Google は Cookie、デバイス識別子、ブラウザー情報、おおよその地域を処理する場合があります。解析 Cookie の有効期限は最長1年です。広告のパーソナライズと Google シグナルは無効です。',
    completion: '動画終了はプレーヤーが末尾に達したことを示します。早送りでも発生するため、全編を視聴した証明ではありません。',
    exclusionsTitle: '解析に送信しない情報', exclusions: '氏名、メール、問い合わせ内容、金融情報の入力値、検索語は送信しません。ページ URL のクエリとフラグメントを除外し、検証済みのキャンペーン値のみを使用します。ノード、ステーキング、サポート、ダッシュボード、検索、解析設定ページでは GA4 を収集しません。',
    anonymousTitle: 'サイト独自の匿名集計', anonymous: '別途、訪問、学習と動画リンクの利用、再生開始/終了、既読マーク、問い合わせと原文リンクのクリックを匿名の日別回数として最大90日間集計します。問い合わせ内容や個人識別子は含みません。上の選択は GA4 のみに適用され、ブラウザーの DNT と GPC は両方の集計を停止します。',
    footerSummary: 'サイトの匿名集計と Google Analytics 4 を使用します。',
    privacyLink: 'Google プライバシーポリシー', footerLink: '解析の案内・設定', footerNote: 'サイト独自の匿名日別集計（最大90日）と Google Analytics 4 を使用します。GA4 は Cookie とデバイス識別子で公開学習ページの流入と動画再生を測定し、設定でオフにできます。ブラウザーの DNT と GPC を尊重します。',
  },
  es: {
    title: 'Configuración de analítica', intro: 'Medimos las fuentes de tráfico y las señales de reproducción para mejorar las páginas públicas de aprendizaje y los vídeos de Academy.',
    preferenceTitle: 'Google Analytics en este navegador', preferenceNote: 'La elección se guarda en este navegador y se puede cambiar en cualquier momento. Do Not Track (DNT) y Global Privacy Control (GPC) del navegador tienen prioridad.',
    enable: 'Activar Google Analytics', disable: 'Desactivar Google Analytics', enabled: 'Activado', disabled: 'Desactivado', loading: 'Comprobando ajustes…',
    signal: 'La opción del navegador de no ser rastreado está activa.', unavailable: 'Google Analytics permanece desactivado porque no se puede leer o guardar la preferencia.', saveFailed: 'No se pudo guardar la elección. Google Analytics permanece desactivado.',
    noScript: 'Se necesita JavaScript para cambiar esta preferencia. DNT o GPC del navegador también pueden bloquear la analítica opcional.',
    measurementTitle: 'Fuentes de tráfico y reproducción de vídeos', measurement: 'Google Analytics 4 (GA4) mide las fuentes de tráfico y las visitas en las páginas públicas permitidas, además de los inicios y finales reales de reproducción de vídeos de Academy.',
    google: 'Google puede tratar cookies, identificadores de dispositivo, información del navegador y una región aproximada. Las cookies de analítica caducan en un año como máximo. La personalización publicitaria y Google signals están desactivados.',
    completion: 'El final de un vídeo significa que el reproductor llegó al final. Adelantar el vídeo también puede activarlo, por lo que no demuestra que se haya visto completo.',
    exclusionsTitle: 'Información excluida de la analítica', exclusions: 'No enviamos nombres, correos, texto de consultas, datos financieros introducidos ni términos de búsqueda. Las URL de las páginas excluyen consultas y fragmentos; solo se usan valores de campaña validados. No se recopila GA4 en las páginas de nodos, staking, soporte, panel, búsqueda o configuración de analítica.',
    anonymousTitle: 'Recuentos anónimos propios del sitio', anonymous: 'Por separado, el sitio conserva durante un máximo de 90 días recuentos diarios anónimos de visitas, opciones de aprendizaje y enlaces de vídeo, inicios/finales de reproducción, marcas de lectura y clics en enlaces de consulta y fuentes. No contienen texto de consultas ni identificadores personales. La elección anterior solo afecta a GA4; DNT y GPC del navegador detienen ambas mediciones.',
    footerSummary: 'Usamos recuentos anónimos del sitio y Google Analytics 4.',
    privacyLink: 'Política de privacidad de Google', footerLink: 'Aviso y ajustes de analítica', footerNote: 'Usamos recuentos diarios anónimos del sitio (hasta 90 días) y Google Analytics 4. GA4 usa cookies e identificadores de dispositivo para medir el tráfico de páginas públicas de aprendizaje y la reproducción de vídeos; puede desactivarse en los ajustes. Respetamos DNT y GPC del navegador.',
  },
  id: {
    title: 'Pengaturan analitik', intro: 'Kami mengukur sumber kunjungan dan sinyal pemutaran untuk memperbaiki halaman belajar publik dan video Academy.',
    preferenceTitle: 'Google Analytics di browser ini', preferenceNote: 'Pilihan ini disimpan di browser ini dan dapat diubah kapan saja. Do Not Track (DNT) dan Global Privacy Control (GPC) pada browser diprioritaskan.',
    enable: 'Aktifkan Google Analytics', disable: 'Matikan Google Analytics', enabled: 'Aktif', disabled: 'Nonaktif', loading: 'Memeriksa pengaturan…',
    signal: 'Penolakan pelacakan pada browser sedang berlaku.', unavailable: 'Google Analytics tetap nonaktif karena preferensi tidak dapat dibaca atau disimpan.', saveFailed: 'Pilihan tidak dapat disimpan. Google Analytics tetap nonaktif.',
    noScript: 'JavaScript diperlukan untuk mengubah preferensi ini. DNT atau GPC pada browser juga dapat memblokir analitik opsional.',
    measurementTitle: 'Sumber kunjungan dan pemutaran video', measurement: 'Google Analytics 4 (GA4) mengukur sumber kunjungan dan tampilan di halaman publik yang diizinkan, serta pemutaran video Academy yang benar-benar dimulai dan berakhir.',
    google: 'Google dapat memproses cookie, pengenal perangkat, informasi browser, dan perkiraan wilayah. Cookie analitik kedaluwarsa dalam paling lama satu tahun. Personalisasi iklan dan Google signals dinonaktifkan.',
    completion: 'Video berakhir berarti pemutar mencapai bagian akhir. Melompat ke bagian akhir juga dapat memicunya, sehingga ini bukan bukti bahwa seluruh video telah ditonton.',
    exclusionsTitle: 'Informasi yang tidak dikirim ke analitik', exclusions: 'Kami tidak mengirim nama, email, isi pertanyaan, masukan keuangan, atau istilah pencarian. URL halaman tidak memuat kueri dan fragmen; hanya nilai kampanye yang tervalidasi yang digunakan. GA4 tidak dikumpulkan di halaman node, staking, dukungan, dasbor, pencarian, atau pengaturan analitik.',
    anonymousTitle: 'Hitungan anonim milik situs', anonymous: 'Secara terpisah, situs menyimpan jumlah harian anonim untuk kunjungan, pilihan belajar dan tautan video, pemutaran dimulai/berakhir, tanda sudah dibaca, serta klik tautan pertanyaan dan sumber hingga 90 hari. Hitungan ini tidak memuat isi pertanyaan atau pengenal pribadi. Pilihan di atas hanya berlaku untuk GA4; DNT dan GPC pada browser menghentikan kedua jenis pengukuran.',
    footerSummary: 'Kami menggunakan hitungan anonim situs dan Google Analytics 4.',
    privacyLink: 'Kebijakan Privasi Google', footerLink: 'Pemberitahuan dan pengaturan analitik', footerNote: 'Kami menggunakan hitungan harian anonim situs (hingga 90 hari) dan Google Analytics 4. GA4 menggunakan cookie dan pengenal perangkat untuk mengukur kunjungan halaman belajar publik serta pemutaran video; Anda dapat mematikannya di pengaturan. DNT dan GPC pada browser dihormati.',
  },
};
