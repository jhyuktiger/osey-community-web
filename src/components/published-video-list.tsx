import { ArrowUpRight, Play } from 'lucide-react';
import { lessons } from '@/data/academy';
import { getPublishedLessons } from '@/lib/academy-videos';
import { MediaLanguageLabel } from '@/i18n/media-language';
import { AcademyLessonLink } from './academy-lesson-link';
import styles from './published-video-list.module.css';

export function PublishedVideoList({ id, className = '', showLatest = false }: { id: string; className?: string; showLatest?: boolean }) {
  const published = getPublishedLessons(lessons);
  if (!published.length) return null;
  const latestId = showLatest ? published.at(-1)?.id : undefined;

  return <section className={`${styles.section} ${className}`} aria-labelledby={`${id}-title`} data-published-videos>
    <h2 id={`${id}-title`} className={styles.heading}>공개 영상</h2>
    <ul className={styles.list}>
      {published.map(lesson => <li key={lesson.id} data-video-episode={lesson.videoEpisode} data-video-guide-id={lesson.id}>
        <AcademyLessonLink id={lesson.id} className={styles.link}>
          <Play className={styles.play} size={18} aria-hidden="true" />
          <div className={styles.copy}>
            <h3 className={styles.title}>{lesson.videoTitle || lesson.title}</h3>
            {lesson.id === latestId ? <div className={styles.metadata}>
              <span className={styles.latest} data-latest-published>최근 공개</span>
              {lesson.videoOriginalLanguage && <MediaLanguageLabel locale="ko" sourceLanguage={lesson.videoOriginalLanguage} kind="video" />}
            </div> : lesson.videoOriginalLanguage && <MediaLanguageLabel locale="ko" sourceLanguage={lesson.videoOriginalLanguage} kind="video" />}
          </div>
          <span className={styles.cue}><span>영상·요약 보기</span><ArrowUpRight size={18} aria-hidden="true" /></span>
        </AcademyLessonLink>
      </li>)}
    </ul>
  </section>;
}
