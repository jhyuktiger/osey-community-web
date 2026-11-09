import type { SiteLocale } from './locales';

type SiteHelpEntryLabels = {
  title: string;
  summary: string;
  description: string;
  steps: readonly { href: string; title: string; description: string }[];
  videoHeading: string;
  watchVideo: string;
  backToGuide: string;
  library: string;
};

export const siteHelpEntryLabels: Record<SiteLocale, SiteHelpEntryLabels> = {
  ko: {
    title: '사이트 이용법',
    summary: '이용 순서 · 사용법 영상',
    description: '처음이라면 아래 순서대로 둘러보세요.',
    steps: [
      {
        href: '/start#start-overview-title',
        title: '처음 시작하기',
        description: '프로젝트와 이 사이트가 하는 일을 알아보세요.',
      },
      {
        href: '/academy/01?learning=overview#lesson-summary',
        title: '입문 3편 읽기',
        description: '프로젝트·OneAI·노드의 기초를 차례로 읽어보세요.',
      },
      {
        href: '/start#participation-checklist',
        title: '참여 전 확인',
        description: '가입 준비와 구독·유지·출금 조건을 확인하세요.',
      },
    ],
    videoHeading: '관련 사용법 영상',
    watchVideo: '영상 보기',
    backToGuide: '이용 순서로 돌아가기',
    library: '이용 영상 7편 보기',
  },
  en: {
    title: 'Using this site',
    summary: 'Where to start · Video guides',
    description: 'Start with these three steps.',
    steps: [
      {
        href: '/start#start-overview-title',
        title: 'Getting started',
        description: 'See the project overview and what this site covers.',
      },
      {
        href: '/academy/01?learning=overview#lesson-summary',
        title: 'Read 3 introductory lessons',
        description: 'Learn the basics of the project, OneAI and nodes in order.',
      },
      {
        href: '/start#participation-checklist',
        title: 'Before participating',
        description: 'Check account setup, subscription, ongoing requirements and withdrawal terms.',
      },
    ],
    videoHeading: 'Related video guides',
    watchVideo: 'Watch video',
    backToGuide: 'Back to the steps',
    library: 'View all 7 video guides',
  },
  'zh-CN': {
    title: '网站使用指南',
    summary: '浏览顺序 · 使用视频',
    description: '首次访问时，请按以下顺序浏览。',
    steps: [
      {
        href: '/start#start-overview-title',
        title: '从这里开始',
        description: '了解项目概况及本网站提供的说明范围。',
      },
      {
        href: '/academy/01?learning=overview#lesson-summary',
        title: '阅读3篇入门课程',
        description: '依次了解项目、OneAI和节点的基础知识。',
      },
      {
        href: '/start#participation-checklist',
        title: '参与前确认',
        description: '确认注册准备事项、订阅要求、持续参与条件及提现条款。',
      },
    ],
    videoHeading: '相关使用视频',
    watchVideo: '观看视频',
    backToGuide: '返回浏览步骤',
    library: '查看全部7部使用视频',
  },
  ja: {
    title: 'サイトの使い方',
    summary: '利用の順序・使い方動画',
    description: '初めての方は、次の順序でご覧ください。',
    steps: [
      {
        href: '/start#start-overview-title',
        title: 'はじめに',
        description: 'プロジェクトの概要と、このサイトで案内する内容を確認します。',
      },
      {
        href: '/academy/01?learning=overview#lesson-summary',
        title: '入門3編を読む',
        description: 'プロジェクト・OneAI・ノードの基礎を順に学びます。',
      },
      {
        href: '/start#participation-checklist',
        title: '参加前の確認',
        description: '登録の準備、サブスクリプション、資格維持、出金の条件を確認します。',
      },
    ],
    videoHeading: '関連する使い方動画',
    watchVideo: '動画を見る',
    backToGuide: '利用の順序に戻る',
    library: '使い方動画7本を見る',
  },
  es: {
    title: 'Cómo usar el sitio',
    summary: 'Por dónde empezar · Guías en vídeo',
    description: 'Si es tu primera visita, sigue este orden.',
    steps: [
      {
        href: '/start#start-overview-title',
        title: 'Primeros pasos',
        description: 'Conoce el proyecto y qué información ofrece este sitio.',
      },
      {
        href: '/academy/01?learning=overview#lesson-summary',
        title: 'Leer 3 lecciones iniciales',
        description: 'Aprende, en orden, los conceptos básicos del proyecto, OneAI y los nodos.',
      },
      {
        href: '/start#participation-checklist',
        title: 'Antes de participar',
        description: 'Revisa los preparativos para el registro, la suscripción, los requisitos de permanencia y las condiciones de retiro.',
      },
    ],
    videoHeading: 'Guías en vídeo relacionadas',
    watchVideo: 'Ver vídeo',
    backToGuide: 'Volver a los pasos',
    library: 'Ver las 7 guías en vídeo',
  },
  id: {
    title: 'Panduan situs',
    summary: 'Urutan penggunaan · Video panduan',
    description: 'Mulai dengan tiga langkah berikut.',
    steps: [
      {
        href: '/start#start-overview-title',
        title: 'Mulai di sini',
        description: 'Kenali gambaran proyek dan cakupan informasi di situs ini.',
      },
      {
        href: '/academy/01?learning=overview#lesson-summary',
        title: 'Baca 3 pelajaran pengantar',
        description: 'Pelajari dasar proyek, OneAI, dan node secara berurutan.',
      },
      {
        href: '/start#participation-checklist',
        title: 'Sebelum berpartisipasi',
        description: 'Periksa persiapan pendaftaran, langganan, persyaratan keanggotaan berkelanjutan, dan ketentuan penarikan.',
      },
    ],
    videoHeading: 'Video panduan terkait',
    watchVideo: 'Tonton video',
    backToGuide: 'Kembali ke urutan panduan',
    library: 'Lihat 7 video panduan',
  },
  vi: {
    title: 'Hướng dẫn sử dụng',
    summary: 'Thứ tự tìm hiểu · Video hướng dẫn',
    description: 'Nếu mới truy cập, hãy tìm hiểu theo thứ tự dưới đây.',
    steps: [
      {
        href: '/start#start-overview-title',
        title: 'Bắt đầu từ đây',
        description: 'Xem tổng quan dự án và phạm vi thông tin trên trang web này.',
      },
      {
        href: '/academy/01?learning=overview#lesson-summary',
        title: 'Đọc 3 bài nhập môn',
        description: 'Lần lượt tìm hiểu kiến thức cơ bản về dự án, OneAI và node.',
      },
      {
        href: '/start#participation-checklist',
        title: 'Trước khi tham gia',
        description: 'Kiểm tra việc chuẩn bị đăng ký, gói thuê bao, điều kiện duy trì và rút tiền.',
      },
    ],
    videoHeading: 'Video hướng dẫn liên quan',
    watchVideo: 'Xem video',
    backToGuide: 'Quay lại các bước tìm hiểu',
    library: 'Xem 7 video hướng dẫn',
  },
};
