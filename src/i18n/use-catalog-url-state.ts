'use client';

import { useCallback, useEffect, useRef } from 'react';
import { externalHistoryData } from '../lib/history-state';
import { createCatalogUrlWriter, shouldFlushCatalogKey } from './catalog-url-state';

/** Shared outside generated copies so all seven catalogs use one lifecycle. */
export function useCatalogUrlState(target: string, ready: boolean, onApplied: (url: string) => void) {
  const applied = useRef(onApplied);
  applied.current = onApplied;
  const writer = useRef<ReturnType<typeof createCatalogUrlWriter> | null>(null);
  useEffect(() => {
    if (!ready) return;
    const current = () => `${window.location.pathname}${window.location.search}${window.location.hash}`;
    const instance = createCatalogUrlWriter({
      current,
      replace: url => window.history.replaceState(externalHistoryData(window.history.state), '', url),
      setTimer: (run, delay) => window.setTimeout(run, delay),
      clearTimer: id => window.clearTimeout(id),
      applied: url => applied.current(url),
    });
    writer.current = instance;
    const flush = () => instance.flush();
    const cancel = () => instance.cancel();
    // Preserve the latest source entry before mouse/touch/keyboard navigation,
    // language/search dialogs, copied addresses or document departures read it.
    const keydown = (event: KeyboardEvent) => {
      const target = event.target;
      const editing = target instanceof HTMLElement && (target.isContentEditable || target.matches('input, textarea, select'));
      if (shouldFlushCatalogKey({ key: event.key, editing, isComposing: event.isComposing, keyCode: event.keyCode, metaKey: event.metaKey, ctrlKey: event.ctrlKey, altKey: event.altKey })) flush();
    };
    document.addEventListener('pointerdown', flush, true);
    document.addEventListener('click', flush, true);
    document.addEventListener('focusout', flush, true);
    document.addEventListener('keydown', keydown, true);
    window.addEventListener('pagehide', flush);
    window.addEventListener('popstate', cancel);
    return () => {
      instance.cancel();
      if (writer.current === instance) writer.current = null;
      document.removeEventListener('pointerdown', flush, true);
      document.removeEventListener('click', flush, true);
      document.removeEventListener('focusout', flush, true);
      document.removeEventListener('keydown', keydown, true);
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('popstate', cancel);
    };
  }, [ready]);
  useEffect(() => {
    if (ready) writer.current?.schedule(`${target}${window.location.hash}`);
  }, [target, ready]);
  return useCallback(() => writer.current?.cancel(), []);
}
