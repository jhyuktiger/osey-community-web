import { ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';
import Link from '@/i18n/document-link';
import { lessons } from '@/data/academy';
import { getPublishedVideoNeighbors } from '@/lib/academy-videos';
import { AcademyLessonLink } from './academy-lesson-link';
import { AcademyVideoDuration } from '@/i18n/academy-time-labels';
import styles from './academy-video-navigation.module.css';

/** Video publication order never changes the reader's eight-guide sequence. */
export function AcademyVideoNavigation({ id, placement = 'player' }: { id: string; placement?: 'player' | 'footer' }) {
  const { previous, next } = getPublishedVideoNeighbors(lessons, id);
  if (!previous && !next) return null;
  return <nav className={`academy-video-navigation ${styles.navigation}`} aria-label="공개 영상 이어보기" data-video-navigation={placement === 'player' ? id : undefined} data-footer-video-navigation={placement === 'footer' ? id : undefined}>
    {previous && <AcademyLessonLink id={previous.lessonId} videoKey={previous.key} className={`${styles.link} ${styles.previous}`}>
      <ArrowLeft size={19} aria-hidden="true" />
      <span><span className={styles.label}>이전 영상</span><strong><span className={styles.fullTitle}>{previous.title}</span><span className={styles.compactEpisode} aria-hidden="true">EP.{previous.episodeLabel}<span className={styles.compactTopic}>{previous.shortTitle || previous.title}</span></span></strong><AcademyVideoDuration locale="ko" seconds={previous.durationSeconds} className={styles.duration} /></span>
    </AcademyLessonLink>}
    {next && <AcademyLessonLink id={next.lessonId} videoKey={next.key} className={`${styles.link} ${styles.next}`}>
      <span><span className={styles.label}>다음 영상</span><strong><span className={styles.fullTitle}>{next.title}</span><span className={styles.compactEpisode} aria-hidden="true">EP.{next.episodeLabel}<span className={styles.compactTopic}>{next.shortTitle || next.title}</span></span></strong><AcademyVideoDuration locale="ko" seconds={next.durationSeconds} className={styles.duration} /></span>
      <ArrowRight size={19} aria-hidden="true" />
    </AcademyLessonLink>}
    {!next && <div className={styles.terminal} data-video-terminal>
      <p>현재 마지막 공개 영상입니다</p>
      <Link href="/start#participation-checklist" className={styles.checklist}><span>참여 전 확인 목록</span><ArrowRight size={16} aria-hidden="true" /></Link>
      <Link href="/academy#academy-published-videos-title">전체 영상 보기<ArrowRight size={16} aria-hidden="true" /></Link>
      <a href="#lesson-summary">학습 요약 읽기<ArrowDown size={16} aria-hidden="true" /></a>
    </div>}
  </nav>;
}
