import type { SiteLocale } from './locales';
import type { LearningTopic } from './topic-learning';

type TopicCopy = { label: string; description: string; checks: readonly string[] };
type TopicLearningLabels = {
  eyebrow: string; title: string; introduction: string; choose: string;
  recommendations: string; checklist: string; lesson: string; guide: string; empty: string;
  topics: Record<LearningTopic, TopicCopy>;
};

export const topicLearningLabels: Record<SiteLocale, TopicLearningLabels> = {
  ko: {
    eyebrow: '나에게 맞는 학습 순서', title: '궁금한 주제부터 시작하세요',
    introduction: '관심 있는 주제를 고르면 학습 요약과 확인할 가이드를 순서대로 안내해요.',
    choose: '학습할 주제 선택', recommendations: '이 순서로 읽어보세요', checklist: '읽으며 확인할 점',
    lesson: '학습 요약', guide: '상세 가이드', empty: '전체 학습 목록에서 원하는 내용을 찾아보세요.',
    topics: {
      overview: { label: '프로젝트 이해', description: '전체 지도를 먼저 읽고 ODYSSEY와 OneAI의 역할을 연결해 보세요.', checks: ['BOT Chain·CaryPact·ODYSSEY의 역할을 구분했나요?', '사업 구상과 현재 제공되는 서비스를 나눠 읽었나요?'] },
      nodes: { label: '노드', description: '유형별 조건을 비교하고 가입 시점에 따른 혜택 기준을 확인하세요.', checks: ['참여금액과 구독·교육·유지 조건을 함께 확인했나요?', '혜택 조정이 11월 1일에서 11월 8일로 연기된 내용과 원문을 읽었나요?', '자료상 혜택과 실제 계약상 권리를 구분했나요?'] },
      ods: { label: 'ODS', description: '발행·배분 구조와 컴퓨팅 파워 기준을 차례로 읽어보세요.', checks: ['총발행량·예정 배분량과 실제 유통량을 구분했나요?', '컴퓨팅 파워 배분 기준과 노드 혜택의 비율을 나눠 읽었나요?'] },
      staking: { label: '스테이킹', description: '기간을 살펴본 다음 기준율과 인출 조건을 함께 읽어보세요.', checks: ['기간과 조정 가능한 기준율 M을 구분했나요?', '조기 인출·출금·수수료 조건을 확인했나요?', '자료상 계산 기준과 실제 지급 조건을 나눠 읽었나요?'] },
      rewards: { label: '추천·VIP', description: '개인·팀 실적과 등급별 배분 기준을 구분해 보세요.', checks: ['개인 실적과 팀·커뮤니티 실적의 인정 기준을 확인했나요?', 'VIP 등급별 조건과 정산 방식을 함께 읽었나요?', '자료상 배분 비율과 실제 적용 조건을 구분했나요?'] },
      oneai: { label: 'OneAI', description: 'AI 서비스 구상과 일반 구독·노드 구독 조건을 구분해 보세요.', checks: ['서비스 구상과 현재 이용 가능한 기능을 구분했나요?', '구독 등급·기간과 Plus 유지 조건을 확인했나요?'] },
    },
  },
  en: {
    eyebrow: 'Your learning path', title: 'Start with what interests you',
    introduction: 'Choose a topic for a short reading path through the learning summaries and guides.',
    choose: 'Choose a learning topic', recommendations: 'Read in this order', checklist: 'Check as you read',
    lesson: 'Learning summary', guide: 'Detailed guide', empty: 'Find more topics in the full learning library.',
    topics: {
      overview: { label: 'Project overview', description: 'Start with the wider picture, then connect the roles of ODYSSEY and OneAI.', checks: ['Can you distinguish the roles of BOT Chain, CaryPact and ODYSSEY?', 'Have you separated business plans from services available today?'] },
      nodes: { label: 'Nodes', description: 'Compare the conditions for each type and check which benefit terms apply by joining date.', checks: ['Have you checked the amount, subscription, education and maintenance requirements?', 'Have you read the postponement from November 1 to November 8 and the source notice?', 'Have you separated stated benefits from actual contractual rights?'] },
      ods: { label: 'ODS', description: 'Read about issuance and allocation, then review the computing-power criteria.', checks: ['Have you separated total issuance and planned allocation from actual circulating supply?', 'Have you distinguished computing-power allocation from node benefit percentages?'] },
      staking: { label: 'Staking', description: 'Read about the periods, then review the reference rate and withdrawal conditions together.', checks: ['Can you distinguish the period from the adjustable reference rate M?', 'Have you checked early withdrawal, withdrawals and fees?', 'Have you separated calculation examples from actual payment conditions?'] },
      rewards: { label: 'Referrals · VIP', description: 'Distinguish personal and team activity from the allocation criteria for each tier.', checks: ['Have you checked how personal, team and community activity is recognized?', 'Have you read the VIP tier conditions and settlement method together?', 'Have you separated stated allocation percentages from actual operating conditions?'] },
      oneai: { label: 'OneAI', description: 'Distinguish the AI service plans from standard and node subscription conditions.', checks: ['Have you separated service plans from features available today?', 'Have you checked subscription tiers, duration and Plus maintenance conditions?'] },
    },
  },
  'zh-CN': {
    eyebrow: '适合你的学习顺序', title: '从感兴趣的主题开始',
    introduction: '选择主题，按顺序阅读学习摘要和相关指南。',
    choose: '选择学习主题', recommendations: '按此顺序阅读', checklist: '阅读时请确认',
    lesson: '学习摘要', guide: '详细指南', empty: '请在完整学习列表中查找更多内容。',
    topics: {
      overview: { label: '了解项目', description: '先了解整体框架，再梳理 ODYSSEY 与 OneAI 的作用。', checks: ['是否区分了 BOT Chain、CaryPact 与 ODYSSEY 的作用？', '是否区分了业务规划与当前提供的服务？'] },
      nodes: { label: '节点', description: '比较各类型的条件，并确认加入时间对应的权益标准。', checks: ['是否同时确认了金额、订阅、培训与维护条件？', '是否阅读了从 11 月 1 日延期至 11 月 8 日的说明及公告原文？', '是否区分了资料所述权益与实际合同权利？'] },
      ods: { label: 'ODS', description: '依次阅读发行、分配结构与算力标准。', checks: ['是否区分了总发行量、计划分配量与实际流通量？', '是否区分了算力分配标准与节点权益比例？'] },
      staking: { label: '质押', description: '了解期限后，再一起阅读基准率和提取条件。', checks: ['是否区分了期限与可调整的基准率 M？', '是否确认了提前提取、提现与手续费条件？', '是否区分了资料中的计算标准与实际支付条件？'] },
      rewards: { label: '推荐·VIP', description: '区分个人、团队业绩与各等级的分配标准。', checks: ['是否确认了个人、团队和社区业绩的认定标准？', '是否同时阅读了 VIP 等级条件与结算方式？', '是否区分了资料中的分配比例与实际适用条件？'] },
      oneai: { label: 'OneAI', description: '区分 AI 服务规划、普通订阅和节点订阅的条件。', checks: ['是否区分了服务规划与当前可用功能？', '是否确认了订阅等级、期限及 Plus 维持条件？'] },
    },
  },
  ja: {
    eyebrow: '自分に合った学習順序', title: '気になるテーマから始めましょう',
    introduction: 'テーマを選ぶと、学習要約と関連ガイドを読む順番が表示されます。',
    choose: '学習テーマを選択', recommendations: 'この順番で読みましょう', checklist: '読みながら確認すること',
    lesson: '学習要約', guide: '詳しいガイド', empty: '学習一覧から他の内容を探してください。',
    topics: {
      overview: { label: 'プロジェクト理解', description: '全体像を読み、ODYSSEY と OneAI の役割を整理しましょう。', checks: ['BOT Chain・CaryPact・ODYSSEY の役割を区別できましたか？', '事業構想と現在提供中のサービスを分けて読みましたか？'] },
      nodes: { label: 'ノード', description: '種類ごとの条件と、加入時点によって異なる特典の基準を確認しましょう。', checks: ['金額・サブスクリプション・教育・維持条件を確認しましたか？', '特典調整が11月1日から11月8日に延期された内容と公告原文を読みましたか？', '資料上の権益と実際の契約上の権利を区別しましたか？'] },
      ods: { label: 'ODS', description: '発行・配分の仕組みとコンピューティングパワーの基準を順に読みましょう。', checks: ['総発行量・配分予定量と実際の流通量を区別しましたか？', 'コンピューティングパワーの配分基準とノード特典の比率を分けて読みましたか？'] },
      staking: { label: 'ステーキング', description: '期間を確認し、基準率と引き出し条件をあわせて読みましょう。', checks: ['期間と調整可能な基準率 M を区別しましたか？', '早期引き出し・出金・手数料の条件を確認しましたか？', '資料上の計算基準と実際の支払い条件を分けて読みましたか？'] },
      rewards: { label: '紹介・VIP', description: '個人・チーム実績と、ランクごとの配分基準を区別しましょう。', checks: ['個人・チーム・コミュニティ実績の認定基準を確認しましたか？', 'VIP ランクの条件と精算方法をあわせて読みましたか？', '資料上の配分比率と実際の適用条件を区別しましたか？'] },
      oneai: { label: 'OneAI', description: 'AI サービス構想と、通常契約・ノード契約の条件を区別しましょう。', checks: ['サービス構想と現在利用できる機能を区別しましたか？', '契約プラン・期間と Plus 維持条件を確認しましたか？'] },
    },
  },
  es: {
    eyebrow: 'Tu ruta de aprendizaje', title: 'Empieza por lo que te interesa',
    introduction: 'Elige un tema para recorrer los resúmenes de aprendizaje y las guías en orden.',
    choose: 'Elegir un tema de aprendizaje', recommendations: 'Lee en este orden', checklist: 'Comprueba al leer',
    lesson: 'Resumen de aprendizaje', guide: 'Guía detallada', empty: 'Busca más temas en la biblioteca de aprendizaje.',
    topics: {
      overview: { label: 'Entender el proyecto', description: 'Empieza por el panorama general y relaciona las funciones de ODYSSEY y OneAI.', checks: ['¿Distingues las funciones de BOT Chain, CaryPact y ODYSSEY?', '¿Has separado los planes de negocio de los servicios disponibles hoy?'] },
      nodes: { label: 'Nodos', description: 'Compara las condiciones de cada tipo y los beneficios según la fecha de incorporación.', checks: ['¿Has revisado el importe, la suscripción, la formación y el mantenimiento?', '¿Has leído el aplazamiento del 1 al 8 de noviembre y el aviso original?', '¿Has separado los beneficios descritos de los derechos contractuales reales?'] },
      ods: { label: 'ODS', description: 'Lee la estructura de emisión y distribución y después los criterios de potencia de cómputo.', checks: ['¿Has separado la emisión total y la distribución prevista de la oferta en circulación real?', '¿Distingues la distribución de potencia de cómputo de los porcentajes de beneficios de nodos?'] },
      staking: { label: 'Staking', description: 'Revisa los plazos y después lee juntos la tasa de referencia y las condiciones de retirada.', checks: ['¿Distingues el plazo de la tasa de referencia ajustable M?', '¿Has comprobado las retiradas anticipadas, los retiros y las comisiones?', '¿Has separado los criterios de cálculo de las condiciones de pago reales?'] },
      rewards: { label: 'Referidos · VIP', description: 'Distingue la actividad personal y del equipo de los criterios de distribución por nivel.', checks: ['¿Has comprobado cómo se reconoce la actividad personal, del equipo y de la comunidad?', '¿Has leído juntos los requisitos de nivel VIP y el método de liquidación?', '¿Has separado los porcentajes descritos de las condiciones operativas reales?'] },
      oneai: { label: 'OneAI', description: 'Distingue los planes de servicios de IA de las condiciones de suscripción estándar y de nodos.', checks: ['¿Has separado los planes de servicio de las funciones disponibles hoy?', '¿Has revisado los niveles, la duración y las condiciones para mantener Plus?'] },
    },
  },
  id: {
    eyebrow: 'Alur belajar untuk Anda', title: 'Mulai dari topik yang Anda minati',
    introduction: 'Pilih topik untuk membaca ringkasan pembelajaran dan panduan terkait secara berurutan.',
    choose: 'Pilih topik pembelajaran', recommendations: 'Baca dengan urutan ini', checklist: 'Periksa saat membaca',
    lesson: 'Ringkasan pembelajaran', guide: 'Panduan lengkap', empty: 'Temukan topik lain di pustaka pembelajaran.',
    topics: {
      overview: { label: 'Memahami proyek', description: 'Mulai dari gambaran umum, lalu hubungkan peran ODYSSEY dan OneAI.', checks: ['Sudahkah Anda membedakan peran BOT Chain, CaryPact, dan ODYSSEY?', 'Sudahkah Anda memisahkan rencana bisnis dari layanan yang tersedia saat ini?'] },
      nodes: { label: 'Node', description: 'Bandingkan syarat setiap jenis dan ketentuan manfaat berdasarkan tanggal bergabung.', checks: ['Sudahkah Anda memeriksa nominal, langganan, pelatihan, dan pemeliharaan?', 'Sudahkah Anda membaca penundaan dari 1 November ke 8 November dan pengumuman aslinya?', 'Sudahkah Anda memisahkan manfaat dalam materi dari hak kontraktual yang sebenarnya?'] },
      ods: { label: 'ODS', description: 'Baca struktur penerbitan dan alokasi, lalu pelajari ketentuan daya komputasi.', checks: ['Sudahkah Anda memisahkan total penerbitan dan rencana alokasi dari pasokan beredar sebenarnya?', 'Sudahkah Anda membedakan alokasi daya komputasi dari persentase manfaat node?'] },
      staking: { label: 'Staking', description: 'Pelajari jangka waktu, lalu baca tingkat acuan dan syarat penarikan bersama-sama.', checks: ['Sudahkah Anda membedakan jangka waktu dari tingkat acuan M yang dapat disesuaikan?', 'Sudahkah Anda memeriksa penarikan awal, penarikan dana, dan biaya?', 'Sudahkah Anda memisahkan dasar perhitungan dari syarat pembayaran sebenarnya?'] },
      rewards: { label: 'Referal · VIP', description: 'Bedakan aktivitas pribadi dan tim dari kriteria alokasi setiap tingkat.', checks: ['Sudahkah Anda memeriksa pengakuan aktivitas pribadi, tim, dan komunitas?', 'Sudahkah Anda membaca syarat tingkat VIP dan metode penyelesaian bersama-sama?', 'Sudahkah Anda memisahkan persentase dalam materi dari ketentuan operasional sebenarnya?'] },
      oneai: { label: 'OneAI', description: 'Bedakan rencana layanan AI dari syarat langganan biasa dan langganan node.', checks: ['Sudahkah Anda memisahkan rencana layanan dari fitur yang tersedia saat ini?', 'Sudahkah Anda memeriksa tingkat, durasi, dan syarat mempertahankan Plus?'] },
    },
  },
  vi: {
    eyebrow: 'Lộ trình học dành cho bạn', title: 'Bắt đầu từ chủ đề bạn quan tâm',
    introduction: 'Chọn một chủ đề để đọc các bài tóm tắt và bài hướng dẫn liên quan theo thứ tự.',
    choose: 'Chọn chủ đề học', recommendations: 'Đọc theo thứ tự này', checklist: 'Các điểm cần kiểm tra khi đọc',
    lesson: 'Bài tóm tắt', guide: 'Bài hướng dẫn chi tiết', empty: 'Tìm thêm nội dung trong thư viện học tập đầy đủ.',
    topics: {
      overview: { label: 'Tìm hiểu dự án', description: 'Đọc bức tranh tổng thể trước, rồi kết nối vai trò của ODYSSEY và OneAI.', checks: ['Bạn đã phân biệt vai trò của BOT Chain, CaryPact và ODYSSEY chưa?', 'Bạn đã phân biệt kế hoạch kinh doanh với dịch vụ hiện có chưa?'] },
      nodes: { label: 'Node', description: 'So sánh điều kiện từng loại và kiểm tra quyền lợi theo thời điểm tham gia.', checks: ['Bạn đã kiểm tra số tiền, yêu cầu đăng ký, đào tạo và duy trì chưa?', 'Bạn đã đọc việc hoãn từ ngày 1 sang ngày 8 tháng 11 và thông báo gốc chưa?', 'Bạn đã phân biệt quyền lợi nêu trong tài liệu với quyền thực tế theo hợp đồng chưa?'] },
      ods: { label: 'ODS', description: 'Đọc lần lượt cơ cấu phát hành, phân bổ và tiêu chí năng lực tính toán.', checks: ['Bạn đã phân biệt tổng lượng phát hành, lượng dự kiến phân bổ và lượng thực tế lưu hành chưa?', 'Bạn đã phân biệt tiêu chí phân bổ năng lực tính toán với tỷ lệ quyền lợi node chưa?'] },
      staking: { label: 'Staking', description: 'Xem các kỳ hạn, rồi đọc cả tỷ lệ tham chiếu và điều kiện rút.', checks: ['Bạn đã phân biệt kỳ hạn với tỷ lệ tham chiếu M có thể điều chỉnh chưa?', 'Bạn đã kiểm tra điều kiện rút sớm, rút tiền và phí chưa?', 'Bạn đã phân biệt cơ sở tính trong tài liệu với điều kiện chi trả thực tế chưa?'] },
      rewards: { label: 'Giới thiệu · VIP', description: 'Phân biệt kết quả cá nhân, đội nhóm với tiêu chí phân bổ theo từng cấp.', checks: ['Bạn đã kiểm tra cách công nhận kết quả cá nhân, đội nhóm và cộng đồng chưa?', 'Bạn đã đọc cả điều kiện cấp VIP và cách quyết toán chưa?', 'Bạn đã phân biệt tỷ lệ phân bổ trong tài liệu với điều kiện áp dụng thực tế chưa?'] },
      oneai: { label: 'OneAI', description: 'Phân biệt kế hoạch dịch vụ AI với điều kiện đăng ký thông thường và đăng ký dành cho node.', checks: ['Bạn đã phân biệt kế hoạch dịch vụ với tính năng hiện có chưa?', 'Bạn đã kiểm tra cấp đăng ký, thời hạn và điều kiện duy trì Plus chưa?'] },
    },
  },
};
