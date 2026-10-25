'use client';

import { Suspense, type ReactNode } from 'react';
import { useAcademyLessonNavigation } from './use-academy-lesson-navigation';
import styles from './academy-lesson-footer.module.css';

type FooterVideo = { key: string; navigation: ReactNode };
type FooterProps = { id: string; videos: readonly FooterVideo[]; readingNavigation: ReactNode };

/** Compose the unchanged reading paths beside the active publication sequence. */
export function AcademyLessonFooter(props: FooterProps) {
  return <Suspense fallback={<FooterLayout {...props} videoKey={props.videos[0]?.key ?? null} mode={props.videos.length ? 'video' : 'reading'} />}>
    <ActiveFooter {...props} />
  </Suspense>;
}

function ActiveFooter(props: FooterProps) {
  const { videoKey, mode } = useAcademyLessonNavigation(props.id);
  return <FooterLayout {...props} videoKey={videoKey} mode={mode} />;
}

function FooterLayout({ videos, readingNavigation, videoKey, mode }: FooterProps & { videoKey: string | null; mode: 'video' | 'reading' }) {
  const video = videos.find(item => item.key === videoKey);
  return <div className={styles.footer} data-academy-lesson-footer data-continuation-mode={mode} data-active-video={video?.key}>
    {mode === 'video' && video ? <>
      {video.navigation}
      <details className={styles.reading} data-reading-sequence>
        <summary>학습 가이드 순서로 읽기</summary>
        {readingNavigation}
      </details>
    </> : readingNavigation}
  </div>;
}
