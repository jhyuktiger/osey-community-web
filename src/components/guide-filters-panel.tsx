'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ChevronDown, ChevronUp, SlidersHorizontal } from 'lucide-react';
import styles from './guide-filters-panel.module.css';

type GuideFiltersPanelProps = {
  children: ReactNode;
  activeCount: number;
  resultCount: number;
};

export function GuideFiltersPanel({ children, activeCount, resultCount }: GuideFiltersPanelProps) {
  const [enhanced, setEnhanced] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [open, setOpen] = useState(false);
  const asideRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const query = window.matchMedia('(max-width: 900px)');
    let lastFocused: Element | null = document.activeElement;
    const rememberFocus = () => {
      const focused = document.activeElement;
      lastFocused = asideRef.current?.contains(focused) ? focused : null;
    };
    const update = (isMobile: boolean) => {
      // A media query can hide and blur a control before its change event arrives.
      const activeElement = document.activeElement === document.body ? lastFocused : document.activeElement;
      if (isMobile) {
        // The sidebar becomes a closed disclosure, so move focus before hiding its controls.
        if (panelRef.current?.contains(activeElement)) toggleRef.current?.focus({ preventScroll: true });
        setOpen(false);
      } else if (activeElement instanceof HTMLElement && activeElement.matches('[data-guide-filter-select]')) {
        // The native select is replaced by its equivalent desktop choice.
        activeElement.closest('[data-guide-filter-choice]')?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.focus({ preventScroll: true });
      } else if (activeElement === toggleRef.current || activeElement === resultsRef.current) {
        panelRef.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true });
      }
      setMobile(isMobile);
    };
    setEnhanced(true);
    update(query.matches);
    const onChange = (event: MediaQueryListEvent) => update(event.matches);
    document.addEventListener('focusin', rememberFocus);
    query.addEventListener('change', onChange);
    return () => {
      document.removeEventListener('focusin', rememberFocus);
      query.removeEventListener('change', onChange);
    };
  }, []);

  const showResults = () => {
    setOpen(false);
    const results = document.getElementById('guide-results-count');
    results?.focus({ preventScroll: true });
    results?.scrollIntoView({ block: 'start', behavior: 'instant' });
  };

  return <aside ref={asideRef} className={`library-filters ${styles.filters}`} aria-label="자료 좁혀보기" data-enhanced={enhanced} data-open={open}>
    <button ref={toggleRef} id="guide-filter-toggle" type="button" className={styles.toggle} aria-label={`필터, ${activeCount}개 선택됨`} aria-expanded={mobile ? open : true} aria-controls="guide-filter-panel" onClick={() => setOpen(current => !current)}>
      <SlidersHorizontal size={18} aria-hidden="true" /><span>필터</span><span className={styles.count} aria-hidden="true">{activeCount}</span>{open ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
    </button>
    <div ref={panelRef} id="guide-filter-panel" className={styles.body}>
      {children}
      <button ref={resultsRef} type="button" className={styles.resultsAction} onClick={showResults}>결과 {resultCount}개 보기<ArrowDown size={17} aria-hidden="true" /></button>
    </div>
  </aside>;
}
