import type { SiteLocale } from './locales';

type LearningPathLabels = {
  navigation: string; path: string; returnToPath: string; previous: string;
  next: string; terminal: string; finish: string;
  step: (index: number, total: number) => string;
};

export const learningPathLabels: Record<SiteLocale, LearningPathLabels> = {
  ko: {
    navigation: '선택한 주제의 학습 순서', path: '선택한 학습 순서', returnToPath: '학습 순서로 돌아가기',
    previous: '이전 읽을거리', next: '다음 읽을거리', terminal: '이 주제의 마지막 읽을거리예요.', finish: '주제로 돌아가 확인할 점 보기',
    step: (index, total) => `${total}개 중 ${index}번째`,
  },
  en: {
    navigation: 'Selected topic reading order', path: 'Your selected path', returnToPath: 'Return to reading path',
    previous: 'Previous reading', next: 'Next reading', terminal: 'This is the last reading in this topic.', finish: 'Return to the topic checklist',
    step: (index, total) => `Step ${index} of ${total}`,
  },
  'zh-CN': {
    navigation: '所选主题的学习顺序', path: '所选学习顺序', returnToPath: '返回学习顺序',
    previous: '上一篇', next: '下一篇', terminal: '这是此主题的最后一篇阅读内容。', finish: '返回主题查看确认事项',
    step: (index, total) => `第 ${index} 项，共 ${total} 项`,
  },
  ja: {
    navigation: '選択したテーマの学習順序', path: '選択した学習順序', returnToPath: '学習順序に戻る',
    previous: '前の読みもの', next: '次の読みもの', terminal: 'このテーマの最後の読みものです。', finish: 'テーマに戻って確認事項を見る',
    step: (index, total) => `全 ${total} 件中 ${index} 件目`,
  },
  es: {
    navigation: 'Orden de lectura del tema elegido', path: 'Tu ruta elegida', returnToPath: 'Volver a la ruta de lectura',
    previous: 'Lectura anterior', next: 'Siguiente lectura', terminal: 'Esta es la última lectura de este tema.', finish: 'Volver a las comprobaciones del tema',
    step: (index, total) => `Paso ${index} de ${total}`,
  },
  id: {
    navigation: 'Urutan baca topik pilihan', path: 'Alur pilihan Anda', returnToPath: 'Kembali ke alur baca',
    previous: 'Bacaan sebelumnya', next: 'Bacaan berikutnya', terminal: 'Ini bacaan terakhir dalam topik ini.', finish: 'Kembali ke daftar periksa topik',
    step: (index, total) => `Langkah ${index} dari ${total}`,
  },
};
