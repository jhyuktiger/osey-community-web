'use client';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { SiteLocale } from '@/i18n/locales';
import { presenceLabels, presenceMessage } from '@/i18n/presence-labels';
import { presenceSnapshot, presenceServerSnapshot, subscribePresence, startPresenceTracking } from '@/i18n/presence-client-store';
import styles from './presence-status.module.css';

export function PresenceTracker() {
  useEffect(() => startPresenceTracking(), []);
  return null;
}
export function PresenceStatus({ locale = 'ko' }: { locale?: SiteLocale }) {
  const active = useSyncExternalStore(subscribePresence, presenceSnapshot, presenceServerSnapshot);
  const slot = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!slot.current || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(slot.current);
    return () => observer.disconnect();
  }, []);
  const labels = presenceLabels[locale];
  return <div ref={slot} className={styles.slot} data-presence-slot>
    {active !== null && <div className={styles.status} role="status" data-presence-status data-state="online" data-animate={visible}>
      <span className={styles.dot} data-presence-dot aria-hidden="true" />
      <span>{presenceMessage(locale, active)}<span className={styles.basis} title={labels.method}>{labels.basis}</span></span>
    </div>}
  </div>;
}
