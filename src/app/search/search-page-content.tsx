'use client';
import { bitcoinStudyGuides, bitcoinAllSources } from '@/data/bitcoin-study';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { ArrowUpRight, BookOpen, Compass, GraduationCap, MessageCircle, Search } from 'lucide-react';
import { faqs, guides } from '@/data/content';
import { lessons } from '@/data/academy';
import { bitcoinLessons } from '@/data/bitcoin-academy';
import { SearchPreview } from '@/components/search-preview';
import { SearchEmptyActions } from '@/components/search-empty-actions';
import { SearchRelatedTopics } from '@/components/search-related-topics';
import { ResultCount } from '@/i18n/search-count-components';
import { createSearchIndex, searchContent, relatedSearches } from '@/lib/global-search';
import styles from './search.module.css';

const index = createSearchIndex({ guides, lessons, faqs, bitcoinLessons, bitcoinResources: bitcoinAllSources, bitcoinStudyGuides });
const icons = { '페이지': Compass, '가이드': BookOpen, Academy: GraduationCap, FAQ: MessageCircle };

export function SearchPageContent({ query, ready }: { query: string; ready: boolean }) {
  const results = searchContent(index, query);
  const related = results.length ? [] : relatedSearches(index, query);
  const input = useRef<HTMLInputElement>(null);
  const previousQuery = useRef(query);
  const initialized = useRef(false);

  useEffect(() => {
    if (!ready || !input.current) return;
    // Keep the field's DOM identity and an early draft during initial hydration.
    // Subsequent URL changes still reset its value, including Back and reset links.
    if (initialized.current ? previousQuery.current !== query : input.current.value === previousQuery.current) input.current.value = query;
    previousQuery.current = query;
    initialized.current = true;
  }, [query, ready]);

  return <>
    <form action="/search" method="get" role="search" aria-label="통합 검색" className={styles.form}>
      <label htmlFor="search-page-query">가이드·학습·질문 통합 검색</label>
      <div className={styles.field}><Search size={20} aria-hidden="true" /><input ref={input} id="search-page-query" name="q" type="search" defaultValue={query} maxLength={160} autoComplete="off" placeholder="노드, 가입, 스테이킹…" /><button type="submit" className="button small">검색</button></div>
    </form>
    <p className={styles.count} role="status">{query.trim() ? <ResultCount locale="ko" count={results.length} top={results.length === 24} /> : '처음이라면, 여기서 시작하세요.'}</p>
    <div className={styles.results}>
      {!!results.length && <ul className={styles.list} aria-label="통합 검색 결과">{results.map(item => {
        const Icon = icons[item.kind];
        const kind = item.courseLabel || (item.kind === 'Academy' ? '학습' : item.kind === 'FAQ' ? '질문' : item.kind);
        const destination = item.readingHref && item.href === item.readingHref ? '학습 요약 읽기' : item.videoHref ? '영상 보기' : null;
        return <li key={item.id}><Link id={`search-page-result-${item.id}`} href={item.href} prefetch={ready ? null : false} className={`search-page-result ${styles.result}`}><Icon size={20} aria-hidden="true" /><span><strong>{item.title}</strong><small><span className="search-result-kind">{kind}</span>{destination && <> · <span className={styles.destination}>{destination}</span></>}{item.kind !== 'Academy' && <> · {item.description}</>}</small><SearchPreview result={item} query={query} /></span><ArrowUpRight size={18} aria-hidden="true" /></Link>{item.readingHref && item.videoHref && <nav className={styles.actions} aria-label="선택한 학습 자료" aria-describedby={`search-page-result-${item.id}`}><Link href={item.readingHref} prefetch={ready ? null : false} data-search-reading-link="">학습 요약 읽기</Link><Link href={item.videoHref} prefetch={ready ? null : false} data-search-video-link="">영상 보기</Link></nav>}</li>;
      })}</ul>}
      {!results.length && <div className={styles.empty}><BookOpen size={24} aria-hidden="true" /><h2>일치하는 내용을 찾지 못했어요</h2><p>짧은 단어로 다시 검색해 보세요.</p><SearchRelatedTopics choices={related} /><Link href="/search" className="text-link">검색 초기화<ArrowUpRight size={18} aria-hidden="true" /></Link><SearchEmptyActions query={query} /></div>}
    </div>
  </>;
}
