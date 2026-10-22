import { BookOpen, Play } from 'lucide-react';
import type { PublishedVideo } from '@/lib/academy-videos';
import styles from './academy-media-jumps.module.css';

/** Native local jumps preserve the current list and learning-path query. */
export function AcademyMediaJumps({ videos }: { videos: readonly PublishedVideo[] }) {
  if (videos.length < 2) return null;
  return <nav className={styles.navigation} aria-label="영상·학습 바로가기" data-academy-media-jumps>
    {videos.map(video => <a key={video.key} href={`#video-${video.episodeLabel}`} aria-label={video.title}>
      <Play size={14} aria-hidden="true" /><span>EP.{video.episodeLabel}</span>
    </a>)}
    <a href="#lesson-summary"><BookOpen size={15} aria-hidden="true" /><span>학습 요약</span></a>
  </nav>;
}
