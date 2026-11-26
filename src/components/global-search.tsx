'use client';
import Link from '@/i18n/document-link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, BookOpen, Compass, Gamepad2, GraduationCap, MessageCircle, Search, X } from 'lucide-react';
import { isCompositionKey } from './use-search-form-composition';
import { ResultCount, SearchAllResultsLabel } from '@/i18n/search-count-components';
import type { SearchResult } from '@/lib/global-search';
import { createDeferredModule } from '@/lib/deferred-module';
import { parseSearchReturn, searchReturnState, SEARCH_RETURN_KEY } from '@/lib/global-search-return';
import { siteHelpDestinationHref } from '@/lib/site-help-video-navigation';
import { StandaloneGameLink } from '@/i18n/osey-game-link';
import './global-search.css';

type SearchCatalog = typeof import('./global-search-catalog');
// A relative import also resolves to the generated catalog in each locale.
const catalogLoader = createDeferredModule(() => import('./global-search-catalog'));
const icons = { '페이지': Compass, '가이드': BookOpen, Academy: GraduationCap, FAQ: MessageCircle };

export function GlobalSearch({ onOpen }: { onOpen: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const resultsArea = useRef<HTMLDivElement>(null);
  const composing = useRef(false);
  const composingEscape = useRef<KeyboardEvent | null>(null);
  const generation = useRef(0);
  const restoring = useRef(false);
  const navigating = useRef(false);
  const currentPath = useRef('');
  const pathname = usePathname();
  const previousPath = useRef(pathname);
  currentPath.current = pathname;
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [catalog, setCatalog] = useState<SearchCatalog | null>(null);
  const [catalogState, setCatalogState] = useState<'idle' | 'loading' | 'ready' | 'failed'>('idle');
  const allResults = open && catalog ? catalog.search(query) : [];
  const results = allResults.slice(0, 24);
  const selected = results[active];
  const related = open && catalog && !results.length ? catalog.related(query) : [];
  const SearchPreview = catalog?.SearchPreview;
  const SearchRelatedTopics = catalog?.SearchRelatedTopics;
  const SearchEmptyActions = catalog?.SearchEmptyActions;

  function loadCatalog() {
    setCatalogState('loading');
    return catalogLoader.load().then(loaded => {
      setCatalog(loaded);
      setCatalogState('ready');
      return loaded;
    }, () => {
      setCatalogState('failed');
      return null;
    });
  }

  function clearReturn() {
    generation.current++;
    try { window.history.replaceState(searchReturnState(window.history.state, null), ''); } catch { /* Search remains usable if history writes are denied. */ }
  }
  function showSearch(initialQuery = '', restore = false) {
    if (!restore) clearReturn();
    if (!dialog.current || typeof dialog.current.showModal !== 'function') return false;
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    composingEscape.current = null;
    navigating.current = false;
    onOpen();
    setQuery(initialQuery);
    setActive(0);
    dialog.current.dataset.searchEntry = restore ? 'restored' : 'opened';
    dialog.current.dataset.searchKeyboard = 'false';
    dialog.current?.showModal();
    setOpen(true);
    if (!catalog) void loadCatalog();
    input.current?.focus();
    resultsArea.current?.scrollTo({ top: 0 });
    return true;
  }
  function closeSearch() { clearReturn(); dialog.current?.close(); }
  function prepareEmptyNavigation(destination: 'faq' | 'inquiry') {
    clearReturn();
    navigating.current = true;
    dialog.current?.close();
    if (pathname === '/support') {
      // Same-page query changes keep SupportHashFocus mounted and emit no hash event.
      // Move past the dialog's native return focus only after navigation is accepted.
      const target = document.getElementById(destination === 'inquiry' ? 'inquiry-title' : destination);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }
  function prepareNavigation(item: SearchResult) {
    generation.current++;
    const url = window.location.pathname + window.location.search + window.location.hash;
    try { window.history.replaceState(searchReturnState(window.history.state, { url, query, selectedId: item.id, scroll: Math.min(100000, Math.max(0, resultsArea.current?.scrollTop || 0)) }), ''); } catch { /* Navigation must still work. */ }
    navigating.current = true;
    dialog.current?.close();
    if (item.kind === 'FAQ' && pathname === '/support') window.dispatchEvent(new CustomEvent('odyssey:focus-faq', { detail: item.id }));
    if (item.id === 'page-site-help-videos' && siteHelpDestinationHref(pathname, item.href).startsWith('#')) {
      // Native dialog.close restores its opener. Give this accepted same-page
      // destination focus before Support's hash handler observes that button.
      const target = document.getElementById('site-help-videos');
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'k' && !composing.current && !isCompositionKey(event)) {
        if (event.defaultPrevented) return;
        event.preventDefault();
        // Keep an open confirmation or language sheet in charge of its own focus.
        if (document.querySelector('dialog[open]:not(#global-search-dialog)')) return;
        if (dialog.current?.open) closeSearch(); else {
          showSearch();
          if (dialog.current) dialog.current.dataset.searchKeyboard = 'true';
        }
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
  useEffect(() => { setReady(typeof dialog.current?.showModal === 'function'); }, []);
  useEffect(() => {
    if (previousPath.current === pathname) return;
    dialog.current?.close();
    previousPath.current = pathname;
  }, [pathname]);
  useEffect(() => {
    let documentPending = false;
    const restore = async (event: Pick<PopStateEvent, 'state'>, documentReturn = false) => {
      const ticket = ++generation.current;
      const url = window.location.pathname + window.location.search + window.location.hash;
      const value = event.state?.[SEARCH_RETURN_KEY];
      // Ordinary history traversal must not warm search. Validate the shape
      // before requesting its catalog, then validate the selected result below.
      if (!value || typeof value.selectedId !== 'string' || !parseSearchReturn(value, url, [value.selectedId])) {
        dialog.current?.close();
        return;
      }
      const candidateQuery = value && typeof value.query === 'string' && value.query.length <= 160 ? value.query : '';
      // A cold document return may need the catalog first. Reader intent must
      // cancel that pending restore even while the import is still in flight.
      documentPending = documentReturn;
      const originalFocus = document.activeElement;
      const started = performance.now();
      const loaded = await loadCatalog();
      if (ticket !== generation.current || url !== window.location.pathname + window.location.search + window.location.hash) return;
      if (!loaded) { documentPending = false; return; }
      const restoredResults = loaded.search(candidateQuery, 24);
      const snapshot = parseSearchReturn(value, url, restoredResults.map(item => item.id));
      // A standalone game unloads this component. Only its own native Back
      // may bootstrap history; refresh and ordinary entry retain closed search.
      if (documentReturn && !restoredResults.some(item => item.id === snapshot?.selectedId && loaded.isStandaloneSearchResult(item))) { documentPending = false; return; }
      if (!snapshot) { documentPending = false; dialog.current?.close(); return; }
      const settle = () => {
        if (ticket !== generation.current || url !== window.location.pathname + window.location.search + window.location.hash) return;
        if (documentReturn && document.activeElement !== originalFocus && document.activeElement !== document.body && document.activeElement !== document.documentElement && document.activeElement?.id !== 'main-content' && !dialog.current?.contains(document.activeElement)) {
          documentPending = false;
          clearReturn();
          return;
        }
        if (currentPath.current !== window.location.pathname) {
          if (performance.now() - started < 2000) window.setTimeout(settle, 30);
          return;
        }
        documentPending = false;
        restoring.current = true;
        if (!showSearch(snapshot.query, true)) { restoring.current = false; return; }
        setActive(restoredResults.findIndex(item => item.id === snapshot.selectedId));
        requestAnimationFrame(() => requestAnimationFrame(() => {
          if (ticket === generation.current && dialog.current?.open) {
            if (resultsArea.current) resultsArea.current.scrollTop = snapshot.scroll;
            input.current?.focus({ preventScroll: true });
          }
          restoring.current = false;
        }));
      };
      // Route focus and dialog-close effects run before restoring modal focus.
      window.setTimeout(settle, 120);
    };
    const restoreDocument = (event: PageTransitionEvent) => {
      if (event.persisted) restore({ state: window.history.state }, true);
    };
    const cancelDocumentRestore = () => {
      if (!documentPending) return;
      documentPending = false;
      clearReturn();
    };
    const readerEvents = ['pointerdown', 'touchstart', 'keydown', 'wheel'] as const;
    window.addEventListener('popstate', restore);
    window.addEventListener('pageshow', restoreDocument);
    for (const event of readerEvents) window.addEventListener(event, cancelDocumentRestore, { capture: true, passive: true });
    if (performance.getEntriesByType('navigation').some(entry => (entry as PerformanceNavigationTiming).type === 'back_forward')) restore({ state: window.history.state }, true);
    return () => {
      generation.current++;
      window.removeEventListener('popstate', restore);
      window.removeEventListener('pageshow', restoreDocument);
      for (const event of readerEvents) window.removeEventListener(event, cancelDocumentRestore, true);
    };
  }, []);
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [open]);
  useEffect(() => {
    if (open && selected && !restoring.current) document.getElementById(`search-result-${selected.id}`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open, selected?.id]);

  return <>
    <a href="/search" className="icon-button global-search-fallback" hidden={ready} aria-label="통합 검색 열기" title="통합 검색 (⌘ / Ctrl + K)"><Search size={19} aria-hidden="true" /></a>
    <button ref={toggle} type="button" className="icon-button global-search-toggle" hidden={!ready} aria-label="통합 검색 열기" title="통합 검색 (⌘ / Ctrl + K)" aria-haspopup="dialog" aria-expanded={open} aria-controls="global-search-dialog" onClick={event => { event.currentTarget.focus({ preventScroll: true }); showSearch(); }}><Search size={19} aria-hidden="true" /></button>
    <dialog ref={dialog} id="global-search-dialog" className="global-search-dialog" aria-labelledby="global-search-title" aria-describedby="global-search-help" onCancel={event => {
      if (composing.current || composingEscape.current) event.preventDefault();
    }} onClose={event => {
      if (event.currentTarget.open) return;
      composing.current = false;
      composingEscape.current = null;
      setOpen(false);
      if (!navigating.current) clearReturn();
      navigating.current = false;
      const active = document.activeElement;
      const previous = opener.current;
      // Opening search closes mobile navigation, which can remove its native return target.
      // Keep any destination focus already set during navigation.
      if ((!previous?.isConnected || !previous.getClientRects().length) && (active === document.body || dialog.current?.contains(active))) toggle.current?.focus({ preventScroll: true });
      opener.current = null;
    }} onKeyDown={event => {
      if (composing.current || isCompositionKey(event.nativeEvent)) {
        if (event.key === 'Escape' || event.code === 'Escape') {
          // Let the IME handle the key. If the browser also requests a dialog close,
          // guard its cancel event even if composition ends before it arrives.
          const key = event.nativeEvent;
          composingEscape.current = key;
          window.setTimeout(() => {
            if (composingEscape.current === key) composingEscape.current = null;
          }, 0);
        }
        return;
      }
      if (['ArrowDown', 'ArrowUp', 'Enter', 'Escape', 'Tab'].includes(event.key)) event.currentTarget.dataset.searchKeyboard = 'true';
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
      <div className="global-search-field"><Search size={20} aria-hidden="true" /><label className="sr-only" htmlFor="global-search-input">가이드·학습·질문 통합 검색</label><input ref={input} id="global-search-input" type="text" inputMode="search" enterKeyHint="search" role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls="global-search-results" aria-activedescendant={selected ? `search-result-${selected.id}` : undefined} autoComplete="off" maxLength={160} placeholder="노드, 가입, 스테이킹…" value={query} onChange={event => { clearReturn(); setQuery(event.target.value); setActive(0); resultsArea.current?.scrollTo({ top: 0 }); }} onCompositionStart={() => { composing.current = true; }} onCompositionEnd={() => { composing.current = false; }} onBlur={() => { composing.current = false; }} onKeyDown={event => {
        if (composing.current || isCompositionKey(event.nativeEvent)) return;
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          if (results.length) setActive(current => (current + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length);
        } else if (event.key === 'Enter' && selected) {
          event.preventDefault();
          document.getElementById(`search-result-${selected.id}`)?.click();
        }
      }} />{query && <button type="button" className="icon-button" aria-label="통합 검색어 지우기" onClick={() => { clearReturn(); setQuery(''); setActive(0); input.current?.focus(); }}><X size={17} aria-hidden="true" /></button>}</div>
      <p className="global-search-count" role="status">{!catalog ? (catalogState === 'failed' ? '검색 자료를 불러오지 못했어요. 다시 시도하거나 전체 검색을 이용해 주세요.' : '검색 자료를 불러오는 중입니다.') : query.trim() ? <ResultCount locale="ko" count={results.length} top={allResults.length > results.length} /> : '처음이라면, 여기서 시작하세요.'}</p>
      {!catalog && <div className="global-search-loading-actions">
        {catalogState === 'failed' && <button type="button" className="button secondary small" onClick={() => { input.current?.focus(); void loadCatalog(); }}>검색 자료 다시 불러오기</button>}
        <Link href={`/search?${new URLSearchParams({ q: query }).toString()}`} prefetch={false} data-search-load-fallback onNavigate={() => { clearReturn(); navigating.current = true; dialog.current?.close(); }}><SearchAllResultsLabel locale="ko" /><ArrowUpRight size={16} aria-hidden="true" /></Link>
      </div>}
      <div ref={resultsArea} className="global-search-results" id="global-search-results" role="listbox" tabIndex={-1} aria-label="통합 검색 결과" aria-busy={!catalog && catalogState === 'loading'}>
        {results.map(item => {
          const standalone = catalog!.isStandaloneSearchResult(item);
          const Icon = standalone && item.id === 'page-game' ? Gamepad2 : icons[item.kind];
          const kind = item.courseLabel || (item.kind === 'Academy' ? '학습' : item.kind === 'FAQ' ? '질문' : item.kind);
          const destination = item.readingHref && item.href === item.readingHref ? '학습 요약 읽기' : item.videoHref ? '영상 보기' : null;
          const href = item.id === 'page-site-help-videos' ? siteHelpDestinationHref(pathname, item.href) : item.href;
          if (standalone) return <StandaloneGameLink href={item.href} id={`search-result-${item.id}`} role="option" aria-selected={selected?.id === item.id} tabIndex={-1} className="global-search-result" key={item.id} onNavigate={() => prepareNavigation(item)}><Icon size={19} aria-hidden="true" /><span><strong>{item.title}</strong><small><span className="global-search-kind">{kind}</span> · {item.description}</small>{SearchPreview && <SearchPreview result={item} query={query} />}</span><ArrowUpRight size={17} aria-hidden="true" /></StandaloneGameLink>;
          return <Link id={`search-result-${item.id}`} role="option" aria-selected={selected?.id === item.id} tabIndex={-1} className="global-search-result" href={href} key={item.id} onNavigate={() => prepareNavigation(item)}><Icon size={19} aria-hidden="true" /><span><strong>{item.title}</strong><small><span className="global-search-kind">{kind}</span>{destination && <> · <span className="global-search-destination">{destination}</span></>}{item.kind !== 'Academy' && <> · {item.description}</>}</small>{SearchPreview && <SearchPreview result={item} query={query} />}</span><ArrowUpRight size={17} aria-hidden="true" /></Link>;
        })}
      </div>
      {allResults.length > results.length && <div className="global-search-all-results"><Link href={`/search?${new URLSearchParams({ q: query }).toString()}`} data-search-all-results onNavigate={() => { if (selected) prepareNavigation(selected); }}><SearchAllResultsLabel locale="ko" /><ArrowUpRight size={16} aria-hidden="true" /></Link></div>}
      {selected?.readingHref && selected.videoHref && <nav className="global-search-learning-actions" aria-label="선택한 학습 자료" aria-describedby={`search-result-${selected.id}`}>
        <span>선택한 학습 자료</span>
        <div><Link href={selected.readingHref} onNavigate={() => prepareNavigation(selected)} data-search-reading-link="">학습 요약 읽기</Link><Link href={selected.videoHref} onNavigate={() => prepareNavigation(selected)} data-search-video-link="">영상 보기</Link></div>
      </nav>}
      {catalog && !results.length && <div className="global-search-empty"><BookOpen size={24} aria-hidden="true" /><p>일치하는 내용을 찾지 못했어요.</p><span>짧은 단어로 다시 검색해 보세요.</span>{SearchRelatedTopics && <SearchRelatedTopics choices={related} onChoose={nextQuery => { clearReturn(); setQuery(nextQuery); setActive(0); resultsArea.current?.scrollTo({ top: 0 }); input.current?.focus(); }} />}{SearchEmptyActions && <SearchEmptyActions query={query} onNavigate={prepareEmptyNavigation} />}</div>}
      <div className="global-search-footer" id="global-search-help"><span>↑ ↓ 선택 · Enter 이동 · Esc 닫기</span><span>가이드 · 학습 · 질문</span></div>
    </dialog>
  </>;
}
