'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Search, X } from 'lucide-react';
import { faqs, participation } from '@/data/content';
import { matchesQuery } from '@/lib/search';
import { inquiryContextHref } from '@/lib/inquiry-context';
import { FAQ_BROWSE_STATE_KEY, parseFaqBrowseState, type FaqBrowseState } from '@/lib/faq-browse-state';
import { GuideLink } from '@/components/ui';
import { InquiryComposer } from './inquiry-composer';
import { FaqCount } from '@/i18n/search-count-components';
import './action-feedback.css';

const categories = ['전체', ...new Set(faqs.map(faq => faq.group))];

const defaults: FaqBrowseState = { query: '', category: '전체', openIds: [], originId: null, hashId: null };

export function FaqPanel() {
  const [browse, setBrowse] = useState<FaqBrowseState>(defaults);
  const browseRef = useRef(browse);
  const initialized = useRef(false);
  const historyEnvelope = useRef<Record<string, unknown> | null>(null);
  const [focusedFaq, setFocusedFaq] = useState<string | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const { query, category, openIds } = browse;

  function remember(next: FaqBrowseState) {
    if (!initialized.current || window.location.pathname.replace(/\/$/, '') !== '/support') return;
    try {
      // Keep this entry and Next's router fields intact; omit the URL argument
      // so saving local context does not dispatch a router navigation.
      // Native same-document fragments create a null-state entry. Its router
      // tree is still this mounted support page's last history envelope.
      const envelope = window.history.state ?? historyEnvelope.current;
      window.history.replaceState({ ...envelope, [FAQ_BROWSE_STATE_KEY]: next }, '');
      historyEnvelope.current = window.history.state;
    } catch { /* Browsing remains usable when history writes are restricted. */ }
  }
  function change(patch: Partial<FaqBrowseState>) {
    const next = { ...browseRef.current, ...patch };
    browseRef.current = next;
    setBrowse(next);
    remember(next);
  }
  function clearSearch() {
    search.current?.focus({ preventScroll: true });
    change({ query: '', originId: null });
  }

  useEffect(() => {
    const path = window.location.pathname;
    const focus = (event?: Event) => {
      if (window.location.pathname !== path) return;
      const id: unknown = event instanceof CustomEvent ? event.detail : window.location.hash.slice(1);
      if (typeof id !== 'string' || !/^faq-[1-9]\d*$/.test(id) || Number(id.slice(4)) > faqs.length) return false;
      const next = { ...defaults, openIds: [id], hashId: id };
      browseRef.current = next;
      setBrowse(next);
      setFocusedFaq(id);
      // Explicit FAQ destinations always clear filters before taking focus.
      initialized.current = true;
      // Global search fires before pushing its destination. Keep the old
      // entry's browsing context available for Back to a different hash.
      if (!(event instanceof CustomEvent) || window.location.hash === `#${id}`) remember(next);
      return true;
    };
    const restore = (event?: Event) => {
      if (window.location.pathname !== path) return;
      const saved = parseFaqBrowseState(window.history.state?.[FAQ_BROWSE_STATE_KEY]);
      const hash = window.location.hash.slice(1);
      // An entry can keep its original FAQ hash while the reader changes
      // filters. Only a new target takes precedence over those later edits.
      if (saved?.hashId !== hash && focus()) return;
      const nativeSection = initialized.current && window.history.state === null &&
        (event?.type === 'popstate' || event?.type === 'hashchange') &&
        ['faq', 'inquiry', 'resources-title', 'official-links'].includes(hash);
      // A new native section anchor keeps the live browse context. Once
      // attached to that entry, later Back/Forward restores its own edits.
      const next = saved || (nativeSection ? { ...browseRef.current, originId: null, hashId: null } : defaults);
      browseRef.current = next;
      setBrowse(next);
      setFocusedFaq(saved?.originId || (saved?.hashId && saved.openIds.includes(saved.hashId) ? saved.hashId : null));
      initialized.current = true;
      remember(next);
    };
    restore();
    window.addEventListener('hashchange', restore);
    window.addEventListener('popstate', restore);
    window.addEventListener('pageshow', restore);
    window.addEventListener('odyssey:focus-faq', focus);
    return () => {
      window.removeEventListener('hashchange', restore);
      window.removeEventListener('popstate', restore);
      window.removeEventListener('pageshow', restore);
      window.removeEventListener('odyssey:focus-faq', focus);
    };
  }, []);
  useEffect(() => {
    if (!focusedFaq) return;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        const item = document.getElementById(focusedFaq) as HTMLDetailsElement | null;
        if (item) {
          item.querySelector('summary')?.focus({ preventScroll: true });
          item.scrollIntoView({ block: 'start', behavior: 'instant' });
        }
        setFocusedFaq(null);
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [focusedFaq]);
  const results = useMemo(() => faqs.filter(faq => (category === '전체' || faq.group === category) && matchesQuery(`${faq.q} ${faq.a} ${faq.group}`, query)), [query, category]);


  return <>
    <section className="faq-section section faq-feedback" id="faq" tabIndex={-1} aria-labelledby="faq-title" onClickCapture={event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
      const anchor = event.target.closest<HTMLAnchorElement>('a[href]');
      const href = anchor?.getAttribute('href');
      const link = href?.startsWith('/guides/') || href?.startsWith('/support?inquiry=') ? anchor : null;
      const item = link?.closest<HTMLDetailsElement>('.faq-item');
      if (item) change({ originId: item.id });
    }}><div className="faq-heading"><div><p className="eyebrow">QUICK ANSWERS</p><h2 id="faq-title">자주 묻는 질문</h2></div><p>설명은 짧게, 확인할 자료는 가까이.</p></div><div className="faq-search"><label htmlFor="faq-search">질문 검색</label><div className="library-search-field"><Search size={20} aria-hidden="true" /><input ref={search} id="faq-search" type="search" maxLength={160} value={query} onChange={event => change({ query: event.target.value.slice(0, 160), originId: null })} placeholder="구독, 노드, 출금…" autoComplete="off" />{query && <button type="button" aria-label="질문 검색어 지우기" onClick={clearSearch}><X size={18} aria-hidden="true" /></button>}</div></div><div className="faq-categories" role="group" aria-label="FAQ 카테고리">{categories.map(group => <button type="button" key={group} aria-pressed={category === group} onClick={() => change({ category: group, originId: null })}>{group}</button>)}</div><p className="faq-count" role="status" aria-live="polite"><FaqCount locale="ko" count={results.length} /></p><div className="faq-results">{results.map(faq => <details className="faq-item" id={`faq-${faqs.indexOf(faq) + 1}`} key={faq.q} open={openIds.includes(`faq-${faqs.indexOf(faq) + 1}`)} onToggle={event => {
      const { id, open } = event.currentTarget;
      const current = browseRef.current.openIds;
      if (open !== current.includes(id)) change({ openIds: open ? [...current, id] : current.filter(value => value !== id) });
    }}><summary><span><small>{faq.group}</small>{faq.q}</span><ChevronDown size={19} aria-hidden="true" /></summary><div className="faq-answer"><p>{faq.a}</p>{faq.inquiry ? <Link className="text-link" href={inquiryContextHref(`faq-${faqs.indexOf(faq) + 1}`)}>이메일 문의 안내 보기</Link> : <GuideLink id={faq.related} label="관련 가이드에서 자세히 읽기" />}</div></details>)}</div>{results.length === 0 && <div className="library-empty"><h3>일치하는 질문이 없어요.</h3><p>짧은 단어로 다시 검색하거나 전체 카테고리로 넓혀보세요.</p><button type="button" className="button secondary" onClick={() => { clearSearch(); change({ category: '전체' }); }}>전체 질문 보기</button></div>}</section>
    <InquiryComposer email={participation.supportEmail} topics={categories.filter(group => group !== '전체')} />
  </>;
}
