import { ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';
import { lessons } from '@/data/academy';
import { getPublishedVideoNeighbors } from '@/lib/academy-videos';
import { AcademyLessonLink } from './academy-lesson-link';
import styles from './academy-video-navigation.module.css';

/** Video publication order never changes the reader's eight-guide sequence. */
export function AcademyVideoNavigation({ id }: { id: string }) {
  const { previous, next } = getPublishedVideoNeighbors(lessons, id);
  if (!previous && !next) return null;
  return <nav className={`academy-video-navigation ${styles.navigation}`} aria-label="공개 영상 이어보기" data-video-navigation={id}>
    {previous && <AcademyLessonLink id={previous.lessonId} videoKey={previous.key} className={`${styles.link} ${styles.previous}`}>
      <ArrowLeft size={19} aria-hidden="true" />
      <span><span className={styles.label}>이전 영상</span><strong><span className={styles.fullTitle}>{previous.title}</span><span className={styles.compactEpisode} aria-hidden="true">EP.{previous.episodeLabel}<span className={styles.compactTopic}>{previous.shortTitle || previous.title}</span></span></strong></span>
    </AcademyLessonLink>}
    {next && <AcademyLessonLink id={next.lessonId} videoKey={next.key} className={`${styles.link} ${styles.next}`}>
      <span><span className={styles.label}>다음 영상</span><strong><span className={styles.fullTitle}>{next.title}</span><span className={styles.compactEpisode} aria-hidden="true">EP.{next.episodeLabel}<span className={styles.compactTopic}>{next.shortTitle || next.title}</span></span></strong></span>
      <ArrowRight size={19} aria-hidden="true" />
    </AcademyLessonLink>}
    {!next && <a href="#lesson-summary" className={`${styles.link} ${styles.next}`}>
      <span><strong><span className={styles.fullTitle}>학습 요약 읽기</span><span className={styles.compactEpisode} aria-hidden="true">요약 읽기</span></strong></span>
      <ArrowDown size={19} aria-hidden="true" />
    </a>}
  </nav>;
}
