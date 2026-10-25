'use client';

import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { ArrowDownRight, ChevronDown } from 'lucide-react';
import { clearReadingPosition, locateReadingPosition, readReadingPosition, saveReadingPosition, type ReadingPosition } from '@/lib/guide-reading-position';
import './guide-reading-nav.css';

// This observer survives client navigation, so an unmounted guide can recognize
// an incoming history traversal before its own effects subscribe again.
let traversal: string | null = null;
if (typeof window !== 'undefined') {
  if ((performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'back_forward') traversal = location.href;
  window.addEventListener('popstate', () => { traversal = location.href; });
}

type Props = { guideId: string; updatedAt: string; sections: { title: string }[]; related: boolean };
export function GuideReadingNav({ guideId, updatedAt, sections, related }: Props) {
  const toc = useRef<HTMLElement>(null);
  const bar = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const startOver = useRef<(() => void) | null>(null);
  const fragmentNavigation = useRef<((id: string) => void) | null>(null);
  const [active, setActive] = useState('section-1');
  const [visible, setVisible] = useState(false);
  const [open, setOpen] = useState(false);
  const [persistent, setPersistent] = useState(true);
  const [progress, setProgress] = useState(0);
  const [resumed, setResumed] = useState(false);
  const entries = sections.map((section, index) => ({ id: `section-${index + 1}`, title: section.title }));
  const allEntries = [...entries, { id: 'guide-source', title: '출처와 확인 상태' }, ...(related ? [{ id: 'guide-related', title: '관련 가이드' }] : [])];

  useEffect(() => {
    const article = toc.current?.closest('article');
    const header = document.querySelector<HTMLElement>('.site-header');
    const body = article?.querySelector<HTMLElement>('.guide-body');
    if (!article || !body || !bar.current) return;
    const path = location.pathname;
    const nodes = [...body.querySelectorAll<HTMLElement>('.guide-section')];
    const targets = [...nodes, ...article.querySelectorAll<HTMLElement>('#guide-source, #guide-related')];
    let frame = 0;
    let restoreFrame = 0;
    let fragmentFrame = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;
    let interacted = false;
    let ready = false;
    let awaitingReadingInput = false;
    let latest: ReadingPosition | undefined;
    let headerHeight = header?.getBoundingClientRect().height || 0;
    let barHeight = 48;
    let observedHash = location.hash;
    let fragment: { search: string; hash: string; explicit: boolean; focus: Element | null; started: number } | null = null;
    const isTraversal = traversal === location.href;
    traversal = null;
    const saved = readReadingPosition(guideId);
    setPersistent(saved.persistent);
    const sameRoute = () => !disposed && location.pathname === path;
    const flush = () => { if (latest && !saveReadingPosition(latest) && !disposed) setPersistent(false); };
    const measure = () => {
      headerHeight = header?.getBoundingClientRect().height || 0;
      barHeight = bar.current?.getBoundingClientRect().height || 48;
      article.style.setProperty('--reading-header', `${headerHeight}px`);
      // html already supplies scroll-padding-top; add only the missing clearance.
      const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      article.style.setProperty('--reading-clearance', `${Math.max(0, headerHeight + barHeight + 16 - padding)}px`);
    };
    const update = (record = false) => {
      if (!sameRoute()) return;
      const line = headerHeight + barHeight + 16;
      const geometry = nodes.map(node => ({ id: node.id, top: node.getBoundingClientRect().top, height: node.getBoundingClientRect().height }));
      // Native scroll offsets round to CSS pixels, while section geometry may
      // remain fractional. Do not leave an aligned destination on its previous label.
      const current = targets.findLast(node => node.getBoundingClientRect().top <= line + 1);
      const position = locateReadingPosition(geometry, line + 1);
      setActive(current?.id ?? 'section-1');
      const last = targets.at(-1);
      setVisible((toc.current?.getBoundingClientRect().bottom ?? Infinity) < headerHeight && (last?.getBoundingClientRect().bottom ?? 0) > line);
      const firstTop = geometry[0]?.top || 0;
      const end = geometry.at(-1);
      setProgress(end ? Math.max(0, Math.min(1, (line - firstTop) / Math.max(1, end.top + end.height - firstTop))) : 0);
      if (record && ready && !awaitingReadingInput && position && body.getBoundingClientRect().bottom > line) {
        latest = { guideId, updatedAt, ...position };
        clearTimeout(timer);
        timer = setTimeout(flush, 200);
      }
    };
    const onScroll = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => update(true)); };
    const cancelFragment = () => { cancelAnimationFrame(fragmentFrame); fragment = null; };
    const cancelRestore = () => { interacted = true; cancelFragment(); };
    const onInput = () => { cancelRestore(); awaitingReadingInput = false; };
    const settleFragment = () => {
      const entry = fragment;
      if (!entry || !sameRoute()) return;
      if (location.search !== entry.search || location.hash !== entry.hash) {
        // A same-guide search link may commit after its click event. Only that
        // explicit intent waits; subsequent input cancels this frame sequence.
        if (entry.explicit && performance.now() - entry.started < 2000) fragmentFrame = requestAnimationFrame(settleFragment);
        else cancelFragment();
        return;
      }
      const target = targets.find(node => `#${node.id}` === entry.hash);
      if (!target) return;
      const active = document.activeElement;
      if (!entry.explicit && ((active?.matches('input, select, textarea, button, summary, [contenteditable="true"], [role="textbox"]') && active !== target) || (active !== entry.focus && active !== target && active !== document.body && active?.id !== 'main-content'))) {
        cancelFragment();
        return;
      }
      measure();
      // The native hash may have used the pre-hydration fallback margin. Use
      // the same measured line as current-section selection and TOC navigation.
      window.scrollTo({ top: window.scrollY + target.getBoundingClientRect().top - headerHeight - barHeight - 16, behavior: 'instant' });
      target.focus({ preventScroll: true });
      entry.explicit = false;
      entry.focus = target;
      update();
    };
    const scheduleFragment = () => {
      cancelAnimationFrame(fragmentFrame);
      // Native scrolling and the header's route focus must settle first.
      fragmentFrame = requestAnimationFrame(() => { fragmentFrame = requestAnimationFrame(settleFragment); });
    };
    const enterFragment = (search = location.search, hash = location.hash, explicit = false) => {
      cancelFragment();
      if (!targets.some(node => `#${node.id}` === hash)) return;
      if (explicit) interacted = true;
      fragment = { search, hash, explicit, focus: document.activeElement, started: performance.now() };
      setOpen(false);
      scheduleFragment();
    };
    const onLocationChange = (event: Event) => {
      const changed = observedHash !== location.hash;
      // A hash traversal emits popstate followed by hashchange. The second
      // event must not cancel the destination queued by the first one.
      if (!changed && event.type === 'hashchange') return;
      observedHash = location.hash;
      cancelRestore();
      latest = undefined;
      clearTimeout(timer);
      // Same-hash traversal keeps the browser's saved manual reading offset.
      if (changed) enterFragment();
    };
    const onFragmentClick = (event: globalThis.MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
      if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
      const url = new URL(link.href);
      if (url.origin === location.origin && url.pathname === path) enterFragment(url.search, url.hash, true);
    };
    fragmentNavigation.current = id => { observedHash = location.hash; enterFragment(location.search, `#${id}`, true); };
    startOver.current = () => {
      if (!sameRoute()) return;
      cancelRestore();
      cancelAnimationFrame(restoreFrame);
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      latest = undefined;
      // Focus/layout and this scroll are not new reading. Wait for the reader's
      // next input before allowing another position or cleanup save.
      awaitingReadingInput = true;
      setResumed(false);
      setOpen(false);
      setPersistent(clearReadingPosition(guideId));
      if (location.hash) {
        history.replaceState(history.state, '', `${location.pathname}${location.search}`);
        observedHash = location.hash;
        window.dispatchEvent(new Event('odyssey:guide-fragment-change'));
      }
      const heading = article.querySelector<HTMLElement>('.guide-heading h1');
      if (!heading) return;
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      measure();
      window.scrollTo({ top: window.scrollY + heading.getBoundingClientRect().top - headerHeight - 16, behavior: 'instant' });
      update();
    };
    const observer = new ResizeObserver(() => { measure(); update(); if (fragment) scheduleFragment(); });
    if (header) observer.observe(header);
    observer.observe(bar.current);
    observer.observe(body);
    measure();
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('wheel', onInput, { passive: true });
    window.addEventListener('touchstart', onInput, { passive: true });
    window.addEventListener('pointerdown', onInput, { passive: true });
    window.addEventListener('keydown', onInput, true);
    window.addEventListener('popstate', onLocationChange);
    window.addEventListener('hashchange', onLocationChange);
    document.addEventListener('click', onFragmentClick);
    window.addEventListener('pagehide', flush);
    if (!isTraversal) enterFragment();
    document.fonts?.ready.then(() => { if (sameRoute() && fragment) scheduleFragment(); });
    // The mount offset may still belong to the previous list. Check the actual
    // offset after Next's route scroll reset; input, hash and history still win.
    restoreFrame = requestAnimationFrame(() => {
      restoreFrame = requestAnimationFrame(() => {
        if (!sameRoute()) return;
        const position = saved.position;
        if (!interacted && !isTraversal && !location.hash && window.scrollY === 0 && position?.updatedAt === updatedAt) {
          const target = nodes.find(node => node.id === position.section);
          if (target) {
            // At enlarged text sizes the notice reflows. Commit its hidden UI
            // before measuring so the single restore clears the actual bar.
            flushSync(() => setResumed(true));
            measure();
            window.scrollTo({ top: window.scrollY + target.getBoundingClientRect().top + target.getBoundingClientRect().height * position.ratio - headerHeight - barHeight - 16, behavior: 'instant' });
            if (window.scrollY === 0) setResumed(false);
          }
        }
        ready = true;
        update();
      });
    });
    return () => {
      disposed = true;
      clearTimeout(timer);
      flush();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(restoreFrame);
      cancelFragment();
      observer.disconnect();
      startOver.current = null;
      fragmentNavigation.current = null;
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('wheel', onInput);
      window.removeEventListener('touchstart', onInput);
      window.removeEventListener('pointerdown', onInput);
      window.removeEventListener('keydown', onInput, true);
      window.removeEventListener('popstate', onLocationChange);
      window.removeEventListener('hashchange', onLocationChange);
      document.removeEventListener('click', onFragmentClick);
      window.removeEventListener('pagehide', flush);
      article.style.removeProperty('--reading-header');
      article.style.removeProperty('--reading-clearance');
    };
  }, [guideId, updatedAt]);

  function navigate(event: MouseEvent<HTMLAnchorElement>, id: string) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = document.getElementById(id);
    if (!target) return;
    event.preventDefault();
    setOpen(false);
    // Keep native anchor history and the existing public fragment IDs.
    if (location.hash !== `#${id}`) {
      history.pushState(history.state, '', `#${id}`);
      // pushState does not emit hashchange; invalidate URL-bound share feedback.
      window.dispatchEvent(new Event('odyssey:guide-fragment-change'));
    }
    fragmentNavigation.current?.(id);
  }

  return <>
    <nav ref={toc} className="guide-contents" aria-labelledby="guide-contents-title">
      <h2 id="guide-contents-title">이 가이드에서 확인할 내용</h2>
      <ol>{entries.map((entry, index) => <li key={entry.id}><a href={`#${entry.id}`} onClick={event => navigate(event, entry.id)}><span className="guide-contents-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span><span>{entry.title}</span><ArrowDownRight size={15} aria-hidden="true" /></a></li>)}</ol>
      <div className="guide-contents-resources">{allEntries.slice(entries.length).map(entry => <a key={entry.id} href={`#${entry.id}`} onClick={event => navigate(event, entry.id)}>{entry.title}<ArrowDownRight size={14} aria-hidden="true" /></a>)}</div>
    </nav>
    <nav ref={bar} className="guide-reading-nav" data-resumed={resumed || undefined} aria-label="읽기 위치" hidden={!visible} onKeyDown={event => { if (event.key === 'Escape' && open) { setOpen(false); toggle.current?.focus(); } }}>
      <div className="guide-reading-controls">
        <button ref={toggle} type="button" aria-expanded={open} aria-controls="guide-reading-sections" onClick={event => { event.currentTarget.focus(); setOpen(value => !value); }}>
          <span className="guide-reading-current">{resumed && <span className="guide-reading-resume-copy" role="status">이전 위치에서 이어 읽는 중</span>}<span className="guide-reading-location"><span className="guide-reading-count">{active.startsWith('section-') ? `${active.slice(8)} / ${sections.length}` : '참고'}</span><span>{allEntries.find(entry => entry.id === active)?.title}</span></span></span><span className="guide-reading-toggle">목차<ChevronDown size={15} aria-hidden="true" /></span>
        </button>
        {resumed && <button type="button" className="guide-reading-start-over" onClick={() => startOver.current?.()}>처음부터</button>}
      </div>
      <div className="guide-reading-progress" role="progressbar" aria-label="본문 읽기 위치" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}><span style={{ width: `${progress * 100}%` }} /></div>
      <ol id="guide-reading-sections" hidden={!open}>{allEntries.map(entry => <li key={entry.id}><a href={`#${entry.id}`} aria-current={active === entry.id ? 'location' : undefined} onClick={event => navigate(event, entry.id)}>{entry.title}</a></li>)}</ol>
      {!persistent && <p className="guide-reading-storage" role="status">이 브라우저에서는 현재 탭에만 읽기 위치가 남아요.</p>}
    </nav>
  </>;
}
