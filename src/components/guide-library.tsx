'use client';

import { Fragment, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link from '@/i18n/document-link';
import { useSearchParams } from 'next/navigation';
import { ArrowDown, ArrowUpRight, BookOpen, Bookmark, ChevronDown, LayoutGrid, List, RotateCcw, Search, X } from 'lucide-react';
import { guides, stages, topics } from '@/data/content';
import { clearedFilter, filterGuides, getFilterRecoveries, type GuideFilters, type RecoverableFilter } from '@/lib/guide-filters';
import { GuideBookmark } from '@/components/guide-bookmark';
import { useGuideBookmarks } from '@/components/use-guide-bookmarks';
import { useGuideReadingResume } from '@/components/use-guide-reading-resume';
import { ShareButton } from '@/components/share-button';
import { GuideFiltersPanel } from '@/components/guide-filters-panel';
import { GuideFilterChoice } from '@/components/guide-filter-choice';
import { GuideResultLink } from '@/components/guide-result-link';
import { GuideListRestore } from '@/components/guide-list-restore';
import { guideListReturnTarget } from '@/lib/guide-return';
import { useCatalogUrlState } from '@/i18n/use-catalog-url-state';
import { initialSearchDraft } from '@/lib/initial-search-draft';
import { guideResultsScrollTarget } from '@/lib/guide-results-viewport';
import { faqSearchHref } from '@/lib/faq-search-query';
import { GuideToolsReturn } from '@/i18n/guide-tools-return';
import { ReadingTimeLabel } from '@/i18n/quantity-label-components';
import { GuideCountSummary, GuideFilterNote, GuideRecoveryCount, ViewResultsLabel } from '@/i18n/search-count-components';
import { isBitcoinGuideQuery } from '@/i18n/guide-discovery';
import { GuidePreviewMore, GuidePreviewNote } from '@/i18n/guide-preview-labels';
import emptyStyles from './guide-empty.module.css';

type LibraryState = GuideFilters & { view: 'grid' | 'list'; expanded: boolean };
const GUIDE_PREVIEW_COUNT = 6;
const defaults: LibraryState = { q: '', stage: 'all', topic: 'all', sort: 'recommended', recent: false, saved: false, view: 'list', expanded: false };
const recoveryLabels: Record<RecoverableFilter, string> = { stage: '단계 조건 해제', topic: '주제 조건 해제', recent: '최근 수정 30일 조건 해제', saved: '저장한 자료 조건 해제' };

function stateFromUrl(): LibraryState {
  const params = new URLSearchParams(window.location.search);
  const sort = params.get('sort');
  return {
    q: (params.get('q') || '').slice(0, 160),
    stage: Object.hasOwn(stages, params.get('stage') || '') ? params.get('stage')! : 'all',
    topic: Object.hasOwn(topics, params.get('topic') || '') ? params.get('topic')! : 'all',
    sort: sort === 'updated' || sort === 'title' ? sort : 'recommended',
    recent: params.get('recent') === '1',
    saved: params.get('saved') === '1',
    view: (params.get('view') || params.get('mode')) === 'grid' ? 'grid' : 'list',
    expanded: params.get('expanded') === '1',
  };
}

function GuideUrlRestore({ restore }: { restore: () => void }) {
  const query = useSearchParams().toString();
  useEffect(() => { restore(); }, [query, restore]);
  return null;
}

export function GuideLibrary() {
  const [state, setState] = useState<LibraryState>(defaults);
  const [desktopResultsAction, setDesktopResultsAction] = useState(false);
  const pendingFilterAction = useRef(false);
  const [initialized, setInitialized] = useState(false);
  const [today, setToday] = useState<number | null>(null);
  const { savedIds, storageAvailable } = useGuideBookmarks();
  const readingPosition = useGuideReadingResume();
  const resumeGuide = guides.find(guide => guide.id === readingPosition?.guideId);
  const pendingBookmarkRemoval = useRef<{ id: string; index: number; active: Element | null } | null>(null);
  const mobileSavedRef = useRef<HTMLButtonElement>(null);
  const lastLibraryFocus = useRef<HTMLElement | null>(null);
  const libraryRef = useRef<HTMLElement>(null);
  const moreRef = useRef<HTMLDetailsElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const searchResultsRef = useRef<HTMLButtonElement>(null);
  const activeConditionsRef = useRef<HTMLDivElement>(null);
  const resultCountRef = useRef<HTMLParagraphElement>(null);
  const lastAppliedUrl = useRef<string | null>(null);
  const returnTo = guideListReturnTarget(state);
  const cancelUrlWrite = useCatalogUrlState(returnTo, initialized, url => { lastAppliedUrl.current = url; });
  const restore = useCallback(() => {
    cancelUrlWrite();
    lastAppliedUrl.current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    setState(stateFromUrl());
  }, [cancelUrlWrite]);
  const restoreNavigation = useCallback(() => {
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    // Initial Suspense restoration and our own URL echoes can arrive after
    // a newer input edit. Only a different destination should replace it.
    if (currentUrl !== lastAppliedUrl.current) restore();
  }, [restore]);

  useLayoutEffect(() => {
    const draft = initialSearchDraft(searchRef.current);
    lastAppliedUrl.current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    const restored = stateFromUrl();
    if (moreRef.current?.open) restored.expanded = true;
    // Adopt native typing before any passive URL/storage effects rerender the
    // controlled input. The URL still supplies every untouched filter.
    setState(draft === null ? restored : { ...restored, q: draft });
    setToday(Date.now());
    setInitialized(true);
  }, []);

  useEffect(() => {
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [restore]);

  useEffect(() => {
    const remember = () => {
      const focused = document.activeElement;
      lastLibraryFocus.current = focused instanceof HTMLElement && libraryRef.current?.contains(focused) ? focused : null;
    };
    const query = window.matchMedia('(max-width: 900px)');
    const resize = () => {
      if (!query.matches && mobileSavedRef.current && lastLibraryFocus.current === mobileSavedRef.current) searchRef.current?.focus({ preventScroll: true });
      if (query.matches && searchResultsRef.current && lastLibraryFocus.current === searchResultsRef.current) searchRef.current?.focus({ preventScroll: true });
    };
    document.addEventListener('focusin', remember);
    query.addEventListener('change', resize);
    return () => { document.removeEventListener('focusin', remember); query.removeEventListener('change', resize); };
  }, []);

  const results = useMemo(() => filterGuides(guides, state, today, savedIds), [state, today, savedIds]);
  const recoveries = useMemo(() => getFilterRecoveries(guides, state, today, savedIds), [state, today, savedIds]);

  useLayoutEffect(() => {
    const removal = pendingBookmarkRemoval.current;
    pendingBookmarkRemoval.current = null;
    if (!removal || !state.saved || results.some(guide => guide.id === removal.id)) return;
    if (document.activeElement !== document.body && document.activeElement !== removal.active) return;

    // The next row takes the removed row's place. At the end, use the previous row.
    const neighbor = results[Math.min(removal.index, results.length - 1)];
    const library = libraryRef.current;
    const target = neighbor
      ? library?.querySelector<HTMLButtonElement>(`[data-guide-bookmark="${neighbor.id}"]`)
      : library?.querySelector<HTMLButtonElement>('[data-recover-filter="saved"]')
        ?? library?.querySelector<HTMLButtonElement>('.library-empty button');
    if (!target) return;
    target.focus({ preventScroll: true });
    const bounds = target.getBoundingClientRect();
    const headerBottom = document.querySelector('.site-header')?.getBoundingClientRect().bottom || 0;
    if (bounds.top < headerBottom || bounds.bottom > window.innerHeight) {
      target.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
  }, [results, state.saved]);

  useLayoutEffect(() => {
    // Storage reconciliation can remove a focused shortcut or saved result.
    // Remember the actual control before React detaches it; never steal focus
    // from a still-connected control or from another part of the page.
    const previous = lastLibraryFocus.current;
    if (previous && !previous.isConnected && document.activeElement === document.body) searchRef.current?.focus({ preventScroll: true });
  }, [savedIds, resumeGuide?.id]);

  useLayoutEffect(() => {
    if (!pendingFilterAction.current) return;
    pendingFilterAction.current = false;
    const count = resultCountRef.current;
    if (!count) return;
    const focused = document.activeElement;
    const viewport = {
      desktop: window.matchMedia('(min-width: 901px)').matches,
      explicitFilter: true,
      scrollY: window.scrollY,
      viewportHeight: window.innerHeight,
      headerBottom: document.querySelector('.site-header')?.getBoundingClientRect().bottom || 0,
      count: count.getBoundingClientRect(),
      firstResult: libraryRef.current?.querySelector('.library-guide')?.getBoundingClientRect() || null,
    };
    const unobstructedTarget = guideResultsScrollTarget(viewport);
    const keyboardFocus = focused instanceof HTMLElement && focused.matches(':focus-visible') ? focused.getBoundingClientRect() : null;
    const target = guideResultsScrollTarget({ ...viewport, keyboardFocus });
    // If both cannot fit, retain visible keyboard focus and offer the existing
    // deliberate results action instead of moving focus after a filter change.
    setDesktopResultsAction(unobstructedTarget !== null && target === null);
    if (target !== null) window.scrollTo({ top: target, behavior: 'instant' });
  }, [state, results]);

  const change = (patch: Partial<LibraryState>, explicitFilter = false) => {
    pendingFilterAction.current = explicitFilter && Object.entries(patch).some(([key, value]) => state[key as keyof LibraryState] !== value);
    setState(current => ({ ...current, ...patch }));
  };
  const resetFilters = () => { change(clearedFilter, true); searchRef.current?.focus({ preventScroll: true }); };
  const showAllResources = () => { change({ ...defaults, view: state.view, expanded: true }, true); searchRef.current?.focus({ preventScroll: true }); };
  const recover = (filter: RecoverableFilter) => {
    // Keep focus on a stable control when the empty-state button is removed.
    searchRef.current?.focus({ preventScroll: true });
    change({ [filter]: clearedFilter[filter] }, true);
  };
  const activeConditions = (Object.keys(clearedFilter) as RecoverableFilter[])
    .filter(filter => state[filter] !== clearedFilter[filter])
    .map(filter => ({ filter, label: filter === 'stage' ? stages[state.stage] : filter === 'topic' ? topics[state.topic] : filter === 'recent' ? '최근 수정 30일' : '저장한 자료' }));
  const activeFilterCount = activeConditions.length;
  const faqHref = faqSearchHref(state.q);
  const bitcoinQuery = isBitcoinGuideQuery(state.q);
  const removeCondition = (filter: RecoverableFilter) => {
    const controls = Array.from(activeConditionsRef.current?.querySelectorAll<HTMLButtonElement>('[data-remove-filter]') || []);
    const index = controls.findIndex(control => control.dataset.removeFilter === filter);
    // Focus a surviving neighbor before React detaches the selected control.
    // The result count remains available when the last condition is removed.
    const target = controls[index + 1] || controls[index - 1] || resultCountRef.current;
    target?.focus({ preventScroll: true });
    change({ [filter]: clearedFilter[filter] }, true);
  };
  const rememberBookmarkRemoval = (id: string, index: number, nextSaved: boolean) => {
    if (state.saved && !nextSaved) pendingBookmarkRemoval.current = { id, index, active: document.activeElement };
  };
  const showResults = () => {
    if (previewMode && !state.expanded) change({ expanded: true });
    resultCountRef.current?.focus({ preventScroll: true });
    resultCountRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
  };

  const previewMode = !state.q.trim() && state.stage === 'all' && state.topic === 'all' && !state.recent && !state.saved && state.sort === 'recommended' && results.length > GUIDE_PREVIEW_COUNT;
  const firstResults = previewMode ? results.slice(0, GUIDE_PREVIEW_COUNT) : results;
  const renderGuide = (guide: (typeof results)[number], index: number) => <Fragment key={guide.id}><article className="library-guide" data-guide-id={guide.id}><div className="library-guide-label"><span className="library-index">{String(index + 1).padStart(2, '0')}</span><span>{topics[guide.topic]}</span><span className="library-guide-stage">{stages[guide.stage]}</span>{guide.id === resumeGuide?.id && <span className="library-guide-resume"><BookOpen size={13} aria-hidden="true" />읽던 가이드</span>}</div><div className="library-guide-body"><p className="library-guide-kind">{guide.kind} · {stages[guide.stage]}</p><h3><GuideResultLink id={guide.id} returnTo={returnTo}>{guide.title}<ArrowUpRight size={19} aria-hidden="true" /></GuideResultLink></h3><p>{guide.desc}</p><div className="library-guide-actions"><div className="library-guide-meta"><span><ReadingTimeLabel locale="ko" count={guide.minutes} /></span><time dateTime={guide.updatedAt}>{guide.updatedAt.replaceAll('-', '.')} 개정</time></div><GuideBookmark id={guide.id} compact onToggle={nextSaved => rememberBookmarkRemoval(guide.id, index, nextSaved)} /></div></div></article>{(index + 1) % 6 === 0 && index + 1 <= 12 && index + 1 < results.length && (!previewMode || index >= GUIDE_PREVIEW_COUNT) && <GuideToolsReturn locale="ko" />}</Fragment>;

  return <section ref={libraryRef} className="library" aria-label="가이드 검색과 자료실">
    <Suspense fallback={null}><GuideUrlRestore restore={restoreNavigation} /></Suspense>
    <div className="library-search">
      <label htmlFor="guide-search">어떤 내용이 궁금한가요?</label>
      <div className="library-search-field" onClick={event => {
        if (event.target instanceof Element && !event.target.closest('input, button')) searchRef.current?.focus();
      }}><Search size={21} aria-hidden="true" /><input ref={searchRef} id="guide-search" type="search" maxLength={160} value={state.q} onChange={event => change({ q: event.target.value })} placeholder="노드, OneAI, 지갑, 스테이킹…" autoComplete="off" />{state.q && <button type="button" onClick={() => { searchRef.current?.focus({ preventScroll: true }); change({ q: '' }); }} aria-label="검색어 지우기"><X size={19} aria-hidden="true" /></button>}</div>
      <div className="library-search-help"><p>ODYSSEY 프로젝트 가이드의 제목·본문·표를 검색해요.</p><button ref={searchResultsRef} data-guide-search-results-action type="button" className="library-search-results" disabled={!initialized} onClick={showResults}><ViewResultsLabel locale="ko" count={results.length} /><ArrowDown size={17} aria-hidden="true" /></button></div>
      {resumeGuide && <GuideResultLink id={resumeGuide.id} returnTo={returnTo} className="library-resume"><BookOpen size={17} aria-hidden="true" /><span><span>읽던 가이드 이어 읽기</span><strong>{resumeGuide.title}</strong></span><ArrowUpRight size={17} aria-hidden="true" /></GuideResultLink>}
    </div>
    {savedIds.length > 0 && <button ref={mobileSavedRef} type="button" className="library-mobile-saved" aria-label="저장한 가이드 빠르게 보기" aria-pressed={state.saved} onClick={() => change({ saved: !state.saved }, true)}><Bookmark size={17} aria-hidden="true" fill={state.saved ? 'currentColor' : 'none'} /><span>저장한 가이드</span><strong>{savedIds.length}</strong></button>}
    <div className="library-layout">
      <GuideFiltersPanel locale="ko" activeCount={activeFilterCount} resultCount={results.length} desktopResultsAction={desktopResultsAction} onShowResults={() => setDesktopResultsAction(false)}>
        <div className="library-filter-head"><h2>자료 좁혀보기</h2><button type="button" className="library-reset" onClick={resetFilters} disabled={activeFilterCount === 0}><RotateCcw size={15} aria-hidden="true" />필터 초기화</button></div>
        <button type="button" className="library-saved" aria-label="저장한 가이드만" aria-pressed={state.saved} onClick={() => change({ saved: !state.saved }, true)}><Bookmark size={17} aria-hidden="true" fill={state.saved ? 'currentColor' : 'none'} /><span>저장한 가이드만</span><strong>{savedIds.length}</strong></button>
        {storageAvailable && <p className="library-saved-note">이 기기에만 저장됩니다.</p>}
        <GuideFilterChoice name="stage" label="학습 단계" options={stages} value={state.stage} ready={initialized} onChange={stage => change({ stage }, true)} />
        <GuideFilterChoice name="topic" label="주제" options={topics} value={state.topic} ready={initialized} onChange={topic => change({ topic }, true)} />
        <button type="button" className="library-recent" aria-pressed={state.recent} onClick={() => change({ recent: !state.recent }, true)}>최근 수정 30일</button>
        <p className="library-filter-note"><GuideFilterNote locale="ko" total={guides.length} /></p>
      </GuideFiltersPanel>
      <div className="library-results-area">
        <div className="library-toolbar"><p ref={resultCountRef} id="guide-results-count" tabIndex={-1} className="library-count" role="status" aria-live="polite"><GuideCountSummary locale="ko" count={results.length} total={guides.length} /></p><div className="library-result-tools"><label className="sr-only" htmlFor="guide-sort">가이드 정렬</label><select id="guide-sort" value={state.sort} onChange={event => change({ sort: event.target.value as LibraryState['sort'] })}><option value="recommended">추천 순서</option><option value="updated">최근 개정순</option><option value="title">가나다순</option></select><div className="library-view" role="group" aria-label="자료 보기 방식"><button type="button" aria-label="목록으로 보기" aria-pressed={state.view === 'list'} onClick={() => change({ view: 'list' })}><List size={20} aria-hidden="true" /></button><button type="button" aria-label="카드로 보기" aria-pressed={state.view === 'grid'} onClick={() => change({ view: 'grid' })}><LayoutGrid size={18} aria-hidden="true" /></button></div></div></div>
        <div role="status" aria-live="polite" aria-atomic="true" data-guide-storage-status>{!storageAvailable && <p className="library-preview-note">브라우저 저장이 제한되어 이번 방문 동안만 유지됩니다.</p>}</div>
        {(state.q || activeFilterCount > 0) && <div className="library-context">
          {state.q && <p className="library-search-context">{`“${state.q}” 검색`}</p>}
          {bitcoinQuery && <p className="library-search-context">비트코인 기초는 별도 학습에서 볼 수 있어요. <Link className="text-link" href="/academy/bitcoin">비트코인 기초 학습 보기<ArrowUpRight size={17} aria-hidden="true" /></Link></p>}
          {activeFilterCount > 0 && <div ref={activeConditionsRef} className="library-active-conditions" role="group" aria-label="선택한 필터">{activeConditions.map(({ filter, label }) => <button type="button" key={filter} data-remove-filter={filter} aria-label={`${recoveryLabels[filter]}: ${label}`} onClick={() => removeCondition(filter)}><span>{label}</span><X size={16} aria-hidden="true" /></button>)}</div>}
        </div>}
        {previewMode && !state.expanded && <p className="library-preview-note"><GuidePreviewNote locale="ko" count={GUIDE_PREVIEW_COUNT} /></p>}
        <div className={`library-results library-${state.view}`}>
          {firstResults.map(renderGuide)}
        </div>
        {previewMode && <details ref={moreRef} className="library-more" data-guide-more open={state.expanded} onToggle={event => {
          if (event.currentTarget.open !== state.expanded) change({ expanded: event.currentTarget.open });
        }}><summary id="guide-more-summary"><GuidePreviewMore locale="ko" expanded={state.expanded} total={results.length} /><ChevronDown size={18} aria-hidden="true" /></summary><div className={`library-results library-${state.view}`}>
          {results.slice(GUIDE_PREVIEW_COUNT).map((guide, index) => renderGuide(guide, index + GUIDE_PREVIEW_COUNT))}
        </div></details>}
        {results.length > 6 && (!previewMode || state.expanded) && <GuideToolsReturn locale="ko" />}
        {results.length === 0 && <div className={`library-empty ${emptyStyles.empty}`}>
          <Search size={28} aria-hidden="true" />
          <h3>{state.saved && savedIds.length === 0 ? '아직 저장한 자료가 없어요.' : '찾는 자료가 아직 없어요.'}</h3>
          <p>{state.saved && savedIds.length === 0 ? '가이드의 ‘나중에 읽기’를 눌러 이곳에 모아보세요.' : '검색어를 짧게 바꾸거나 단계·주제 선택을 풀어보세요.'}<br />{recoveries.length ? '조건 하나를 풀면 다음 자료를 찾을 수 있어요.' : '예: 노드, 구독, 스테이킹'}</p>
          {recoveries.length > 0 && <div className="library-recovery" aria-label="검색 조건 완화">{recoveries.map((item, index) => <button type="button" className={index === 0 ? emptyStyles.primary : undefined} key={item.filter} data-recover-filter={item.filter} data-recover-count={item.count} onClick={() => recover(item.filter)}>{recoveryLabels[item.filter]}<span><GuideRecoveryCount locale="ko" count={item.count} /><ArrowUpRight size={16} aria-hidden="true" /></span></button>)}</div>}
          <div className="library-empty-actions">
            <button type="button" className={`button${recoveries.length ? ' secondary' : ` ${emptyStyles.primary}`}`} onClick={showAllResources}>전체 자료 보기</button>
            {faqHref && <Link className="text-link" href={faqHref}>같은 질문으로 도움말 찾기<ArrowUpRight size={17} aria-hidden="true" /></Link>}
          </div>
        </div>}
        <div className="library-footer"><p>자료의 설명과 현재 서비스 적용 조건을 함께 확인하세요.</p><ShareButton /></div>
        <GuideListRestore ready={initialized} />
      </div>
    </div>
  </section>;
}
