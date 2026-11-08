'use client';
import { AcademyReadingTime } from '@/i18n/academy-time-labels';
import { academyReadingMinutes } from '@/lib/academy-time';
import { MediaLanguageLabel } from '@/i18n/media-language';
import { AcademyReadingLabel } from '@/i18n/learning-count-labels';
import { AcademyVideoConnection } from '@/i18n/academy-video-connection';
import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowUpRight, Search, BookOpen, Check } from 'lucide-react';
import { lessons } from '@/data/academy';
import { matchesQuery } from '@/lib/search';
import { academyLessonSearchText, readingUpdateSearchText } from '@/lib/academy-search';
import { getPublishedLessons, getPublishedVideos } from '@/lib/academy-videos';
import { useReadingProgress } from './use-reading-progress';
import { useAcademyResume } from './use-academy-resume';
import { selectAcademyResume } from '@/lib/academy-resume';
import { SelectionHighlight } from './selection-highlight';
import { AcademyResultLink } from './academy-result-link';
import { AcademyListRestore } from './academy-list-restore';
import { AcademyLessonIdentity } from './academy-lesson-identity';
import { academyListReturnTarget, getAcademyReturnTarget } from '@/lib/academy-return';
import { externalHistoryData } from '@/lib/history-state';
import { initialSearchDraft } from '@/lib/initial-search-draft';
import './academy-progress.css';
import styles from './academy-rows.module.css';
import emptyStyles from './academy-empty-actions.module.css';

function AcademyUrlRestore({ restore }: { restore: () => void }) {
  const query = useSearchParams().toString();
  useEffect(() => { restore(); }, [query, restore]);
  return null;
}

const subscribeToClientRender = () => () => {};
const clientRenderSnapshot = () => true;
const serverRenderSnapshot = () => false;
const publishedEpisodes = new Map(getPublishedLessons(lessons).map(lesson => [lesson.id, lesson.videoEpisode!]));
const publishedVideos = getPublishedVideos(lessons);

export function AcademyLibrary() {
  // Keep the SSR curriculum's input node throughout hydration. Only a new
  // client navigation mount needs destination params before transition capture.
  const clientRender = useSyncExternalStore(subscribeToClientRender, clientRenderSnapshot, serverRenderSnapshot);
  const [clientNavigation] = useState(clientRender);
  return clientNavigation ? <Suspense fallback={null}><AcademyClientLibrary /></Suspense> : <AcademyCurriculum />;
}

function AcademyClientLibrary() {
  const params = useSearchParams().toString();
  return <AcademyCurriculum initialTarget={getAcademyReturnTarget(`/academy?${params}`)} readyOnMount />;
}

function AcademyCurriculum({ initialTarget = '/academy', readyOnMount = false }: { initialTarget?: string; readyOnMount?: boolean }) {
  const initial = new URLSearchParams(initialTarget.split('?')[1]);
  const [query, setQuery] = useState(initial.get('q') || '');
  const [category, setCategory] = useState(initial.get('category') || '전체');
  const [initialized, setInitialized] = useState(readyOnMount);
  const filters = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const resultList = useRef<HTMLDivElement>(null);
  const pendingTopic = useRef<{ category: string; query: string } | null>(null);
  const topicAnimation = useRef<Animation | null>(null);
  const lastAppliedUrl = useRef<string | null>(null);
  const { readIds, storageAvailable } = useReadingProgress();
  const { lastVisitedId, context } = useAcademyResume();
  const resume = selectAcademyResume(lastVisitedId, readIds, context);
  const resumeId = resume.mode === 'resume' ? resume.primaryId : null;
  const readCount = readIds.length;
  const returnTo = academyListReturnTarget({ q: query, category });
  const cancelTopicTransition = useCallback(() => {
    pendingTopic.current = null;
    topicAnimation.current?.cancel();
    topicAnimation.current = null;
  }, []);
  const selectTopic = (value: string) => {
    if (value === category) return;
    cancelTopicTransition();
    pendingTopic.current = { category: value, query };
    setCategory(value);
  };
  const restore = useCallback(() => {
    cancelTopicTransition();
    lastAppliedUrl.current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    const target = getAcademyReturnTarget(`${window.location.pathname}${window.location.search}`);
    const params = new URLSearchParams(target.split('?')[1]);
    setQuery(params.get('q') || '');
    setCategory(params.get('category') || '전체');
  }, [cancelTopicTransition]);
  const restoreNavigation = useCallback(() => {
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    // Initial Suspense restoration and our own URL echoes must not replace a
    // newer native draft or local edit with the same destination's old query.
    if (currentUrl !== lastAppliedUrl.current) restore();
  }, [restore]);
  useLayoutEffect(() => {
    lastAppliedUrl.current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    // New client mounts already received their destination params. Only the
    // original SSR input can contain native typing from before hydration.
    if (readyOnMount) return;
    const draft = initialSearchDraft(search.current);
    const target = getAcademyReturnTarget(`${window.location.pathname}${window.location.search}`);
    const params = new URLSearchParams(target.split('?')[1]);
    setQuery(draft === null ? params.get('q') || '' : draft);
    setCategory(params.get('category') || '전체');
    setInitialized(true);
  }, [readyOnMount]);
  useEffect(() => {
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [restore]);
  useEffect(() => {
    if (!initialized) return;
    lastAppliedUrl.current = `${returnTo}${window.location.hash}`;
    window.history.replaceState(externalHistoryData(window.history.state), '', lastAppliedUrl.current);
  }, [returnTo, initialized]);
  const results = lessons.filter(lesson => (category === '전체' || lesson.category === category) && matchesQuery(academyLessonSearchText(lesson, publishedVideos), query));
  useEffect(() => {
    const intent = pendingTopic.current;
    pendingTopic.current = null;
    // Only an explicit topic choice may soften this commit. Query edits and
    // URL restoration keep the same list node without replaying an entrance.
    if (!intent || intent.category !== category || intent.query !== query || !results.length) return;
    const list = resultList.current;
    if (!list || typeof list.animate !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    try {
      topicAnimation.current = list.animate([{ opacity: .78 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' });
    } catch {
      // Animation support must never block filtering or leave results hidden.
      topicAnimation.current = null;
    }
  }, [category, query, results.length]);
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const cancelForReducedMotion = () => { if (motion.matches) cancelTopicTransition(); };
    motion.addEventListener('change', cancelForReducedMotion);
    window.addEventListener('pagehide', cancelTopicTransition);
    return () => {
      motion.removeEventListener('change', cancelForReducedMotion);
      window.removeEventListener('pagehide', cancelTopicTransition);
      cancelTopicTransition();
    };
  }, [cancelTopicTransition]);
  return <section className="academy-curriculum" aria-labelledby="curriculum-title">
    <Suspense fallback={null}><AcademyUrlRestore restore={restoreNavigation} /></Suspense>
    <div className="section-heading"><div><h2 id="curriculum-title" tabIndex={-1}>학습 가이드</h2></div><p>순서대로 읽거나 주제를 골라보세요.</p></div>
    <div className="academy-reading-progress">
      <div className="academy-reading-summary">
        <p className="academy-reading-count" aria-live="polite" aria-atomic="true"><AcademyReadingLabel locale="ko" read={readCount} total={lessons.length} /></p>
        <p className="academy-reading-note" role="status">{storageAvailable ? '학습 체크는 이 기기에만 저장됩니다. 영상 시청 인증과는 별개입니다.' : '저장 공간을 사용할 수 없어 현재 화면에서만 체크가 유지됩니다.'}</p>
      </div>
      <div className="academy-reading-track" role="progressbar" aria-label="학습 내용 읽기 진행" aria-valuemin={0} aria-valuemax={lessons.length} aria-valuenow={readCount} aria-valuetext={`${readCount}/${lessons.length}편 읽음`}><span style={{ transform: `scaleX(${readCount / lessons.length})` }} /></div>
    </div>
    <p className={styles.timeNote}>읽기 시간은 요약 분량을 기준으로 한 예상입니다.</p>
    <div className="academy-tools"><div ref={filters} className="filter-pills selection-group selection-pills" role="group" aria-label="학습 주제"><SelectionHighlight container={filters} value={category} />{['전체','프로젝트','ODS·참여','사업 구상'].map(value=><button key={value} aria-pressed={category===value} onClick={()=>selectTopic(value)}>{value}</button>)}</div><div className="search-field"><Search size={18} aria-hidden="true" /><label className="sr-only" htmlFor="academy-search">학습 내용 검색</label><input ref={search} id="academy-search" type="search" maxLength={160} placeholder="궁금한 학습 내용 검색" value={query} onChange={event=>{cancelTopicTransition();setQuery(event.target.value);}} /></div></div>
    <p className="result-count" role="status">학습 내용 <strong>{results.length}</strong> / 8편</p>
    <div ref={resultList} className="lesson-list" data-academy-results>{results.map(lesson => {
      const isResume = lesson.id === resumeId;
      const videoEpisode = publishedEpisodes.get(lesson.id);
      const matchingUpdate = query.trim() ? lesson.readingUpdates?.find(update => matchesQuery(readingUpdateSearchText(update), query)) : undefined;
      return <article key={lesson.id} data-lesson-id={lesson.id} data-resume-lesson={isResume ? lesson.id : undefined} className={`${styles.lessonRow}${isResume ? ` ${styles.resumeRow}` : ''}`}>
        <AcademyResultLink className={`lesson-link ${styles.lessonLink}`} id={lesson.id} returnTo={returnTo} readingAnchor={matchingUpdate?.id} aria-labelledby={`lesson-title-${lesson.id}`} aria-describedby={[`lesson-time-${lesson.id}`, isResume ? `lesson-resume-${lesson.id}` : null, videoEpisode ? `lesson-video-${lesson.id}` : null, lesson.youtubeUrl && lesson.videoOriginalLanguage ? `lesson-language-${lesson.id}` : null].filter(Boolean).join(" ") || undefined}>
          <AcademyLessonIdentity id={lesson.id} part="number"><span className="lesson-index">{lesson.id}</span></AcademyLessonIdentity>
          <div className={styles.lessonCopy}>
            <div className="lesson-meta">
              <p className="lesson-category"><span>학습 가이드</span> · {lesson.category}</p>
              {readIds.some(id => id === lesson.id) && <span className="lesson-read-badge"><Check size={12} aria-hidden="true" />읽음</span>}
              {isResume && <span id={`lesson-resume-${lesson.id}`} className={styles.resumeBadge}><BookOpen size={13} aria-hidden="true" />최근 학습</span>}
            </div>
            <AcademyLessonIdentity id={lesson.id} part="title"><h3 id={`lesson-title-${lesson.id}`}>{lesson.title}</h3></AcademyLessonIdentity>
            <p>{lesson.subtitle}</p>{lesson.readingUpdates?.map(update => <p key={update.id} className={styles.readingUpdate}>{update.title}</p>)}
            {videoEpisode && <AcademyVideoConnection locale="ko" episode={videoEpisode} episodeLabels={publishedVideos.filter(video => video.lessonId === lesson.id).map(video => video.episodeLabel)} id={`lesson-video-${lesson.id}`} className={styles.videoConnection} />}
          </div>
          <div className="lesson-availability"><AcademyReadingTime locale="ko" minutes={academyReadingMinutes(lesson)} id={`lesson-time-${lesson.id}`} className={styles.readingTime} />{lesson.youtubeUrl && lesson.videoOriginalLanguage && <MediaLanguageLabel locale="ko" sourceLanguage={lesson.videoOriginalLanguage} kind="video" id={`lesson-language-${lesson.id}`} />}<span className={`text-link ${styles.readingCue}`}><BookOpen size={15} aria-hidden="true" />학습 가이드 읽기<ArrowUpRight size={17} aria-hidden="true" /></span></div>
        </AcademyResultLink>
      </article>;
    })}</div>
    {!results.length&&<div className="empty-state"><h3>일치하는 학습 내용이 없어요.</h3><p>다른 검색어를 사용하거나 전체 주제로 돌아가 보세요.</p><div className={emptyStyles.actions}>
      {query.trim() && <button type="button" className="button secondary" data-academy-clear-query onClick={()=>{cancelTopicTransition();setQuery('');search.current?.focus({preventScroll:true});}}>검색어만 지우기</button>}
      <button type="button" className={emptyStyles.reset} data-academy-reset-all onClick={()=>{cancelTopicTransition();setQuery('');setCategory('전체');search.current?.focus({preventScroll:true});}}>전체 조건 초기화</button>
    </div></div>}
    <AcademyListRestore ready={initialized} alignInitialFragment={!readyOnMount} />
  </section>;
}
