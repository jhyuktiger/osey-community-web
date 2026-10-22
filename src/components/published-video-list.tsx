import { ArrowUpRight, Play } from 'lucide-react';
import { lessons } from '@/data/academy';
import { getPublishedVideos } from '@/lib/academy-videos';
import { MediaLanguageLabel } from '@/i18n/media-language';
import { AcademyLessonLink } from './academy-lesson-link';
import styles from './published-video-list.module.css';

export function PublishedVideoList({ id, className = '', showLatest = false }: { id: string; className?: string; showLatest?: boolean }) {
  const published = getPublishedVideos(lessons);
  if (!published.length) return null;
  const latestKey = showLatest ? published.at(-1)?.key : undefined;

  return <section className={`${styles.section} ${className}`} aria-labelledby={`${id}-title`} data-published-videos>
    <h2 id={`${id}-title`} className={styles.heading}>공개 영상</h2>
    <ul className={styles.list}>
      {published.map(video => <li key={video.key} data-video-key={video.key} data-video-episode={video.episodeLabel.includes('-') ? video.episodeLabel : video.videoEpisode} data-video-guide-id={video.lessonId}>
        <AcademyLessonLink id={video.lessonId} videoKey={video.key} className={styles.link}>
          <Play className={styles.play} size={18} aria-hidden="true" />
          <div className={styles.copy}>
            <h3 className={styles.title}>{video.title}</h3>
            {video.key === latestKey ? <div className={styles.metadata}>
              <span className={styles.latest} data-latest-published>최근 공개</span>
              {video.originalLanguage && <MediaLanguageLabel locale="ko" sourceLanguage={video.originalLanguage} kind="video" />}
            </div> : video.originalLanguage && <MediaLanguageLabel locale="ko" sourceLanguage={video.originalLanguage} kind="video" />}
          </div>
          <span className={styles.cue}><span>영상·요약 보기</span><ArrowUpRight size={18} aria-hidden="true" /></span>
        </AcademyLessonLink>
      </li>)}
    </ul>
  </section>;
}
