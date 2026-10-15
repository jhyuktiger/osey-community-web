'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, BookOpen, Compass, GraduationCap, MessageCircle, Search, X } from 'lucide-react';
import { faqs, guides } from '@/data/content';
import { lessons } from '@/data/academy';
import { createSearchIndex, searchContent, type SearchKind, type SearchResult } from '@/lib/global-search';
import './global-search.css';

const index = createSearchIndex({ guides, lessons, faqs });
const kinds: SearchKind[] = ['페이지', '가이드', 'Academy', 'FAQ'];
const icons = { '페이지': Compass, '가이드': BookOpen, Academy: GraduationCap, FAQ: MessageCircle };

export function GlobalSearch({ onOpen }: { onOpen: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const resultsArea = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const matches = searchContent(index, query);
  const results = kinds.flatMap(kind => matches.filter(item => item.kind === kind));
  const selected = results[active];

  function showSearch(initialQuery = '') {
    if (!dialog.current || typeof dialog.current.showModal !== 'function') return false;
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    onOpen();
    setQuery(initialQuery);
    setActive(0);
    dialog.current?.showModal();
    setOpen(true);
    input.current?.focus();
    resultsArea.current?.scrollTo({ top: 0 });
    return true;
  }
  function closeSearch() { dialog.current?.close(); }
  function prepareNavigation(item: SearchResult) {
    closeSearch();
    if (item.kind === 'FAQ' && pathname === '/support') window.dispatchEvent(new CustomEvent('odyssey:focus-faq', { detail: item.id }));
  }

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'k' && !event.isComposing) {
        event.preventDefault();
        if (dialog.current?.open) closeSearch(); else showSearch();
      }
    };
    const requestedSearch = (event: Event) => {
      if (!(event instanceof CustomEvent) || !event.cancelable) return;
      const requestedQuery: unknown = event.detail?.query;
      if (typeof requestedQuery !== 'string' || requestedQuery.length > 160) return;
      if (showSearch(requestedQuery)) event.preventDefault();
    };
    window.addEventListener('keydown', shortcut);
    window.addEventListener('odyssey:open-search', requestedSearch);
    return () => {
      window.removeEventListener('keydown', shortcut);
      window.removeEventListener('odyssey:open-search', requestedSearch);
    };
  });
  useEffect(() => { closeSearch(); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [open]);
  useEffect(() => {
    if (open && selected) document.getElementById(`search-result-${selected.id}`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open, selected?.id]);

  return <>
    <button ref={toggle} type="button" className="icon-button global-search-toggle" aria-label="통합 검색 열기" title="통합 검색 (⌘ / Ctrl + K)" aria-haspopup="dialog" aria-expanded={open} aria-controls="global-search-dialog" onClick={event => { event.currentTarget.focus({ preventScroll: true }); showSearch(); }}><Search size={19} aria-hidden="true" /></button>
    <dialog ref={dialog} id="global-search-dialog" className="global-search-dialog" aria-labelledby="global-search-title" aria-describedby="global-search-help" onClose={() => {
      setOpen(false);
      const active = document.activeElement;
      const previous = opener.current;
      // Opening search closes mobile navigation, which can remove its native return target.
      // Keep any destination focus already set during navigation.
      if ((!previous?.isConnected || !previous.getClientRects().length) && (active === document.body || dialog.current?.contains(active))) toggle.current?.focus({ preventScroll: true });
      opener.current = null;
    }} onKeyDown={event => {
      if (event.key === 'Escape') { event.preventDefault(); closeSearch(); return; }
      if (event.key !== 'Tab') return;
      const controls = event.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), [href]:not([tabindex="-1"])');
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }} onClick={event => {
      if (event.target !== event.currentTarget) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeSearch();
    }}>
      <div className="global-search-heading"><div><p className="eyebrow">FIND YOUR NEXT STEP</p><h2 id="global-search-title">궁금한 내용을 한곳에서</h2></div><button type="button" className="icon-button" aria-label="통합 검색 닫기" onClick={closeSearch}><X size={20} aria-hidden="true" /></button></div>
      <div className="global-search-field"><Search size={20} aria-hidden="true" /><label className="sr-only" htmlFor="global-search-input">가이드·Academy·FAQ 통합 검색</label><input ref={input} id="global-search-input" type="search" role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls="global-search-results" aria-activedescendant={selected ? `search-result-${selected.id}` : undefined} autoComplete="off" maxLength={160} placeholder="노드, 가입, 스테이킹…" value={query} onChange={event => { setQuery(event.target.value); setActive(0); resultsArea.current?.scrollTo({ top: 0 }); }} onKeyDown={event => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          if (results.length) setActive(current => (current + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length);
        } else if (event.key === 'Enter' && selected) {
          event.preventDefault();
          prepareNavigation(selected);
          router.push(selected.href);
        }
      }} />{query && <button type="button" className="icon-button" aria-label="통합 검색어 지우기" onClick={() => { setQuery(''); setActive(0); input.current?.focus(); }}><X size={17} aria-hidden="true" /></button>}</div>
      <p className="global-search-count" role="status">{query.trim() ? `${results.length}개 결과${results.length === 24 ? ' · 관련도 높은 순' : ''}` : '처음이라면, 여기서 시작하세요.'}</p>
      <div ref={resultsArea} className="global-search-results" id="global-search-results" role="listbox" tabIndex={-1} aria-label="통합 검색 결과">
        {kinds.map(kind => {
          const group = results.filter(item => item.kind === kind);
          if (!group.length) return null;
          const Icon = icons[kind];
          return <div role="group" aria-label={kind} className="global-search-group" key={kind}><div className="global-search-group-label" aria-hidden="true">{kind}</div>{group.map(item => <Link id={`search-result-${item.id}`} role="option" aria-selected={selected?.id === item.id} tabIndex={-1} className="global-search-result" href={item.href} key={item.id} onClick={() => prepareNavigation(item)}><Icon size={19} aria-hidden="true" /><span><strong>{item.title}</strong><small>{item.description}</small></span><ArrowUpRight size={17} aria-hidden="true" /></Link>)}</div>;
        })}
      </div>
      {!results.length && <div className="global-search-empty"><BookOpen size={24} aria-hidden="true" /><p>일치하는 내용을 찾지 못했어요.</p><span>짧은 단어로 다시 검색해 보세요.</span></div>}
      <div className="global-search-footer" id="global-search-help"><span>↑ ↓ 선택 · Enter 이동 · Esc 닫기</span><span>가이드 · Academy · FAQ</span></div>
    </dialog>
  </>;
}
