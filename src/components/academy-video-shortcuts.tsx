'use client';

import { ArrowUpRight, Play } from 'lucide-react';
import { lessons } from '@/data/academy';
import { HomeRecentVideoLabel } from '@/i18n/home-content-panel';
import { getPublishedVideos } from '@/lib/academy-videos';
import { AcademyVideoDuration } from '@/i18n/academy-time-labels';
import { MediaLanguageLabel } from '@/i18n/media-language';
import { useAcademyRecentVideo } from '@/i18n/use-academy-recent-video';
import { AcademyLessonLink } from './academy-lesson-link';
import styles from './academy-video-shortcuts.module.css';

export function AcademyFirstVideoLink({ onlyWhenRecent = false }: { onlyWhenRecent?: boolean }) {
  const { videoKey } = useAcademyRecentVideo();
  const first = getPublishedVideos(lessons)[0];
  if (!first || (onlyWhenRecent && (!videoKey || videoKey === first.key))) return null;
  return <div data-first-video-shortcut><AcademyLessonLink id={first.lessonId} videoKey={first.key} className={styles.link}>
    <Play size={15} aria-hidden="true" />
    <span className={styles.copy}>
      <span>첫 영상 보기</span>
      <span className={styles.detail}>EP.{first.episodeLabel} · <AcademyVideoDuration locale="ko" seconds={first.durationSeconds} plain /></span>
      {first.originalLanguage && <MediaLanguageLabel locale="ko" sourceLanguage={first.originalLanguage} kind="video" className={styles.language} />}
    </span>
    <ArrowUpRight size={16} aria-hidden="true" />
  </AcademyLessonLink></div>;
}

export function AcademyRecentVideoLink({ fallbackToFirst = false, home = false }: { fallbackToFirst?: boolean; home?: boolean }) {
  const { videoKey } = useAcademyRecentVideo();
  const published = getPublishedVideos(lessons);
  const video = published.find(value => value.key === videoKey);
  if (home && video && video.key === published.at(-1)?.key) return null;
  if (!video) return fallbackToFirst ? <AcademyFirstVideoLink /> : null;
  const link = <AcademyLessonLink id={video.lessonId} videoKey={video.key} className={`${styles.link}${home ? ` ${styles.homeLink}` : ''}`}>
    <Play size={15} aria-hidden="true" />
    <span className={styles.copy}>
      <span className={styles.detail} aria-hidden="true">EP.{video.episodeLabel} · {video.shortTitle || video.title}</span>
      <span className="sr-only">{video.title}</span>
      {video.originalLanguage && <MediaLanguageLabel locale="ko" sourceLanguage={video.originalLanguage} kind="video" className={styles.language} />}
    </span>
    <ArrowUpRight size={16} aria-hidden="true" />
  </AcademyLessonLink>;
  if (home) return <details className={styles.homeDisclosure} data-recent-video-shortcut={video.key}>
    <summary><HomeRecentVideoLabel locale="ko" /></summary>{link}
  </details>;
  return <div data-recent-video-shortcut={video.key}><AcademyLessonLink id={video.lessonId} videoKey={video.key} className={styles.link}>
    <Play size={15} aria-hidden="true" />
    <span className={styles.copy}>
      <span>최근 연 영상 다시 열기</span>
      <span className={styles.detail} aria-hidden="true">EP.{video.episodeLabel} · {video.shortTitle || video.title}</span>
      <span className="sr-only">{video.title}</span>
      {video.originalLanguage && <MediaLanguageLabel locale="ko" sourceLanguage={video.originalLanguage} kind="video" className={styles.language} />}
    </span>
    <ArrowUpRight size={16} aria-hidden="true" />
  </AcademyLessonLink></div>;
}
