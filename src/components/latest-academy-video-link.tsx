import { ArrowUpRight, Play } from 'lucide-react';
import { lessons } from '@/data/academy';
import { getPublishedVideos } from '@/lib/academy-videos';
import { AcademyLessonLink } from './academy-lesson-link';
import styles from './latest-academy-video-link.module.css';

export function LatestAcademyVideoLink() {
  const latest = getPublishedVideos(lessons).at(-1);
  if (!latest) return null;

  return <div data-latest-video-shortcut><AcademyLessonLink id={latest.lessonId} videoKey={latest.key} className={styles.link}>
    <Play size={15} aria-hidden="true" />
    <span className="sr-only">{latest.title}</span>
    <span className={styles.copy} aria-hidden="true"><span className={styles.label}>최근 공개 · EP.{latest.episodeLabel}</span><strong>{latest.shortTitle || latest.title}</strong></span>
    <ArrowUpRight size={16} aria-hidden="true" />
  </AcademyLessonLink></div>;
}
