'use client';

import Link from '@/i18n/document-link';
import { ArrowRight } from 'lucide-react';
import { lessons } from '@/data/academy';
import { selectHomeAcademyContinuation } from '@/lib/academy-resume';
import { AcademyResumeLabel } from '@/i18n/academy-resume-label';
import { learningPathLabels } from '@/i18n/learning-path-labels';
import type { SiteLocale } from '@/i18n/locales';
import { MediaLanguageLabel } from '@/i18n/media-language';
import { LucianIcon } from '@/i18n/lucian-icon';
import { useAcademyResume } from './use-academy-resume';
import { useReadingProgress } from './use-reading-progress';
import { LearningBook, bookStop } from '@/i18n/voyage/learning-book';
import { OseyFeatureImage } from './osey-feature-image';
import { HomePortraitMotionControl, useHomePortraitMotion } from './home-portrait-motion';
import portraitStyles from './osey-feature-image.module.css';
import styles from '@/app/page.module.css';

export function HomeAcademyFeature({ locale = 'ko', guideSummaries }: { locale?: SiteLocale; guideSummaries: readonly { id: string; title: string; desc: string }[] }) {
  const portraitMotion = useHomePortraitMotion();
  const { lastVisitedId, context } = useAcademyResume();
  const { readIds } = useReadingProgress();
  const target = selectHomeAcademyContinuation(lastVisitedId, readIds, context);
  const { selection, path } = target;
  const lesson = target.kind === 'lesson' ? lessons.find(value => value.id === target.id) : null;
  const guide = target.kind === 'guide' ? guideSummaries.find(value => value.id === target.id) : null;
  const title = lesson?.title ?? guide?.title ?? (target.kind === 'checklist' ? '참여 전 확인 목록 읽기' : '전체 학습 목록');
  const subtitle = lesson?.subtitle ?? guide?.desc ?? (target.kind === 'checklist' ? '처음 알아보기 3편 읽음' : '8편 읽음');
  const action = target.kind === 'checklist' ? '참여 전 확인 목록 읽기'
    : target.kind === 'library' ? '전체 학습 목록'
    : target.kind === 'guide' ? '선택한 학습 순서 이어가기'
    : selection.mode === 'start' ? '학습 요약 읽기'
    : selection.mode === 'next' ? `다음 이야기 읽기 · ${target.id}` : `최근 학습 열기 · ${target.id}`;
  const position = path?.topic === 'overview' ? learningPathLabels[locale].overview.step(path.index + 1, path.total)
    : path ? learningPathLabels[locale].step(path.index + 1, path.total)
    : lesson ? `학습 가이드 ${lesson.id} / 08`
    : target.kind === 'checklist' ? '처음 알아보기 3편 읽음' : '8편 읽음';
  const episode = lesson?.youtubeUrl && lesson.videoEpisode ? String(lesson.videoEpisode).padStart(2, '0') : null;

  return <div className={portraitStyles.homeCard} ref={portraitMotion.wrapperRef} data-home-portrait-card>
  <Link className={`hero-feature ${styles.learningFeature}`} href={target.href}
    aria-labelledby="home-academy-action home-academy-title" aria-describedby={episode && lesson?.videoOriginalLanguage ? 'home-video-language' : undefined}
    data-learning-resume={selection.topic} data-home-academy-kind={target.kind} data-home-academy-mode={selection.mode}>
    <div className="feature-topline"><span>OSEY ACADEMY</span><span>{position}</span></div>
    <div className="feature-caption">
      <div><h2 id="home-academy-title">{title}</h2><p>{subtitle}</p></div>
      <span className={styles.lessonAction}><ArrowRight size={24} aria-hidden="true" /></span>
    </div>
    <div className="feature-status">
      <span className={styles.featureAction}>
        <LucianIcon name="book" size={14} animate="hover" />
        <span id="home-academy-action"><AcademyResumeLabel locale={locale} selection={selection}>{action}</AcademyResumeLabel></span>
      </span>
      {episode && lesson && <span>
        <span data-home-video-episode={episode}>EP.{episode} 영상 공개</span>
        {lesson.videoOriginalLanguage && <> · <MediaLanguageLabel locale={locale} sourceLanguage={lesson.videoOriginalLanguage} kind="video" id="home-video-language" /></>}
      </span>}
    </div>
    <OseyFeatureImage motion={portraitMotion} />
    <LearningBook stage={bookStop(path,selection.mode)} paused={portraitMotion.paused} />
  </Link>
  <HomePortraitMotionControl motion={portraitMotion} locale={locale} />
  </div>;
}
