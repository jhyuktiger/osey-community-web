'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, LayoutGrid, List, RotateCcw, Search, X } from 'lucide-react';
import { guides, stages, topics } from '@/data/content';
import { matchesQuery, searchableSections } from '@/lib/search';
import { ShareButton } from '@/components/share-button';

type LibraryState = { q: string; stage: string; topic: string; sort: 'recommended' | 'updated' | 'title'; recent: boolean; view: 'grid' | 'list' };
const defaults: LibraryState = { q: '', stage: 'all', topic: 'all', sort: 'recommended', recent: false, view: 'list' };

function stateFromUrl(): LibraryState {
  const params = new URLSearchParams(window.location.search);
  const sort = params.get('sort');
  return {
    q: (params.get('q') || '').slice(0, 160),
    stage: Object.hasOwn(stages, params.get('stage') || '') ? params.get('stage')! : 'all',
    topic: Object.hasOwn(topics, params.get('topic') || '') ? params.get('topic')! : 'all',
    sort: sort === 'updated' || sort === 'title' ? sort : 'recommended',
    recent: params.get('recent') === '1',
    view: (params.get('view') || params.get('mode')) === 'grid' ? 'grid' : 'list',
  };
}

export function GuideLibrary() {
  const [state, setState] = useState<LibraryState>(defaults);
  const [initialized, setInitialized] = useState(false);
  const [today, setToday] = useState<number | null>(null);

  useEffect(() => {
    const restore = () => setState(stateFromUrl());
    restore();
    setToday(Date.now());
    setInitialized(true);
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);

  useEffect(() => {
    if (!initialized) return;
    const params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.stage !== 'all') params.set('stage', state.stage);
    if (state.topic !== 'all') params.set('topic', state.topic);
    if (state.sort !== 'recommended') params.set('sort', state.sort);
    if (state.recent) params.set('recent', '1');
    if (state.view !== defaults.view) params.set('view', state.view);
    const query = params.toString();
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
  }, [state, initialized]);

  const results = useMemo(() => {
    const filtered = guides.filter(guide => {
      const elapsed = today === null ? null : today - new Date(`${guide.updatedAt}T00:00:00+09:00`).getTime();
      if (state.recent && (elapsed === null || elapsed < 0 || elapsed > 30 * 24 * 60 * 60 * 1000)) return false;
      if (state.stage !== 'all' && guide.stage !== state.stage) return false;
      if (state.topic !== 'all' && guide.topic !== state.topic) return false;
      return matchesQuery([guide.title, guide.desc, guide.lead, ...guide.tags, searchableSections(guide.sections)].join(' '), state.q);
    });
    if (state.sort === 'updated') filtered.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    if (state.sort === 'title') filtered.sort((a, b) => a.title.localeCompare(b.title, 'ko'));
    return filtered;
  }, [state, today]);

  const change = (patch: Partial<LibraryState>) => setState(current => ({ ...current, ...patch }));
  const reset = () => setState({ ...defaults, view: state.view });
  const active = state.q || state.stage !== 'all' || state.topic !== 'all' || state.recent || state.sort !== 'recommended';

  return <section className="library" aria-label="가이드 검색과 자료실">
    <div className="library-search">
      <label htmlFor="guide-search">어떤 내용이 궁금한가요?</label>
      <div className="library-search-field"><Search size={21} aria-hidden="true" /><input id="guide-search" type="search" maxLength={160} value={state.q} onChange={event => change({ q: event.target.value })} placeholder="노드, OneAI, 지갑, 스테이킹…" autoComplete="off" />{state.q && <button type="button" onClick={() => change({ q: '' })} aria-label="검색어 지우기"><X size={19} aria-hidden="true" /></button>}</div>
      <p>제목과 본문, 표까지 검색합니다. 오디세이·Odyssey·ODS를 함께 찾을 수 있어요.</p>
    </div>
    <div className="library-layout">
      <aside className="library-filters" aria-label="자료 좁혀보기">
        <div className="library-filter-head"><h2>자료 좁혀보기</h2><button type="button" className="library-reset" onClick={reset} disabled={!active}><RotateCcw size={15} aria-hidden="true" />초기화</button></div>
        <fieldset><legend>학습 단계</legend><div className="library-options">{Object.entries(stages).map(([key, label]) => <button type="button" key={key} aria-pressed={state.stage === key} onClick={() => change({ stage: key })}>{label}</button>)}</div></fieldset>
        <fieldset><legend>주제</legend><div className="library-options">{Object.entries(topics).map(([key, label]) => <button type="button" key={key} aria-pressed={state.topic === key} onClick={() => change({ topic: key })}>{label}</button>)}</div></fieldset>
        <p className="library-filter-note">같은 기준자료로 정리한 {guides.length}개 안내입니다. 단계와 주제를 함께 선택하세요.</p>
      </aside>
      <div className="library-results-area">
        <div className="library-toolbar"><p className="library-count" role="status" aria-live="polite">가이드 <strong>{results.length}</strong>개 <span>/ 전체 {guides.length}개</span></p><div className="library-result-tools"><button type="button" className="library-recent" aria-pressed={state.recent} onClick={() => change({ recent: !state.recent })}>최근 30일</button><label className="sr-only" htmlFor="guide-sort">가이드 정렬</label><select id="guide-sort" value={state.sort} onChange={event => change({ sort: event.target.value as LibraryState['sort'] })}><option value="recommended">추천 순서</option><option value="updated">최근 개정순</option><option value="title">가나다순</option></select><div className="library-view" role="group" aria-label="자료 보기 방식"><button type="button" aria-label="목록으로 보기" aria-pressed={state.view === 'list'} onClick={() => change({ view: 'list' })}><List size={20} aria-hidden="true" /></button><button type="button" aria-label="카드로 보기" aria-pressed={state.view === 'grid'} onClick={() => change({ view: 'grid' })}><LayoutGrid size={18} aria-hidden="true" /></button></div></div></div>
        {active && <p className="library-context">{[state.q && `“${state.q}” 검색`, state.stage !== 'all' && stages[state.stage], state.topic !== 'all' && topics[state.topic], state.recent && '최근 30일 개정'].filter(Boolean).join(' · ')}</p>}
        <div className={`library-results library-${state.view}`}>
          {results.map((guide, index) => <article className="library-guide" key={guide.id}><div className="library-guide-label"><span className="library-index">{String(index + 1).padStart(2, '0')}</span><span>{topics[guide.topic]}</span></div><div className="library-guide-body"><p className="library-guide-kind">{guide.kind} · {stages[guide.stage]}</p><h3><Link href={`/guides/${guide.id}`}>{guide.title}<ArrowUpRight size={19} aria-hidden="true" /></Link></h3><p>{guide.desc}</p><div className="library-guide-meta"><span>약 {guide.minutes}분</span><time dateTime={guide.updatedAt}>{guide.updatedAt.replaceAll('-', '.')} 개정</time></div></div></article>)}
        </div>
        {results.length === 0 && <div className="library-empty"><Search size={28} aria-hidden="true" /><h3>찾는 자료가 아직 없어요.</h3><p>검색어를 짧게 바꾸거나 단계·주제 선택을 풀어보세요.<br />예: 노드, 구독, 스테이킹</p><button type="button" className="button secondary" onClick={reset}>전체 자료 보기</button></div>}
        <div className="library-footer"><p>자료의 설명과 현재 서비스 적용 조건을 함께 확인하세요.</p><ShareButton /></div>
      </div>
    </div>
  </section>;
}
