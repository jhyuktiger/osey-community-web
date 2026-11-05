import type { SiteLocale } from './locales';

type LearningPathLabels = {
  navigation: string; path: string; returnToPath: string; previous: string;
  next: string; terminal: string; finish: string;
  step: (index: number, total: number) => string;
  overview: { more: string; path: string; previous: string; next: string; terminal: string; finish: string; step: (index: number, total: number) => string };
};

export const learningPathLabels: Record<SiteLocale, LearningPathLabels> = {
  ko: {
    navigation: '선택한 주제의 학습 순서', path: '선택한 학습 순서', returnToPath: '학습 순서로 돌아가기',
    previous: '이전 읽을거리', next: '다음 읽을거리', terminal: '이 주제의 마지막 읽을거리예요.', finish: '주제로 돌아가 확인할 점 보기',
    step: (index, total) => `${total}개 중 ${index}번째`,
    overview: { more: '전체 8편 더 읽기', step: (index, total) => `입문 ${index}/${total}`, path: '처음 알아보기', previous: '이전 설명', next: '다음 설명', terminal: '프로젝트와 OneAI 구상, 노드 조건의 안내는 여기까지예요. 참여를 검토한다면 확인 목록을 읽어보세요.', finish: '참여 전 확인 목록 보기' },
  },
  en: {
    navigation: 'Selected topic reading order', path: 'Your selected path', returnToPath: 'Return to reading path',
    previous: 'Previous reading', next: 'Next reading', terminal: 'This is the last reading in this topic.', finish: 'Return to the topic checklist',
    step: (index, total) => `Step ${index} of ${total}`,
    overview: { more: 'Read all 8 lessons', step: (index, total) => `Introduction ${index}/${total}`, path: 'Start with the basics', previous: 'Previous explanation', next: 'Next explanation', terminal: 'You have reached the end of the project, OneAI plans and node conditions overview. If you are considering participating, read the checklist.', finish: 'Review the participation checklist' },
  },
  'zh-CN': {
    navigation: '所选主题的学习顺序', path: '所选学习顺序', returnToPath: '返回学习顺序',
    previous: '上一篇', next: '下一篇', terminal: '这是此主题的最后一篇阅读内容。', finish: '返回主题查看确认事项',
    step: (index, total) => `第 ${index} 项，共 ${total} 项`,
    overview: { more: '阅读全部 8 篇', step: (index, total) => `入门 ${index}/${total}`, path: '从基础了解', previous: '上一个说明', next: '下一个说明', terminal: '项目、OneAI 规划和节点条件的概览到此结束。如果正在考虑参与，请阅读确认清单。', finish: '查看参与前确认清单' },
  },
  ja: {
    navigation: '選択したテーマの学習順序', path: '選択した学習順序', returnToPath: '学習順序に戻る',
    previous: '前の読みもの', next: '次の読みもの', terminal: 'このテーマの最後の読みものです。', finish: 'テーマに戻って確認事項を見る',
    step: (index, total) => `全 ${total} 件中 ${index} 件目`,
    overview: { more: '全8編を読む', step: (index, total) => `入門 ${index}/${total}`, path: '基本から知る', previous: '前の説明', next: '次の説明', terminal: 'プロジェクトと OneAI の構想、ノード条件の概要はここまでです。参加を検討する場合は、確認リストをお読みください。', finish: '参加前の確認リストを見る' },
  },
  es: {
    navigation: 'Orden de lectura del tema elegido', path: 'Tu ruta elegida', returnToPath: 'Volver a la ruta de lectura',
    previous: 'Lectura anterior', next: 'Siguiente lectura', terminal: 'Esta es la última lectura de este tema.', finish: 'Volver a las comprobaciones del tema',
    step: (index, total) => `Paso ${index} de ${total}`,
    overview: { more: 'Leer las 8 lecciones', step: (index, total) => `Introducción ${index}/${total}`, path: 'Empieza por lo básico', previous: 'Explicación anterior', next: 'Siguiente explicación', terminal: 'Has llegado al final del resumen del proyecto, los planes de OneAI y las condiciones de los nodos. Si estás considerando participar, lee la lista de comprobación.', finish: 'Revisar la lista antes de participar' },
  },
  id: {
    navigation: 'Urutan baca topik pilihan', path: 'Alur pilihan Anda', returnToPath: 'Kembali ke alur baca',
    previous: 'Bacaan sebelumnya', next: 'Bacaan berikutnya', terminal: 'Ini bacaan terakhir dalam topik ini.', finish: 'Kembali ke daftar periksa topik',
    step: (index, total) => `Langkah ${index} dari ${total}`,
    overview: { more: 'Baca semua 8 pelajaran', step: (index, total) => `Pengantar ${index}/${total}`, path: 'Mulai dari dasar', previous: 'Penjelasan sebelumnya', next: 'Penjelasan berikutnya', terminal: 'Anda telah mencapai akhir ringkasan proyek, rencana OneAI, dan syarat node. Jika sedang mempertimbangkan untuk berpartisipasi, baca daftar periksa.', finish: 'Lihat daftar periksa sebelum berpartisipasi' },
  },
  vi: {
    navigation: 'Thứ tự đọc theo chủ đề đã chọn', path: 'Lộ trình đã chọn', returnToPath: 'Quay lại lộ trình đọc',
    previous: 'Bài đọc trước', next: 'Bài đọc tiếp theo', terminal: 'Đây là bài đọc cuối của chủ đề này.', finish: 'Quay lại các điểm cần kiểm tra của chủ đề',
    step: (index, total) => `Bước ${index}/${total}`,
    overview: { more: 'Đọc tất cả 8 bài', step: (index, total) => `Nhập môn ${index}/${total}`, path: 'Bắt đầu từ cơ bản', previous: 'Giải thích trước', next: 'Giải thích tiếp theo', terminal: 'Phần tổng quan về dự án, kế hoạch OneAI và điều kiện node kết thúc tại đây. Nếu đang cân nhắc tham gia, hãy đọc danh sách kiểm tra.', finish: 'Xem danh sách kiểm tra trước khi tham gia' },
  },
};
