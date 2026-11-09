'use client';

import { useEffect } from 'react';
import { participationChecklist } from '@/data/participation-checklist';

export function StartHashFocus() {
  useEffect(() => {
    let frame = 0;
    const focus = () => {
      cancelAnimationFrame(frame);
      // Wait for the route commit and header focus before focusing the checklist.
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          const id = window.location.hash.slice(1);
          if (['start-overview-title', 'participation-checklist', 'learning-interests', ...participationChecklist.map(item => `checklist-${item.id}`)].includes(id)) {
            document.getElementById(id)?.focus({ preventScroll: true });
          }
        });
      });
    };
    focus();
    window.addEventListener('hashchange', focus);
    window.addEventListener('popstate', focus);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', focus);
      window.removeEventListener('popstate', focus);
    };
  }, []);
  return null;
}
