import Link from '@/i18n/document-link';
import type { ReactNode } from 'react';
import { AcademyVideoDuration } from '@/i18n/academy-time-labels';
import { MediaLanguageLabel, type MediaLanguage } from '@/i18n/media-language';
import { SummaryJump } from '@/i18n/summary-jump';
import { youtubeVideoId } from '@/lib/safety';
import { ArrowUpRight } from 'lucide-react';
import { YouTubeEmbed } from './youtube-embed';
import styles from './video-player.module.css';

type VideoPlayerProps = {
  url: string | null;
  title: string;
  aspect?: 'portrait' | 'landscape';
  originalLanguage?: MediaLanguage;
  inquiryHref?: string;
  languageLabelId?: string;
  anchorId?: string;
  episodeLabel?: string;
  titleAlreadyShown?: boolean;
  durationSeconds?: number;
  shortTitle?: string;
  navigation?: ReactNode;
  notice?: string;
};

export function VideoPlayer({ url, title, aspect = 'landscape', originalLanguage, inquiryHref, languageLabelId = 'video-original-language', anchorId, episodeLabel, titleAlreadyShown = false, durationSeconds, shortTitle, navigation, notice }: VideoPlayerProps) {
  const id = url && youtubeVideoId(url);
  if (!id) return <div className={styles.pending}><span className="quiet-label">영상 공개 준비 중</span><p>지금은 아래 학습 요약을 먼저 읽어보세요</p></div>;
  const compactTitle = episodeLabel && (titleAlreadyShown || shortTitle);
  return <section id={anchorId} tabIndex={anchorId ? -1 : undefined} className={`${styles.video}${aspect === 'portrait' ? ` ${styles.portraitVideo}` : ''}`} aria-label="설명 영상" data-video-player data-academy-video-anchor={anchorId || undefined}>
    <div className={`${styles.header}${compactTitle ? ` ${styles.compactHeader}` : ''}`} data-video-header>
      <p className={`${styles.title}${compactTitle ? ` ${styles.episode}` : ''}`} data-video-title>{compactTitle ? <>EP.{episodeLabel}{shortTitle && <span className={styles.topic}>{shortTitle}</span>}</> : title}</p>
      {(originalLanguage || durationSeconds) && <p className={styles.language}>{originalLanguage && <MediaLanguageLabel locale="ko" sourceLanguage={originalLanguage} kind="video" id={languageLabelId} />}{originalLanguage && durationSeconds && <span aria-hidden="true"> · </span>}<AcademyVideoDuration locale="ko" seconds={durationSeconds} className={styles.duration} plain={Boolean(originalLanguage)} /></p>}
      <SummaryJump locale="ko" videoFragment={episodeLabel ? `#video-${episodeLabel}` : undefined} />
    </div>
    {notice && <p className={styles.notice} data-video-notice>{notice}</p>}
    <YouTubeEmbed key={id} videoId={id} title={title} describedBy={originalLanguage ? languageLabelId : undefined} className={`youtube-player ${styles.frame}`} />
    {navigation}
    <div className={styles.links} data-video-actions>
      <a aria-describedby={originalLanguage ? languageLabelId : undefined} href={`https://www.youtube.com/watch?v=${id}`} target="_blank" rel="noopener noreferrer">YouTube에서 보기<ArrowUpRight size={16} aria-hidden="true" /><span className="sr-only"> · 새 탭에서 열림</span></a>
      {inquiryHref && <Link href={inquiryHref} data-video-inquiry>이 영상에 대해 문의하기</Link>}
      <span>재생이 안 되면 YouTube에서 확인해 주세요.</span>
    </div>
  </section>;
}
