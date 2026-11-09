'use client';

import { useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { ACADEMY_FRAGMENT_EVENT, ACADEMY_SUMMARY_SOURCE_KEY, academySummaryHistoryState, getAcademyLessonNavigation, parseAcademySummarySource, type AcademySummarySource } from '@/lib/academy-lesson-navigation';
import { getLearningPathContext } from '@/i18n/topic-learning';

/** Native hashes and browser history can change without a Next route render. */
export function useAcademyLessonNavigation(id: string) {
  const pathname = usePathname();
  const search = useSearchParams();
  const learningPath = getLearningPathContext(`${pathname}?${search}`, 'lesson', id);
  const inLearningPath = Boolean(learningPath);
  const [state, setState] = useState(() => getAcademyLessonNavigation(id, '', false));

  useEffect(() => {
    let envelope = window.history.state;
    let pending: AcademySummarySource | null = null;
    let memory: AcademySummarySource | null = null;
    const currentUrl = () => window.location.pathname + window.location.search + window.location.hash;
    const save = (source: AcademySummarySource) => {
      const saved = parseAcademySummarySource(window.history.state?.[ACADEMY_SUMMARY_SOURCE_KEY], id, source.url);
      if (saved?.videoFragment === source.videoFragment) return;
      try {
        // Native fragments create null-state entries. Like FAQ browsing, keep
        // this page's router envelope for a state-only write with no URL.
        const state = window.history.state ?? envelope;
        window.history.replaceState({ ...state, ...academySummaryHistoryState(state, source) }, '');
        envelope = window.history.state;
      } catch { /* The clicked source remains usable in memory if writes fail. */ }
    };
    const update = (event?: Event) => {
      if (window.location.pathname !== pathname) return;
      const url = currentUrl();
      if (window.history.state) envelope = window.history.state;
      if (pending?.url === url) {
        memory = pending;
        pending = null;
        save(memory);
      } else if (event?.type === 'popstate' || window.location.hash !== '#lesson-summary') memory = null;
      const source = memory?.url === url ? memory : parseAcademySummarySource(window.history.state?.[ACADEMY_SUMMARY_SOURCE_KEY], id, url);
      setState(previous => getAcademyLessonNavigation(id, window.location.hash, inLearningPath, previous.videoKey, source?.videoFragment));
    };
    const summaryClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[data-academy-summary-video]') : null;
      if (!link || link.hasAttribute('download') || (link.target && link.target.toLowerCase() !== '_self')) return;
      const url = new URL(link.href);
      if (url.origin !== window.location.origin || url.pathname !== window.location.pathname || url.pathname !== pathname || url.search !== window.location.search || url.hash !== '#lesson-summary') return;
      const player = link.closest<HTMLElement>('[data-video-player]');
      const anchor = player?.hasAttribute('data-academy-video-anchor') ? player : player?.closest<HTMLElement>('[data-supplementary-video]');
      const fragment = link.dataset.academySummaryVideo;
      if (!anchor?.id || fragment !== `#${anchor.id}`) return;
      const source = parseAcademySummarySource({ url: url.pathname + url.search + url.hash, lessonId: id, videoFragment: fragment }, id, url.pathname + url.search + url.hash);
      if (!source) return;
      envelope = window.history.state ?? envelope;
      pending = source;
      if (currentUrl() === source.url) {
        memory = source;
        pending = null;
        save(source);
      }
      // The native anchor still owns scrolling, the URL and browser history.
      // Remember its actual player before hashchange can only see the summary.
      setState(previous => getAcademyLessonNavigation(id, url.hash, inLearningPath, previous.videoKey, fragment));
    };
    update();
    document.addEventListener('click', summaryClick);
    window.addEventListener('hashchange', update);
    window.addEventListener('popstate', update);
    window.addEventListener(ACADEMY_FRAGMENT_EVENT, update);
    return () => {
      document.removeEventListener('click', summaryClick);
      window.removeEventListener('hashchange', update);
      window.removeEventListener('popstate', update);
      window.removeEventListener(ACADEMY_FRAGMENT_EVENT, update);
    };
  }, [id, pathname, inLearningPath]);

  return { ...state, learningTopic: learningPath?.topic ?? null, learningPath };
}
