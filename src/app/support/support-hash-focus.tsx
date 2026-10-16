'use client';

import { useEffect } from 'react';

export function SupportHashFocus() {
  useEffect(() => {
    let frame = 0;
    const focus = () => {
      cancelAnimationFrame(frame);
      // Read the hash after Next finishes its route commit and header focus.
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          const id = window.location.hash.slice(1);
          if (id === 'official-links' || id === 'inquiry') document.getElementById(id)?.focus({ preventScroll: true });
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
