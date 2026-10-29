import { ArrowDown } from 'lucide-react';
import type { SiteLocale } from './locales';
import styles from './academy-browse.module.css';

const actionLabels = {
  ko: { guides: '글로 배우기', videos: '영상 보기' },
  en: { guides: 'Learn by reading', videos: 'Watch videos' },
  'zh-CN': { guides: '阅读学习', videos: '观看视频' },
  ja: { guides: '文章で学ぶ', videos: '動画を見る' },
  es: { guides: 'Aprender leyendo', videos: 'Ver vídeos' },
  id: { guides: 'Belajar lewat bacaan', videos: 'Tonton video' },
  vi: { guides: 'Học qua bài viết', videos: 'Xem video' },
} satisfies Record<SiteLocale, { guides: string; videos: string }>;

function browseLabels(locale: SiteLocale, videos: number, guides: number) {
  switch (locale) {
    case 'ko': return { nav: '영상·학습 가이드 둘러보기', videos: `공개 영상 ${videos}편`, guides: `학습 가이드 ${guides}편` };
    case 'en': return { nav: 'Browse videos and learning guides', videos: `${videos} published video${videos === 1 ? '' : 's'}`, guides: `${guides} learning guide${guides === 1 ? '' : 's'}` };
    case 'zh-CN': return { nav: '浏览视频和学习指南', videos: `公开视频 ${videos} 部`, guides: `学习指南 ${guides} 篇` };
    case 'ja': return { nav: '動画と学習ガイドを見る', videos: `公開動画 ${videos} 本`, guides: `学習ガイド ${guides} 編` };
    case 'es': return { nav: 'Explorar vídeos y guías de aprendizaje', videos: `${videos} vídeo${videos === 1 ? ' publicado' : 's publicados'}`, guides: `${guides} guía${guides === 1 ? '' : 's'} de aprendizaje` };
    case 'id': return { nav: 'Jelajahi video dan panduan belajar', videos: `${videos} video tersedia`, guides: `${guides} panduan belajar` };
    case 'vi': return { nav: 'Xem video và bài hướng dẫn', videos: `${videos} video đã công bố`, guides: `${guides} bài hướng dẫn học tập` };
  }
}

export function AcademyBrowse({ locale, videos, guides }: { locale: SiteLocale; videos: number; guides: number }) {
  const text = browseLabels(locale, videos, guides);
  const actions = actionLabels[locale];
  return <nav className={styles.browse} aria-label={text.nav} lang={locale} data-academy-browse>
    <a className={styles.link} href="#curriculum-title"><span className={styles.copy}><span className={styles.label}>{actions.guides}</span><span className={styles.count}>{text.guides}</span></span><ArrowDown size={17} aria-hidden="true" /></a>
    <a className={styles.link} href="#academy-published-videos-title"><span className={styles.copy}><span className={styles.label}>{actions.videos}</span><span className={styles.count}>{text.videos}</span></span><ArrowDown size={17} aria-hidden="true" /></a>
  </nav>;
}
