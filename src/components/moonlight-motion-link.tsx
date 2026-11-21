'use client';

import { useEffect, useRef, type ReactNode } from 'react';

const duration = 4800;
const motion: Record<string, Keyframe[]> = {
  boat: [
    { transform: 'translate(0px, 0px) rotate(0deg)', offset: 0 },
    { transform: 'translate(4px, -9px) rotate(2deg)', offset: .25 },
    { transform: 'translate(-3px, 2px) rotate(-1.5deg)', offset: .5 },
    { transform: 'translate(3px, -7px) rotate(1.5deg)', offset: .75 },
    { transform: 'translate(0px, 0px) rotate(0deg)', offset: 1 },
  ],
  moon: [{ transform: 'translateY(0px)', opacity: 1 }, { transform: 'translateY(-5px)', opacity: .92 }, { transform: 'translateY(0px)', opacity: 1 }],
  reflection: [{ transform: 'scaleX(1)', opacity: 1 }, { transform: 'scaleX(1.04)', opacity: .65, offset: .25 }, { transform: 'scaleX(1)', opacity: 1, offset: .5 }, { transform: 'scaleX(.98)', opacity: .75, offset: .75 }, { transform: 'scaleX(1)', opacity: 1 }],
  arrow: [
    { transform: 'translateX(0px)', offset: 0 },
    { transform: 'translateX(4px)', offset: .12 },
    { transform: 'translateX(0px)', offset: .24 },
    { transform: 'translateX(4px)', offset: .36 },
    { transform: 'translateX(0px)', offset: .48 },
    { transform: 'translateX(0px)', offset: 1 },
  ],
};

/** A single finite attention cue; the server-rendered native destination is always usable. */
export function MoonlightMotionLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  const anchor = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const card = anchor.current;
    if (!card) return;
    const parts = Object.keys(motion).map(name => card.querySelector<SVGElement>(`[data-moonlight-motion-part="${name}"]`));
    if (typeof IntersectionObserver !== 'function' || parts.some(part => !part || typeof part.animate !== 'function')) {
      card.dataset.moonlightMotion = 'static';
      return;
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const connection = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean } }).connection;
    let visible = false, started = false, finished = false, blocked = false, disposed = false;
    let animations: Animation[] = [];
    const cancel = () => animations.forEach(animation => animation.cancel());
    const update = () => {
      if (disposed) return;
      if (reduced.matches || connection?.saveData) {
        blocked = true;
        cancel();
        card.dataset.moonlightMotion = 'static';
        return;
      }
      if (blocked || finished) return;
      const running = visible && !document.hidden;
      if (running && !started) {
        started = true;
        try {
          for (const [index, part] of parts.entries()) animations.push(part!.animate(motion[Object.keys(motion)[index]], { duration, iterations: 1, easing: 'ease-in-out', fill: 'none' }));
        } catch {
          blocked = true;
          cancel();
          card.dataset.moonlightMotion = 'static';
          return;
        }
        void Promise.all(animations.map(animation => animation.finished)).then(() => {
          if (disposed || blocked) return;
          finished = true;
          card.dataset.moonlightMotion = 'done';
        }).catch(() => { /* Cancellation on preference change or cleanup is expected. */ });
      }
      if (!started) { card.dataset.moonlightMotion = 'idle'; return; }
      for (const animation of animations) {
        if (running && animation.playState === 'paused') animation.play();
        if (!running && animation.playState === 'running') animation.pause();
      }
      card.dataset.moonlightMotion = running ? 'running' : 'paused';
    };
    const observer = new IntersectionObserver(([entry]) => { visible = Boolean(entry?.isIntersecting && entry.intersectionRatio >= .5); update(); }, { threshold: [0, .5] });
    observer.observe(card);
    reduced.addEventListener('change', update);
    connection?.addEventListener('change', update);
    document.addEventListener('visibilitychange', update);
    update();
    return () => {
      disposed = true;
      observer.disconnect();
      reduced.removeEventListener('change', update);
      connection?.removeEventListener('change', update);
      document.removeEventListener('visibilitychange', update);
      cancel();
    };
  }, []);
  return <a ref={anchor} className={className} href={href} data-moonlight-entry="home" data-moonlight-motion="idle">{children}</a>;
}
