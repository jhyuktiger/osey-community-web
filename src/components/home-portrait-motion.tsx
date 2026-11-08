'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import type { SiteLocale } from '@/i18n/locales';
import { homePortraitMotionLabels } from '@/i18n/home-portrait-motion-labels';
import styles from './osey-feature-image.module.css';

type DataConnection = EventTarget & { saveData?: boolean };
type ControlPosition = { top: number; right: number };

export function useHomePortraitMotion() {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const videoId = useId();
  const [permitted, setPermitted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [position, setPosition] = useState<ControlPosition | null>(null);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const connection = (navigator as Navigator & { connection?: DataConnection }).connection;
    const update = () => setPermitted(!motion.matches && !connection?.saveData && document.visibilityState === 'visible');
    update();
    motion.addEventListener('change', update);
    connection?.addEventListener?.('change', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      motion.removeEventListener('change', update);
      connection?.removeEventListener?.('change', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  useEffect(() => {
    const frame = frameRef.current;
    const wrapper = wrapperRef.current;
    if (!frame || !wrapper || !('IntersectionObserver' in window)) return;
    const measure = () => {
      const image = frame.getBoundingClientRect();
      const card = wrapper.getBoundingClientRect();
      const next = { top: image.bottom - card.top - 56, right: card.right - image.right + 12 };
      setPosition(current => current && Math.abs(current.top - next.top) < .5 && Math.abs(current.right - next.right) < .5 ? current : next);
    };
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting && entry.intersectionRatio > 0);
      measure();
    });
    observer.observe(frame);
    const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    resize?.observe(frame);
    resize?.observe(wrapper);
    window.addEventListener('resize', measure);
    measure();
    return () => {
      observer.disconnect();
      resize?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  const canLoad = permitted && visible && !failed;
  const fail = useCallback(() => {
    setFailed(true);
    setReady(false);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!canLoad) {
      setReady(false);
      return;
    }
    if (!video) return;
    let cancelled = false;
    if (paused) video.pause();
    else {
      try {
        // An eligibility change or user pause may cancel an in-flight play.
        void video.play().catch(() => { if (!cancelled) fail(); });
      } catch { fail(); }
    }
    return () => {
      cancelled = true;
      video.pause();
    };
  }, [canLoad, paused, fail]);

  return {
    wrapperRef, frameRef, videoRef, videoId, canLoad, paused, ready, position,
    fail,
    onPlaying: () => setReady(true),
    onEmptied: () => setReady(false),
    toggle: () => setPaused(value => !value),
  };
}

export type HomePortraitMotion = ReturnType<typeof useHomePortraitMotion>;

export function HomePortraitMotionControl({ motion, locale }: { motion: HomePortraitMotion; locale: SiteLocale }) {
  if (!motion.canLoad || !motion.position) return null;
  const label = homePortraitMotionLabels[locale][motion.paused ? 'play' : 'pause'];
  const Icon = motion.paused ? Play : Pause;
  return <button type="button" className={styles.motionControl} style={motion.position}
    aria-label={label} title={label} aria-controls={motion.videoId}
    onClick={motion.toggle} data-home-portrait-toggle>
    <Icon size={18} aria-hidden="true" />
  </button>;
}
