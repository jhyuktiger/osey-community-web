import type { SiteLocale } from './locales';

type Labels = { start: string; resume: string; next: string; checklist: string; library: string; courses: string; order: string; guide: string };

export const homeLearningActionLabels: Record<SiteLocale, Labels> = {
  ko: { start: '입문 3편 시작', resume: '이어 읽기', next: '다음 글 읽기', checklist: '참여 조건 확인', library: '전체 과정 보기', courses: '학습 과정 보기', order: '이용 순서 보기', guide: '처음 이용 안내 자세히 보기' },
  en: { start: 'Start 3 intro lessons', resume: 'Continue reading', next: 'Read next', checklist: 'Check participation terms', library: 'View all lessons', courses: 'Browse courses', order: 'How to get started', guide: 'Read the getting-started guide' },
  'zh-CN': { start: '开始3篇入门课程', resume: '继续阅读', next: '阅读下一篇', checklist: '查看参与条件', library: '查看全部课程', courses: '浏览学习课程', order: '查看使用顺序', guide: '查看完整入门指南' },
  ja: { start: '入門3編を始める', resume: '続きを読む', next: '次の記事を読む', checklist: '参加条件を確認', library: 'すべての講座を見る', courses: '学習コースを見る', order: '利用の順序を見る', guide: '初めての方への案内を読む' },
  es: { start: 'Empezar 3 lecciones', resume: 'Seguir leyendo', next: 'Leer la siguiente', checklist: 'Revisar las condiciones', library: 'Ver todas las lecciones', courses: 'Explorar cursos', order: 'Cómo empezar', guide: 'Leer la guía de primeros pasos' },
  id: { start: 'Mulai 3 pelajaran dasar', resume: 'Lanjut membaca', next: 'Baca berikutnya', checklist: 'Periksa ketentuan', library: 'Lihat semua pelajaran', courses: 'Lihat jalur belajar', order: 'Lihat urutan penggunaan', guide: 'Baca panduan awal lengkap' },
  vi: { start: 'Bắt đầu 3 bài nhập môn', resume: 'Đọc tiếp', next: 'Đọc bài tiếp theo', checklist: 'Kiểm tra điều kiện', library: 'Xem tất cả bài học', courses: 'Xem khóa học', order: 'Xem thứ tự sử dụng', guide: 'Đọc hướng dẫn bắt đầu đầy đủ' },
};
