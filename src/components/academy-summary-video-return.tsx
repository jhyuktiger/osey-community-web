'use client';

import { Suspense } from 'react';
import { ArrowUp } from 'lucide-react';
import type { PublishedVideo } from '@/lib/academy-videos';
import { useAcademyLessonNavigation } from './use-academy-lesson-navigation';
import styles from './academy-summary-video-return.module.css';

type SummaryReturnProps = { id: string; videos: readonly Pick<PublishedVideo, 'key' | 'episodeLabel'>[] };

export function AcademySummaryVideoReturn(props: SummaryReturnProps) {
  if (!props.videos.length) return null;
  return <Suspense fallback={<PlayerReturn episodeLabel={props.videos[0].episodeLabel} />}><ActivePlayerReturn {...props} /></Suspense>;
}

function ActivePlayerReturn({ id, videos }: SummaryReturnProps) {
  const { videoKey } = useAcademyLessonNavigation(id);
  const video = videos.find(item => item.key === videoKey) ?? videos[0];
  return <PlayerReturn episodeLabel={video.episodeLabel} />;
}

function PlayerReturn({ episodeLabel }: { episodeLabel: string }) {
  return <a href={`#video-${episodeLabel}`} className={styles.link} data-summary-video-return>
    <ArrowUp size={16} aria-hidden="true" /><span>영상으로 돌아가기</span><span className={styles.episode}>EP.{episodeLabel}</span>
  </a>;
}
