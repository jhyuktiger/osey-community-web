import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight, BookOpen, Compass, GraduationCap, MessageCircle, Search } from 'lucide-react';
import { PageIntro } from '@/components/ui';
import { faqs, guides } from '@/data/content';
import { lessons } from '@/data/academy';
import { createSearchIndex, searchContent, type SearchKind } from '@/lib/global-search';
import styles from './search.module.css';

export const metadata: Metadata = { title: '통합 검색', description: 'ODYSSEY 페이지, 가이드, OSEY Academy와 FAQ를 한곳에서 검색하세요.' };

const index = createSearchIndex({ guides, lessons, faqs });
const kinds: SearchKind[] = ['페이지', '가이드', 'Academy', 'FAQ'];
const icons = { '페이지': Compass, '가이드': BookOpen, Academy: GraduationCap, FAQ: MessageCircle };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams;
  const query = typeof q === 'string' ? q.slice(0, 160) : '';
  const results = searchContent(index, query);

  return <div className="container"><div className={styles.content}>
    <PageIntro eyebrow="FIND YOUR NEXT STEP" title="궁금한 내용을 한곳에서." description="페이지, 가이드, Academy, 자주 묻는 질문을 함께 찾아보세요." />
    <form action="/search" method="get" role="search" aria-label="통합 검색" className={styles.form}>
      <label htmlFor="search-page-query">가이드·Academy·FAQ 통합 검색</label>
      <div className={styles.field}><Search size={20} aria-hidden="true" /><input key={query} id="search-page-query" name="q" type="search" defaultValue={query} maxLength={160} autoComplete="off" placeholder="노드, 가입, 스테이킹…" /><button type="submit" className="button small">검색</button></div>
    </form>
    <p className={styles.count} role="status">{query.trim() ? `${results.length}개 결과${results.length === 24 ? ' · 관련도 높은 순' : ''}` : '처음이라면, 여기서 시작하세요.'}</p>
    <div className={styles.results}>
      {kinds.map((kind, groupIndex) => {
        const group = results.filter(item => item.kind === kind);
        if (!group.length) return null;
        const Icon = icons[kind];
        return <section aria-labelledby={`search-page-group-${groupIndex}`} className={styles.group} key={kind}>
          <h2 id={`search-page-group-${groupIndex}`}>{kind}<span className="sr-only"> 검색 결과</span><span aria-hidden="true">{group.length}</span></h2>
          <ul>{group.map(item => <li key={item.id}><Link href={item.href} className={`search-page-result ${styles.result}`}><Icon size={20} aria-hidden="true" /><span><strong>{item.title}</strong><small>{item.description}</small></span><ArrowUpRight size={18} aria-hidden="true" /></Link></li>)}</ul>
        </section>;
      })}
      {!results.length && <div className={styles.empty}><BookOpen size={24} aria-hidden="true" /><h2>일치하는 내용을 찾지 못했어요.</h2><p>짧은 단어로 다시 검색해 보세요.</p><Link href="/search" className="text-link">검색 초기화<ArrowUpRight size={18} aria-hidden="true" /></Link></div>}
    </div>
  </div></div>;
}
