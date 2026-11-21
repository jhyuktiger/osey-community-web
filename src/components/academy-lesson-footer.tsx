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
  const { videoKey, mode, learningTopic } = useAcademyLessonNavigation(props.id);
  return <FooterLayout {...props} videoKey={videoKey} mode={mode} showOverviewReading={learningTopic === 'overview'} />;
}

function FooterLayout({ videos, readingNavigation, videoKey, mode, showOverviewReading = false }: FooterProps & { videoKey: string | null; mode: 'video' | 'reading'; showOverviewReading?: boolean }) {
  const video = videos.find(item => item.key === videoKey);
  return <div className={styles.footer} data-academy-lesson-footer data-continuation-mode={mode} data-active-video={video?.key}>
    {mode === 'video' && video ? <>
      {video.navigation}
      <p className={styles.sequenceNote} data-academy-sequence-note>영상은 공개 순서로, 글은 학습 순서로 이어집니다.</p>
      {showOverviewReading ? <div className={styles.overviewReading} data-reading-sequence data-reading-continuation="overview">
        {readingNavigation}
      </div> : <details className={styles.reading} data-reading-sequence>
        <summary>학습 가이드 순서로 읽기</summary>
        {readingNavigation}
      </details>}
    </> : readingNavigation}
  </div>;
}
