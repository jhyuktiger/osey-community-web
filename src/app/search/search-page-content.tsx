'use client';
import { bitcoinStudyGuides, bitcoinAllSources } from '@/data/bitcoin-study';

import Link from '@/i18n/document-link';
import { useEffect, useRef } from 'react';
import { ArrowUpRight, BookOpen, Compass, Gamepad2, GraduationCap, MessageCircle, Search } from 'lucide-react';
import { faqs, guides } from '@/data/content';
import { lessons } from '@/data/academy';
import { bitcoinLessons } from '@/data/bitcoin-academy';
import { SearchResultRestore } from '@/components/search-result-restore';
import { useSearchFormComposition } from '@/components/use-search-form-composition';
import { getSearchReturnTarget, searchResultHref, rememberSearchPosition } from '@/lib/search-return';
import { SearchPreview } from '@/components/search-preview';
import { SearchEmptyActions } from '@/components/search-empty-actions';
import { SearchRelatedTopics } from '@/components/search-related-topics';
import { SearchMoreLabel, SearchWindowCount } from '@/i18n/search-count-components';
import { SEARCH_RESULT_BATCH } from '@/lib/search-result-window';
import { createSearchIndex, searchContent, relatedSearches, isStandaloneSearchResult } from '@/lib/global-search';
import { StandaloneGameLink } from '@/i18n/osey-game-link';
import styles from './search.module.css';

const index = createSearchIndex({ guides, lessons, faqs, bitcoinLessons, bitcoinResources: bitcoinAllSources, bitcoinStudyGuides });
const icons = { '페이지': Compass, '가이드': BookOpen, Academy: GraduationCap, FAQ: MessageCircle };

export function SearchPageContent({ query, ready, shown = SEARCH_RESULT_BATCH }: { query: string; ready: boolean; shown?: number }) {
  const searchTarget = ready && typeof window !== 'undefined'
    ? getSearchReturnTarget(`${window.location.pathname}${window.location.search}${window.location.hash}`) : null;
  const allResults = searchContent(index, query, null);
  const results = allResults.slice(0, shown);
  const related = results.length ? [] : relatedSearches(index, query);
  const input = useRef<HTMLInputElement>(null);
  const previousQuery = useRef(query);
  const initialized = useRef(false);
  const nextResult = useRef<{ query: string; id: string } | null>(null);
  const focusedResult = useRef<HTMLElement | null>(null);
  const moreButton = useRef<HTMLButtonElement>(null);
  const composition = useSearchFormComposition();

  useEffect(() => {
    const pending = nextResult.current;
    if (!pending) {
      // Back can remove the focused expanded result. Restore the still-relevant
      // expansion control, without moving focus away from another chosen field.
      if (focusedResult.current && !focusedResult.current.isConnected && document.activeElement === document.body) {
        moreButton.current?.focus({ preventScroll: true });
        focusedResult.current = null;
      }
      return;
    }
    if (pending.query !== query) { nextResult.current = null; return; }
    const target = document.getElementById(`search-page-result-${pending.id}`);
    if (!target) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    nextResult.current = null;
  }, [query, shown]);

  function rememberResult(link: HTMLAnchorElement | null) {
    if (!link) return;
    const target = getSearchReturnTarget(`${window.location.pathname}${window.location.search}${window.location.hash}`);
    if (!target) return;
    rememberSearchPosition({ id: link.id, href: link.getAttribute('href') || '', target, scrollY: window.scrollY, offset: link.getBoundingClientRect().top });
  }

  function showMore() {
    const next = allResults[results.length];
    if (!next) return;
    nextResult.current = { query, id: next.id };
    const url = new URL(window.location.href);
    url.searchParams.set('shown', String(shown + SEARCH_RESULT_BATCH));
    // Native history integration updates useSearchParams while preserving the
    // existing query and Next route state. Back also restores the opened batch.
    window.history.pushState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }

  useEffect(() => {
    if (!ready || !input.current) return;
    // Keep the field's DOM identity and an early draft during initial hydration.
    // Subsequent URL changes still reset its value, including Back and reset links.
    if (initialized.current ? previousQuery.current !== query : input.current.value === previousQuery.current) input.current.value = query;
    previousQuery.current = query;
    initialized.current = true;
  }, [query, ready]);

  return <>
    <form action="/search" method="get" role="search" aria-label="통합 검색" className={styles.form} {...composition}>
      <label htmlFor="search-page-query">가이드·학습·질문 통합 검색</label>
      <div className={styles.field}><Search size={20} aria-hidden="true" /><input ref={input} id="search-page-query" name="q" type="search" defaultValue={query} maxLength={160} autoComplete="off" placeholder="노드, 가입, 스테이킹…" /><button type="submit" className="button small">검색</button></div>
    </form>
    <p id="search-page-results-status" tabIndex={-1} className={styles.count} role="status">{query.trim() ? <SearchWindowCount locale="ko" count={results.length} total={allResults.length} /> : '처음이라면, 여기서 시작하세요.'}</p>
    <div className={styles.results}>
      {!!results.length && <ul className={styles.list} aria-label="통합 검색 결과" data-search-total={allResults.length}
        onFocusCapture={event => { focusedResult.current = event.target instanceof HTMLElement ? event.target : null; }}
        onBlurCapture={event => { if (event.relatedTarget) focusedResult.current = null; }}>{results.map(item => {
        const standalone = isStandaloneSearchResult(item);
        const Icon = standalone && item.id === 'page-game' ? Gamepad2 : icons[item.kind];
        const kind = item.courseLabel || (item.kind === 'Academy' ? '학습' : item.kind === 'FAQ' ? '질문' : item.kind);
        const destination = item.readingHref && item.href === item.readingHref ? '학습 요약 읽기' : item.videoHref ? '영상 보기' : null;
        if (standalone) return <li key={item.id}><StandaloneGameLink href={item.href} id={`search-page-result-${item.id}`} data-search-result-action="" onNavigate={() => rememberResult(document.getElementById(`search-page-result-${item.id}`) as HTMLAnchorElement | null)} className={`search-page-result ${styles.result}`}><Icon size={20} aria-hidden="true" /><span><strong>{item.title}</strong><small><span className="search-result-kind">{kind}</span> · {item.description}</small><SearchPreview result={item} query={query} /></span><ArrowUpRight size={18} aria-hidden="true" /></StandaloneGameLink></li>;
        return <li key={item.id}><Link id={`search-page-result-${item.id}`} href={searchResultHref(item.href, searchTarget)} data-search-result-action="" onNavigate={() => rememberResult(document.getElementById(`search-page-result-${item.id}`) as HTMLAnchorElement | null)} prefetch={ready ? null : false} className={`search-page-result ${styles.result}`}><Icon size={20} aria-hidden="true" /><span><strong>{item.title}</strong><small><span className="search-result-kind">{kind}</span>{destination && <> · <span className={styles.destination}>{destination}</span></>}{item.kind !== 'Academy' && <> · {item.description}</>}</small><SearchPreview result={item} query={query} /></span><ArrowUpRight size={18} aria-hidden="true" /></Link>{item.readingHref && item.videoHref && <nav className={styles.actions} aria-label="선택한 학습 자료" aria-describedby={`search-page-result-${item.id}`}>{item.href !== item.readingHref && <Link id={`search-page-result-${item.id}-reading`} href={searchResultHref(item.readingHref, searchTarget)} data-search-result-action="" onNavigate={() => rememberResult(document.getElementById(`search-page-result-${item.id}-reading`) as HTMLAnchorElement | null)} prefetch={ready ? null : false} data-search-reading-link="">학습 요약 읽기</Link>}{item.href !== item.videoHref && <Link id={`search-page-result-${item.id}-video`} href={searchResultHref(item.videoHref, searchTarget)} data-search-result-action="" onNavigate={() => rememberResult(document.getElementById(`search-page-result-${item.id}-video`) as HTMLAnchorElement | null)} prefetch={ready ? null : false} data-search-video-link="">영상 보기</Link>}</nav>}</li>;
      })}</ul>}
      {results.length < allResults.length && <div className={styles.more}><button ref={moreButton} type="button" className="button secondary" data-search-more disabled={!ready} onClick={showMore}><SearchMoreLabel locale="ko" /></button></div>}
      {!results.length && <div className={styles.empty}><BookOpen size={24} aria-hidden="true" /><h2>일치하는 내용을 찾지 못했어요</h2><p>짧은 단어로 다시 검색해 보세요.</p><SearchRelatedTopics choices={related} /><Link href="/search" className="text-link">검색 초기화<ArrowUpRight size={18} aria-hidden="true" /></Link><SearchEmptyActions query={query} /></div>}
    </div>
    <SearchResultRestore ready={ready} query={query} shown={shown} />
  </>;
}
