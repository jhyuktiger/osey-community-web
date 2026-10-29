import type { SiteLocale } from './locales';

type PolicyComparisonLabels = {
  eyebrow: string; title: string; announced: string; targetPrefix: string; targetSuffix: string;
  benefit: string; before: string; after: string; retained: string; rateNote: string; context: string; contextAndSource: string; applicability: string;
  source: string; openSource: string; sourceFormat: string; newTab: string; items: readonly [string, string];
};

export const nodePolicyComparisonLabels: Record<SiteLocale, PolicyComparisonLabels> = {
  ko: {
    eyebrow: '노드 혜택 변경 비교', title: '노드 혜택은 어떻게 달라지나요?', announced: '공고일',
    targetPrefix: '적용 대상: ', targetSuffix: '부터 신규 가입하는 노드',
    benefit: '혜택', before: '기존', after: '변경',
    retained: '두 항목을 제외한 기타 노드 혜택과 관련 규칙은 기존대로 유지됩니다.',
    rateNote: '각 비율은 컴퓨팅 파워 관련 기준이며 현금 수익률이 아닙니다.',
    context: '적용 기준 더 읽기', contextAndSource: '적용 기준·공고 원문',
    applicability: '제공된 공고는 신규 가입 노드의 두 컴퓨팅 파워 혜택 조정을 안내합니다. 이 비교만으로 개인의 적용 여부를 판단할 수 없습니다. 실제 적용 대상과 가입 인정 시점은 최신 운영 안내를 확인하세요.',
    source: '제공된 공고 원문', openSource: '공고 원문 보기', sourceFormat: 'PNG 이미지', newTab: '새 탭에서 열림',
    items: ['ODYSSEY 컴퓨팅 파워 인센티브', 'BOT 클라우드 컴퓨팅 파워 혜택'],
  },
  en: {
    eyebrow: 'Node benefit changes', title: 'How are node benefits changing?', announced: 'Announced',
    targetPrefix: 'Applies to new nodes joining from ', targetSuffix: '',
    benefit: 'Benefit', before: 'Before', after: 'After',
    retained: 'All other node benefits and related rules remain unchanged.',
    rateNote: 'These percentages describe computing-power terms. They are not cash rates of return.',
    context: 'Read the applicability details', contextAndSource: 'Policy details and original notice',
    applicability: 'The supplied notice adjusts two computing-power benefits for new nodes. This comparison cannot determine an individual’s eligibility. Check the latest operating guidance for the actual scope and when joining is recognized.',
    source: 'Supplied original notice', openSource: 'View the original notice', sourceFormat: 'PNG image', newTab: 'Opens in a new tab',
    items: ['ODYSSEY computing-power incentive', 'BOT cloud computing-power benefit'],
  },
  'zh-CN': {
    eyebrow: '节点权益调整对比', title: '节点权益有哪些变化？', announced: '公告日期',
    targetPrefix: '适用对象：自 ', targetSuffix: ' 起新加入的节点',
    benefit: '权益', before: '调整前', after: '调整后',
    retained: '除这两项外，其他节点权益及相关规则保持不变。',
    rateNote: '上述比例为算力相关标准，并非现金收益率。',
    context: '阅读适用标准详情', contextAndSource: '适用标准与公告原文',
    applicability: '所提供的公告调整了新加入节点的两项算力权益。仅凭本对比无法判断个人是否适用。实际适用对象及加入认定时间，请确认最新运营说明。',
    source: '所提供的公告原文', openSource: '查看公告原文', sourceFormat: 'PNG 图片', newTab: '在新标签页中打开',
    items: ['ODYSSEY 算力激励', 'BOT 云算力权益'],
  },
  ja: {
    eyebrow: 'ノード特典の変更比較', title: 'ノード特典はどう変わりますか？', announced: '公告日',
    targetPrefix: '対象：', targetSuffix: '以降に新規加入するノード',
    benefit: '特典', before: '変更前', after: '変更後',
    retained: 'この2項目を除くノード特典と関連ルールは従来どおり維持されます。',
    rateNote: '各比率はコンピューティングパワーに関する基準であり、現金の利回りではありません。',
    context: '適用基準の詳細を読む', contextAndSource: '適用基準・公告原文',
    applicability: '提供された公告は、新規加入ノードのコンピューティングパワー特典2項目の調整を案内しています。この比較だけで個人への適用可否は判断できません。対象と加入の認定時点は最新の運営案内で確認してください。',
    source: '提供された公告原文', openSource: '公告原文を見る', sourceFormat: 'PNG 画像', newTab: '新しいタブで開きます',
    items: ['ODYSSEY コンピューティングパワー報奨', 'BOT クラウドのコンピューティングパワー特典'],
  },
  es: {
    eyebrow: 'Cambios en beneficios de nodos', title: '¿Cómo cambian los beneficios de nodos?', announced: 'Anunciado',
    targetPrefix: 'Se aplica a los nodos nuevos que se incorporen a partir del ', targetSuffix: '',
    benefit: 'Beneficio', before: 'Antes', after: 'Después',
    retained: 'Los demás beneficios de nodos y las reglas relacionadas se mantienen sin cambios.',
    rateNote: 'Estos porcentajes son criterios de potencia de cómputo, no tasas de rentabilidad en efectivo.',
    context: 'Leer los detalles de aplicación', contextAndSource: 'Condiciones y aviso original',
    applicability: 'El aviso facilitado ajusta dos beneficios de potencia de cómputo para nodos nuevos. Esta comparación no determina si una persona cumple los requisitos. Consulta la última información operativa para confirmar el alcance y cuándo se reconoce la incorporación.',
    source: 'Aviso original facilitado', openSource: 'Ver el aviso original', sourceFormat: 'Imagen PNG', newTab: 'Se abre en una pestaña nueva',
    items: ['Incentivo de potencia de cómputo de ODYSSEY', 'Beneficio de potencia de cómputo en la nube BOT'],
  },
  id: {
    eyebrow: 'Perubahan manfaat node', title: 'Bagaimana manfaat node berubah?', announced: 'Diumumkan',
    targetPrefix: 'Berlaku untuk node baru yang bergabung mulai ', targetSuffix: '',
    benefit: 'Manfaat', before: 'Sebelum', after: 'Sesudah',
    retained: 'Manfaat node lainnya dan aturan terkait tetap berlaku tanpa perubahan.',
    rateNote: 'Persentase ini merupakan ketentuan daya komputasi, bukan tingkat imbal hasil tunai.',
    context: 'Baca rincian penerapan', contextAndSource: 'Ketentuan dan pengumuman asli',
    applicability: 'Pengumuman yang diberikan menyesuaikan dua manfaat daya komputasi bagi node baru. Perbandingan ini tidak menentukan kelayakan seseorang. Periksa panduan operasional terbaru untuk cakupan penerapan dan waktu pengakuan keanggotaan.',
    source: 'Pengumuman asli yang diberikan', openSource: 'Lihat pengumuman asli', sourceFormat: 'Gambar PNG', newTab: 'Dibuka di tab baru',
    items: ['Insentif daya komputasi ODYSSEY', 'Manfaat daya komputasi cloud BOT'],
  },
  vi: {
    eyebrow: 'Thay đổi quyền lợi node', title: 'Quyền lợi node thay đổi thế nào?', announced: 'Ngày thông báo',
    targetPrefix: 'Áp dụng cho node mới tham gia từ ', targetSuffix: '',
    benefit: 'Quyền lợi', before: 'Trước thay đổi', after: 'Sau thay đổi',
    retained: 'Các quyền lợi node khác và quy tắc liên quan vẫn giữ nguyên.',
    rateNote: 'Các tỷ lệ này là tiêu chí về năng lực tính toán, không phải tỷ suất sinh lời bằng tiền mặt.',
    context: 'Đọc chi tiết phạm vi áp dụng', contextAndSource: 'Phạm vi áp dụng và thông báo gốc',
    applicability: 'Thông báo được cung cấp điều chỉnh hai quyền lợi về năng lực tính toán cho node mới. Bảng so sánh này không xác định một cá nhân có đủ điều kiện hay không. Hãy xem hướng dẫn vận hành mới nhất để biết phạm vi áp dụng và thời điểm được công nhận tham gia.',
    source: 'Thông báo gốc được cung cấp', openSource: 'Xem thông báo gốc', sourceFormat: 'Ảnh PNG', newTab: 'Mở trong thẻ mới',
    items: ['Khuyến khích năng lực tính toán ODYSSEY', 'Quyền lợi năng lực tính toán đám mây BOT'],
  },
};
