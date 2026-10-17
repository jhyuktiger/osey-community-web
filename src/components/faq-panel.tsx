'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Search, X } from 'lucide-react';
import { faqs, participation } from '@/data/content';
import { matchesQuery } from '@/lib/search';
import { GuideLink } from '@/components/ui';
import { InquiryComposer } from './inquiry-composer';
import './action-feedback.css';

const categories = ['전체', ...new Set(faqs.map(faq => faq.group))];

export function FaqPanel() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('전체');
  const [focusedFaq, setFocusedFaq] = useState<string | null>(null);
  const search = useRef<HTMLInputElement>(null);

  function clearSearch() {
    search.current?.focus({ preventScroll: true });
    setQuery('');
  }

  useEffect(() => {
    const focus = (event?: Event) => {
      const id: unknown = event instanceof CustomEvent ? event.detail : window.location.hash.slice(1);
      if (typeof id !== 'string' || !/^faq-[1-9]\d*$/.test(id) || Number(id.slice(4)) > faqs.length) return;
      setQuery('');
      setCategory('전체');
      setFocusedFaq(id);
    };
    focus();
    window.addEventListener('hashchange', focus);
    window.addEventListener('popstate', focus);
    window.addEventListener('odyssey:focus-faq', focus);
    return () => {
      window.removeEventListener('hashchange', focus);
      window.removeEventListener('popstate', focus);
      window.removeEventListener('odyssey:focus-faq', focus);
    };
  }, []);
  useEffect(() => {
    if (!focusedFaq) return;
    const item = document.getElementById(focusedFaq) as HTMLDetailsElement | null;
    if (item) {
      item.open = true;
      item.querySelector('summary')?.focus({ preventScroll: true });
      item.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
    setFocusedFaq(null);
  }, [focusedFaq]);
  const results = useMemo(() => faqs.filter(faq => (category === '전체' || faq.group === category) && matchesQuery(`${faq.q} ${faq.a} ${faq.group}`, query)), [query, category]);


  return <>
    <section className="faq-section section faq-feedback" id="faq" tabIndex={-1} aria-labelledby="faq-title"><div className="faq-heading"><div><p className="eyebrow">QUICK ANSWERS</p><h2 id="faq-title">자주 묻는 질문</h2></div><p>설명은 짧게, 확인할 자료는 가까이.</p></div><div className="faq-search"><label htmlFor="faq-search">질문 검색</label><div className="library-search-field"><Search size={20} aria-hidden="true" /><input ref={search} id="faq-search" type="search" maxLength={160} value={query} onChange={event => setQuery(event.target.value)} placeholder="구독, 노드, 출금…" autoComplete="off" />{query && <button type="button" aria-label="질문 검색어 지우기" onClick={clearSearch}><X size={18} aria-hidden="true" /></button>}</div></div><div className="faq-categories" role="group" aria-label="FAQ 카테고리">{categories.map(group => <button type="button" key={group} aria-pressed={category === group} onClick={() => setCategory(group)}>{group}</button>)}</div><p className="faq-count" role="status" aria-live="polite">{results.length}개 질문</p><div className="faq-results">{results.map(faq => <details className="faq-item" id={`faq-${faqs.indexOf(faq) + 1}`} key={faq.q}><summary><span><small>{faq.group}</small>{faq.q}</span><ChevronDown size={19} aria-hidden="true" /></summary><div className="faq-answer"><p>{faq.a}</p>{faq.inquiry ? <Link className="text-link" href="/support#inquiry">이메일 문의 안내 보기</Link> : <GuideLink id={faq.related} label="관련 가이드에서 자세히 읽기" />}</div></details>)}</div>{results.length === 0 && <div className="library-empty"><h3>일치하는 질문이 없어요.</h3><p>짧은 단어로 다시 검색하거나 전체 카테고리로 넓혀보세요.</p><button type="button" className="button secondary" onClick={() => { clearSearch(); setCategory('전체'); }}>전체 질문 보기</button></div>}</section>
    <InquiryComposer email={participation.supportEmail} topics={categories.filter(group => group !== '전체')} />
  </>;
}
