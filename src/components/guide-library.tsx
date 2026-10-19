'use client';

import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowUpRight, Bookmark, LayoutGrid, List, RotateCcw, Search, X } from 'lucide-react';
import { guides, stages, topics } from '@/data/content';
import { clearedFilter, filterGuides, getFilterRecoveries, type GuideFilters, type RecoverableFilter } from '@/lib/guide-filters';
import { GuideBookmark } from '@/components/guide-bookmark';
import { useGuideBookmarks } from '@/components/use-guide-bookmarks';
import { ShareButton } from '@/components/share-button';
import { GuideFiltersPanel } from '@/components/guide-filters-panel';
import { GuideResultLink } from '@/components/guide-result-link';
import { GuideListRestore } from '@/components/guide-list-restore';
import { guideListReturnTarget } from '@/lib/guide-return';
import { externalHistoryData } from '@/lib/history-state';
import { ReadingTimeLabel } from '@/i18n/quantity-label-components';

type LibraryState = GuideFilters & { view: 'grid' | 'list' };
const defaults: LibraryState = { q: '', stage: 'all', topic: 'all', sort: 'recommended', recent: false, saved: false, view: 'list' };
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
  };
}

function GuideUrlRestore({ restore }: { restore: () => void }) {
  const query = useSearchParams().toString();
  useEffect(() => { restore(); }, [query, restore]);
  return null;
}

export function GuideLibrary() {
  const [state, setState] = useState<LibraryState>(defaults);
  const [initialized, setInitialized] = useState(false);
  const [today, setToday] = useState<number | null>(null);
  const { savedIds, storageAvailable } = useGuideBookmarks();
  const savedFilterRef = useRef<HTMLButtonElement>(null);
  const mobileSavedRef = useRef<HTMLButtonElement>(null);
  const lastLibraryFocus = useRef<HTMLElement | null>(null);
  const libraryRef = useRef<HTMLElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const lastWrittenUrl = useRef<string | null>(null);
  const returnTo = guideListReturnTarget(state);
  const restore = useCallback(() => setState(stateFromUrl()), []);
  const restoreNavigation = useCallback(() => {
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    // Router echoes from our last write can arrive after the next input edit.
    if (currentUrl !== lastWrittenUrl.current) restore();
  }, [restore]);

  useEffect(() => {
    restore();
    setToday(Date.now());
    setInitialized(true);
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [restore]);

  useEffect(() => {
    if (!initialized) return;
    lastWrittenUrl.current = `${returnTo}${window.location.hash}`;
    window.history.replaceState(externalHistoryData(window.history.state), '', lastWrittenUrl.current);
  }, [returnTo, initialized]);

  useEffect(() => {
    const remember = () => {
      const focused = document.activeElement;
      lastLibraryFocus.current = focused instanceof HTMLElement && libraryRef.current?.contains(focused) ? focused : null;
    };
    const query = window.matchMedia('(max-width: 900px)');
    const resize = () => {
      if (!query.matches && mobileSavedRef.current && lastLibraryFocus.current === mobileSavedRef.current) searchRef.current?.focus({ preventScroll: true });
    };
    document.addEventListener('focusin', remember);
    query.addEventListener('change', resize);
    return () => { document.removeEventListener('focusin', remember); query.removeEventListener('change', resize); };
  }, []);

  useLayoutEffect(() => {
    // Storage reconciliation can remove a focused shortcut or saved result.
    // Remember the actual control before React detaches it; never steal focus
    // from a still-connected control or from another part of the page.
    const previous = lastLibraryFocus.current;
    if (previous && !previous.isConnected && document.activeElement === document.body) searchRef.current?.focus({ preventScroll: true });
  }, [savedIds]);

  const results = useMemo(() => filterGuides(guides, state, today, savedIds), [state, today, savedIds]);
  const recoveries = useMemo(() => getFilterRecoveries(guides, state, today, savedIds), [state, today, savedIds]);

  const change = (patch: Partial<LibraryState>) => setState(current => ({ ...current, ...patch }));
  const reset = () => { setState({ ...defaults, view: state.view }); searchRef.current?.focus({ preventScroll: true }); };
  const recover = (filter: RecoverableFilter) => {
    // Keep focus on a stable control when the empty-state button is removed.
    searchRef.current?.focus({ preventScroll: true });
    change({ [filter]: clearedFilter[filter] });
  };
  const active = state.q || state.stage !== 'all' || state.topic !== 'all' || state.recent || state.saved || state.sort !== 'recommended';
  const activeFilterCount = [state.stage !== 'all', state.topic !== 'all', state.recent, state.saved].filter(Boolean).length;
  const focusSavedFilter = () => {
    const target = savedFilterRef.current?.getClientRects().length ? savedFilterRef.current : searchRef.current;
    target?.focus({ preventScroll: true });
  };

  return <section ref={libraryRef} className="library" aria-label="가이드 검색과 자료실">
    <Suspense fallback={null}><GuideUrlRestore restore={restoreNavigation} /></Suspense>
    <div className="library-search">
      <label htmlFor="guide-search">어떤 내용이 궁금한가요?</label>
      <div className="library-search-field" onClick={event => {
        if (event.target instanceof Element && !event.target.closest('input, button')) searchRef.current?.focus();
      }}><Search size={21} aria-hidden="true" /><input ref={searchRef} id="guide-search" type="search" maxLength={160} value={state.q} onChange={event => change({ q: event.target.value })} placeholder="노드, OneAI, 지갑, 스테이킹…" autoComplete="off" />{state.q && <button type="button" onClick={() => { searchRef.current?.focus({ preventScroll: true }); change({ q: '' }); }} aria-label="검색어 지우기"><X size={19} aria-hidden="true" /></button>}</div>
      <p>제목과 본문, 표까지 검색합니다. 오디세이·Odyssey·ODS를 함께 찾을 수 있어요.</p>
    </div>
    {savedIds.length > 0 && <button ref={mobileSavedRef} type="button" className="library-mobile-saved" aria-label="저장한 가이드 빠르게 보기" aria-pressed={state.saved} onClick={() => change({ saved: !state.saved })}><Bookmark size={17} aria-hidden="true" fill={state.saved ? 'currentColor' : 'none'} /><span>저장한 가이드</span><strong>{savedIds.length}</strong></button>}
    <div className="library-layout">
      <GuideFiltersPanel activeCount={activeFilterCount} resultCount={results.length}>
        <div className="library-filter-head"><h2>자료 좁혀보기</h2><button type="button" className="library-reset" onClick={reset} disabled={!active}><RotateCcw size={15} aria-hidden="true" />초기화</button></div>
        <button ref={savedFilterRef} type="button" className="library-saved" aria-label="저장한 가이드만" aria-pressed={state.saved} onClick={() => change({ saved: !state.saved })}><Bookmark size={17} aria-hidden="true" fill={state.saved ? 'currentColor' : 'none'} /><span>저장한 가이드만</span><strong>{savedIds.length}</strong></button>
        <p className="library-saved-note">{storageAvailable ? '이 기기에만 저장됩니다.' : '브라우저 저장이 제한되어 이번 방문 동안만 유지됩니다.'}</p>
        <fieldset><legend>학습 단계</legend><div className="library-options">{Object.entries(stages).map(([key, label]) => <button type="button" key={key} aria-pressed={state.stage === key} onClick={() => change({ stage: key })}>{label}</button>)}</div></fieldset>
        <fieldset><legend>주제</legend><div className="library-options">{Object.entries(topics).map(([key, label]) => <button type="button" key={key} aria-pressed={state.topic === key} onClick={() => change({ topic: key })}>{label}</button>)}</div></fieldset>
        <p className="library-filter-note">같은 기준자료로 정리한 {guides.length}개 안내입니다. 단계와 주제를 함께 선택하세요.</p>
      </GuideFiltersPanel>
      <div className="library-results-area">
        <div className="library-toolbar"><p id="guide-results-count" tabIndex={-1} className="library-count" role="status" aria-live="polite">가이드 <strong>{results.length}</strong>개 <span>/ 전체 {guides.length}개</span></p><div className="library-result-tools"><button type="button" className="library-recent" aria-pressed={state.recent} onClick={() => change({ recent: !state.recent })}>최근 수정 30일</button><label className="sr-only" htmlFor="guide-sort">가이드 정렬</label><select id="guide-sort" value={state.sort} onChange={event => change({ sort: event.target.value as LibraryState['sort'] })}><option value="recommended">추천 순서</option><option value="updated">최근 개정순</option><option value="title">가나다순</option></select><div className="library-view" role="group" aria-label="자료 보기 방식"><button type="button" aria-label="목록으로 보기" aria-pressed={state.view === 'list'} onClick={() => change({ view: 'list' })}><List size={20} aria-hidden="true" /></button><button type="button" aria-label="카드로 보기" aria-pressed={state.view === 'grid'} onClick={() => change({ view: 'grid' })}><LayoutGrid size={18} aria-hidden="true" /></button></div></div></div>
        {active && <p className="library-context">{[state.q && `“${state.q}” 검색`, state.stage !== 'all' && stages[state.stage], state.topic !== 'all' && topics[state.topic], state.recent && '최근 수정 30일', state.saved && '저장한 자료'].filter(Boolean).join(' · ')}</p>}
        <div className={`library-results library-${state.view}`}>
          {results.map((guide, index) => <article className="library-guide" data-guide-id={guide.id} key={guide.id}><div className="library-guide-label"><span className="library-index">{String(index + 1).padStart(2, '0')}</span><span>{topics[guide.topic]}</span><span className="library-guide-stage">{stages[guide.stage]}</span></div><div className="library-guide-body"><p className="library-guide-kind">{guide.kind} · {stages[guide.stage]}</p><h3><GuideResultLink id={guide.id} returnTo={returnTo}>{guide.title}<ArrowUpRight size={19} aria-hidden="true" /></GuideResultLink></h3><p>{guide.desc}</p><div className="library-guide-actions"><div className="library-guide-meta"><span><ReadingTimeLabel locale="ko" count={guide.minutes} /></span><time dateTime={guide.updatedAt}>{guide.updatedAt.replaceAll('-', '.')} 개정</time></div><GuideBookmark id={guide.id} compact onToggle={nextSaved => { if (state.saved && !nextSaved) focusSavedFilter(); }} /></div></div></article>)}
        </div>
        {results.length === 0 && <div className="library-empty"><Search size={28} aria-hidden="true" /><h3>{state.saved && savedIds.length === 0 ? '아직 저장한 자료가 없어요.' : '찾는 자료가 아직 없어요.'}</h3><p>{state.saved && savedIds.length === 0 ? '가이드의 ‘나중에 읽기’를 눌러 이곳에 모아보세요.' : '검색어를 짧게 바꾸거나 단계·주제 선택을 풀어보세요.'}<br />{recoveries.length ? '조건 하나를 풀면 다음 자료를 찾을 수 있어요.' : '예: 노드, 구독, 스테이킹'}</p>{recoveries.length > 0 && <div className="library-recovery" aria-label="검색 조건 완화">{recoveries.map(item => <button type="button" key={item.filter} data-recover-filter={item.filter} data-recover-count={item.count} onClick={() => recover(item.filter)}>{recoveryLabels[item.filter]}<span>{item.count}개<ArrowUpRight size={16} aria-hidden="true" /></span></button>)}</div>}<button type="button" className="button secondary" onClick={reset}>전체 자료 보기</button></div>}
        <div className="library-footer"><p>자료의 설명과 현재 서비스 적용 조건을 함께 확인하세요.</p><ShareButton /></div>
        <GuideListRestore ready={initialized} />
      </div>
    </div>
  </section>;
}
