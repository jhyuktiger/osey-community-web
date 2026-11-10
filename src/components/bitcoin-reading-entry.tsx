'use client';

import { useEffect } from 'react';
import { bitcoinTopicBasicTargetId } from '@/i18n/bitcoin-topic-basic-origin';
import { clearBitcoinTopicBasicHistoryTarget, getBitcoinTopicBasicHistoryTarget } from '@/lib/bitcoin-topic-basic-history';

export function BitcoinReadingEntry({ id, targetId = 'bitcoin-summary' }: { id: string; targetId?: 'bitcoin-summary' | 'topic-summary' | 'bitcoin-topic-list' }) {
  useEffect(() => {
    const entryTarget = document.getElementById(targetId);
    if (!entryTarget) return;
    const pathname = window.location.pathname;
    const isTopic = targetId === 'topic-summary';
    const previousMargins = new Map<HTMLElement, string>();
    const fragments = new Map<string, string>(targetId === 'bitcoin-summary'
      ? [['#bitcoin-summary', targetId], ['#bitcoin-answer', targetId], ['#bitcoin-continue', 'bitcoin-continue']]
      : [[`#${targetId}`, targetId]]);
    if (targetId === 'bitcoin-topic-list') {
      for (const group of ['history', 'technology', 'money', 'evidence', 'practice']) {
        const groupId = `bitcoin-group-${group}`;
        fragments.set(`#${groupId}`, groupId);
      }
    }
    const fragmentTarget = (hash: string) => fragments.get(hash) ?? (isTopic ? bitcoinTopicBasicTargetId(pathname, hash) : null);
    let frame = 0;
    let restored: { search: string; hash: string; id: string } | null = null;
    const cancel = () => cancelAnimationFrame(frame);
    const enter = (search = window.location.search, hash = window.location.hash, explicit = false) => {
      cancel();
      if (explicit) restored = null;
      const historyTarget = isTopic && !explicit ? getBitcoinTopicBasicHistoryTarget(pathname, search, hash) : null;
      // A Back traversal can dispatch both popstate and hashchange.
      const restoredId = restored?.search === search && restored.hash === hash ? restored.id : null;
      const acceptedId = historyTarget ?? restoredId ?? fragmentTarget(hash);
      if (!acceptedId) return;
      const target = document.getElementById(acceptedId);
      if (!target) return;
      const focusedAtNavigation = document.activeElement;
      const started = performance.now();
      const settle = () => {
        if (window.location.pathname !== pathname) return;
        if (window.location.search !== search || window.location.hash !== hash) {
          // A same-page Next link can commit its accepted URL after the click.
          if (explicit && performance.now() - started < 2000) frame = requestAnimationFrame(settle);
          return;
        }
        const active = document.activeElement;
        if (!explicit && active !== target) {
          if (active?.matches('input, select, textarea, button, summary, [contenteditable="true"], [role="textbox"]')) return;
          // Chrome can apply the original hash's native focus after popstate.
          const nativeTopicEntry = isTopic && active === entryTarget;
          if (!nativeTopicEntry && active !== focusedAtNavigation && active !== document.body && active?.id !== 'main-content') return;
        }
        const header = document.querySelector('.site-header')?.getBoundingClientRect().height ?? 0;
        const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
        if (!previousMargins.has(target)) previousMargins.set(target, target.style.scrollMarginBlockStart);
        target.style.scrollMarginBlockStart = `${Math.max(16, header + 16 - padding)}px`;
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: 'start', behavior: 'instant' });
        if (historyTarget) {
          restored = { search, hash, id: historyTarget };
          clearBitcoinTopicBasicHistoryTarget(pathname, search, hash);
        }
      };
      // Let native hash scrolling and the shared header's route focus finish.
      frame = requestAnimationFrame(() => { frame = requestAnimationFrame(settle); });
    };
    const restore = () => enter();
    const restoreHistoryOnPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      const { search, hash } = window.location;
      if (getBitcoinTopicBasicHistoryTarget(pathname, search, hash)) restore();
    };
    const click = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
      if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
      const url = new URL(link.href);
      if (url.origin === window.location.origin && url.pathname === pathname && fragmentTarget(url.hash)) enter(url.search, url.hash, true);
    };
    restore();
    document.addEventListener('click', click);
    window.addEventListener('hashchange', restore);
    window.addEventListener('popstate', restore);
    if (isTopic) window.addEventListener('pageshow', restoreHistoryOnPageShow);
    window.addEventListener('pointerdown', cancel, { passive: true });
    window.addEventListener('wheel', cancel, { passive: true });
    window.addEventListener('keydown', cancel, true);
    window.addEventListener('pagehide', cancel);
    return () => {
      cancel();
      previousMargins.forEach((margin, element) => { element.style.scrollMarginBlockStart = margin; });
      document.removeEventListener('click', click);
      window.removeEventListener('hashchange', restore);
      window.removeEventListener('popstate', restore);
      if (isTopic) window.removeEventListener('pageshow', restoreHistoryOnPageShow);
      window.removeEventListener('pointerdown', cancel);
      window.removeEventListener('wheel', cancel);
      window.removeEventListener('keydown', cancel, true);
      window.removeEventListener('pagehide', cancel);
    };
  }, [id, targetId]);
  return null;
}
