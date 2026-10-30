'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ChevronDown, SlidersHorizontal } from 'lucide-react';
import type { SiteLocale } from '@/i18n/locales';
import { selectedFilterCountLabel } from '@/i18n/search-count-labels';
import { ViewResultsLabel } from '@/i18n/search-count-components';
import styles from './guide-filters-panel.module.css';

type GuideFiltersPanelProps = {
  children: ReactNode;
  activeCount: number;
  resultCount: number;
  locale?: SiteLocale;
  desktopResultsAction?: boolean;
  onShowResults?: () => void;
};

export function GuideFiltersPanel({ children, activeCount, resultCount, locale = 'ko', desktopResultsAction = false, onShowResults }: GuideFiltersPanelProps) {
  const [enhanced, setEnhanced] = useState(false);
  const [open, setOpen] = useState(false);
  const asideRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLElement>(null);
  const disclosureRef = useRef<HTMLDetailsElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const query = window.matchMedia('(max-width: 900px)');
    let lastFocused: Element | null = document.activeElement;
    const rememberFocus = () => {
      const focused = document.activeElement;
      lastFocused = asideRef.current?.contains(focused) ? focused : null;
    };
    let initialized = false;
    const update = (isMobile: boolean) => {
      // A media query can hide and blur a control before its change event arrives.
      const activeElement = document.activeElement === document.body ? lastFocused : document.activeElement;
      if (isMobile) {
        // The sidebar becomes a closed disclosure, so move focus before hiding its controls.
        if (initialized && panelRef.current?.contains(activeElement)) toggleRef.current?.focus({ preventScroll: true });
        // Preserve a native disclosure opened before hydration on the first mobile pass.
        if (initialized && disclosureRef.current) disclosureRef.current.open = false;
      } else if (activeElement instanceof HTMLElement && activeElement.matches('[data-guide-filter-select]')) {
        // The native select is replaced by its equivalent desktop choice.
        activeElement.closest('[data-guide-filter-choice]')?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.focus({ preventScroll: true });
      } else if (activeElement === toggleRef.current || activeElement === resultsRef.current) {
        panelRef.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true });
      }
      if (!isMobile && disclosureRef.current) disclosureRef.current.open = true;
      setOpen(disclosureRef.current?.open ?? false);
      initialized = true;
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
    onShowResults?.();
    if (disclosureRef.current) disclosureRef.current.open = false;
    const results = document.getElementById('guide-results-count');
    results?.focus({ preventScroll: true });
    results?.scrollIntoView({ block: 'start', behavior: 'instant' });
  };

  return <aside ref={asideRef} className={`library-filters ${styles.filters}`} aria-label="자료 좁혀보기" data-enhanced={enhanced} data-open={open} data-desktop-results-action={desktopResultsAction}>
    <details ref={disclosureRef} className={styles.disclosure} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary ref={toggleRef} id="guide-filter-toggle" className={styles.toggle} aria-label={selectedFilterCountLabel(locale, activeCount)} aria-expanded={enhanced ? open : undefined} aria-controls="guide-filter-panel">
      <SlidersHorizontal size={18} aria-hidden="true" /><span>필터</span><span className={styles.count} aria-hidden="true">{activeCount}</span><ChevronDown size={18} aria-hidden="true" />
    </summary>
    <div ref={panelRef} id="guide-filter-panel" className={styles.body}>
      {children}
      <button ref={resultsRef} data-guide-results-action type="button" className={styles.resultsAction} onClick={showResults}><ViewResultsLabel locale={locale} count={resultCount} /><ArrowDown size={17} aria-hidden="true" /></button>
    </div>
    </details>
  </aside>;
}
