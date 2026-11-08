import { ArrowUpRight, Play } from 'lucide-react';
import { lessons } from '@/data/academy';
import { getPublishedVideos } from '@/lib/academy-videos';
import { MediaLanguageLabel } from '@/i18n/media-language';
import { AcademyLessonLink } from './academy-lesson-link';
import styles from './latest-academy-video-link.module.css';

export function LatestAcademyVideoLink({ home = false }: { home?: boolean }) {
  const latest = getPublishedVideos(lessons).at(-1);
  if (!latest) return null;

  return <div data-latest-video-shortcut><AcademyLessonLink id={latest.lessonId} videoKey={latest.key} className={`${styles.link}${home ? ` ${styles.home}` : ''}`}>
    <Play size={15} aria-hidden="true" />
    <span className="sr-only">{latest.title}</span>
    <span className={styles.copy}>
      <span className={styles.label} aria-hidden="true">최근 공개 · EP.{latest.episodeLabel}</span>
      <strong aria-hidden="true">{latest.shortTitle || latest.title}</strong>
      {latest.originalLanguage && <MediaLanguageLabel locale="ko" sourceLanguage={latest.originalLanguage} kind="video" className={styles.language} />}
    </span>
    <ArrowUpRight size={16} aria-hidden="true" />
  </AcademyLessonLink></div>;
}
