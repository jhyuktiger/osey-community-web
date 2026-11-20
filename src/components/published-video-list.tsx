import { ArrowUpRight } from 'lucide-react';
import { lessons } from '@/data/academy';
import { getPublishedVideos } from '@/lib/academy-videos';
import { AcademyVideoDuration } from '@/i18n/academy-time-labels';
import { MediaLanguageLabel } from '@/i18n/media-language';
import { AcademyLessonLink } from './academy-lesson-link';
import { ExternalResource } from './ui';
import styles from './published-video-list.module.css';

export function PublishedVideoList({ id, className = '', showLatest = false, channelUrl, showHeading = true }: { id: string; className?: string; showLatest?: boolean; channelUrl?: string; showHeading?: boolean }) {
  const published = getPublishedVideos(lessons);
  if (!published.length) return null;
  const latestKey = showLatest ? published.at(-1)?.key : undefined;

  return <section className={`${styles.section} ${className}`} aria-labelledby={`${id}-title`} data-published-videos>
    {(showHeading || channelUrl) && <div className={styles.headingRow}>
      {showHeading && <h2 id={`${id}-title`} tabIndex={-1} className={styles.heading}>공개 영상</h2>}
      {channelUrl && <span data-published-channel><ExternalResource href={channelUrl} className={styles.channelLink}>OSEY YouTube</ExternalResource></span>}
    </div>}
    <ul className={styles.list}>
      {published.map(video => <li key={video.key} data-video-key={video.key} data-video-episode={video.episodeLabel.includes('-') ? video.episodeLabel : video.videoEpisode} data-video-guide-id={video.lessonId}>
        <AcademyLessonLink prefetchPolicy="intent" id={video.lessonId} videoKey={video.key} className={styles.link}>
          <div className={styles.copy}>
            <h3 className={styles.title}>
              <span className={styles.scanTitle} aria-hidden="true"><span className={styles.episode}>EP.{video.episodeLabel}</span><span data-published-short-title>{video.shortTitle || video.title}</span></span>
              <span className="sr-only">{video.title}</span>
            </h3>
            <div className={styles.metadata}>
              {video.key === latestKey && <span className={styles.latest} data-latest-published>최근 공개</span>}
              {video.originalLanguage && <MediaLanguageLabel locale="ko" sourceLanguage={video.originalLanguage} kind="video" />}
              <AcademyVideoDuration locale="ko" seconds={video.durationSeconds} className={styles.duration} />
              <span className={styles.mobilePurpose} aria-hidden="true" data-published-purpose>영상·요약</span>
            </div>
          </div>
          <span className={styles.cue}><span>영상·요약 보기</span><ArrowUpRight size={18} aria-hidden="true" /></span>
        </AcademyLessonLink>
      </li>)}
    </ul>
  </section>;
}
