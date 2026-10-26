import { ArrowDown } from 'lucide-react';
import type { SiteLocale } from './locales';
import styles from './academy-browse.module.css';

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
  return <nav className={styles.browse} aria-label={text.nav} lang={locale} data-academy-browse>
    <a className={`text-link ${styles.link}`} href="#academy-published-videos-title">{text.videos}<ArrowDown size={15} aria-hidden="true" /></a>
    <a className={`text-link ${styles.link}`} href="#curriculum-title">{text.guides}<ArrowDown size={15} aria-hidden="true" /></a>
  </nav>;
}
