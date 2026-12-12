'use client';

import { useEffect, useRef } from 'react';
import type { createBook } from './book';
import styles from './learning-book.module.css';

type Stage = 1 | 2 | 3;
type Connection = EventTarget & {saveData?: boolean};

// Only a validated path supplies a stop. Sequential lessons and EP numbers
// have no relation to the three introductory chapters.
export function bookStop(path: { index: number; total: number } | null, mode: string): Stage {
  if (mode === 'path-complete' || mode === 'complete') return 3;
  if (!path || path.total !== 3) return 1;
  return path.index === 2 ? 3 : path.index === 1 ? 2 : 1;
}
export function LearningBook({ stage, overhead = false, paused = false }: {
  stage: Stage; overhead?: boolean; paused?: boolean;
}) {
  const surface = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!surface.current || paused || !window.IntersectionObserver || !window.matchMedia) return;
    const canvas = surface.current;
    const region = canvas.closest('.home-hero, .academy-hero');
    if (!region) return;
    const media = matchMedia('(min-width: 761px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    const forcedColors = matchMedia('(forced-colors: active)');
    const connection = (navigator as Navigator & {connection?: Connection}).connection;
    const triggers = region.querySelectorAll<HTMLElement>('[data-home-primary-learning], .hero-feature, .academy-resume > a.button, .academy-brand-visual, [data-intro-route] a');
    let scene: ReturnType<typeof createBook> = null;
    let visible = false, pending = false, failed = false, finished = false;
    let frame = 0;
    const eligible = () => !finished && !failed && visible && media.matches && !connection?.saveData && !forcedColors.matches && !document.hidden;
    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      canvas.removeAttribute('data-live');
    }
    function release() {
      stop();
      scene?.dispose();
      scene = null;
    }
    function unavailable() {
      failed = true;
      release();
    }
    async function play(event?: Event) {
      const stopIndex = Number((event?.currentTarget as HTMLElement | null)?.dataset.routeStop);
      if (!eligible() || pending || frame) return;
      pending = true;
      try {
        if (!scene) {
          const module = await import('./book');
          if (!eligible()) return;
          scene = module.createBook(canvas, overhead);
          if (!scene) return unavailable();
        }
        const width = Math.min(720, Math.round(canvas.clientWidth * Math.min(devicePixelRatio,2)));
        if (!width) return;
        const start = performance.now(), from = (stage-1)*.34;
        const to = stopIndex >= 1 && stopIndex <= 3 ? (stopIndex-1)*.34 : .95;
        let previous = -100;
        const tick = (now: number) => {
          if (!eligible() || !scene) return stop();
          const elapsed = (now-start)/1000;
          if (elapsed >= 5) return stop();
          if (now-previous >= 32) {
            const travel = Math.sin(Math.PI*elapsed/5)**2;
            try {
              scene.draw(width,elapsed,from + (to-from)*travel);
              canvas.dataset.live = 'true';
            } catch { return unavailable(); }
            previous = now;
          }
          frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      } catch { unavailable(); } finally { pending = false; }
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) release();
      else if (Array.from(triggers).some(el => el.matches(':focus-visible'))) void play();
    });
    observer.observe(canvas);
    for (const trigger of triggers) {
      trigger.addEventListener('pointerenter',play);
      trigger.addEventListener('focus',play);
    }
    canvas.addEventListener('webglcontextlost',unavailable);
    connection?.addEventListener?.('change', release);
    forcedColors.addEventListener('change', release);
    media.addEventListener('change', release);
    document.addEventListener('visibilitychange',release);
    return () => {
      finished = true;
      observer.disconnect();
      for (const trigger of triggers) {
        trigger.removeEventListener('pointerenter',play);
        trigger.removeEventListener('focus',play);
      }
      canvas.removeEventListener('webglcontextlost',unavailable);
      connection?.removeEventListener?.('change',release);
      forcedColors.removeEventListener('change',release);
      media.removeEventListener('change',release);
      document.removeEventListener('visibilitychange',release);
      release();
    };
  }, [paused,stage,overhead]);

  return <span aria-hidden="true" data-learning-book={overhead ? 'atlas' : 'book'} data-stop={stage}
    className={overhead ? styles.atlas : styles.book}
    style={{backgroundImage: `url("/voyage/${overhead ? 'atlas' : 'book'}-${stage}.webp")`}}>
    <canvas ref={surface} />
  </span>;
}
