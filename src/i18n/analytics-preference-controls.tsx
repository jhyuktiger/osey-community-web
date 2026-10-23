'use client';

import { useState, useSyncExternalStore } from 'react';
import { getGa4Preference, setGa4Preference, subscribeGa4Preference, isGa4PrivacySignal } from './ga4-client';
import { analyticsCopy } from './analytics-copy';
import type { SiteLocale } from './locales';
import styles from './analytics-settings.module.css';

const preferenceSnapshot = () => isGa4PrivacySignal() ? 'signal' : getGa4Preference();
const serverSnapshot = () => 'loading' as const;

export function AnalyticsPreferenceControls({ locale }: { locale: SiteLocale }) {
  const copy = analyticsCopy[locale];
  const state = useSyncExternalStore(subscribeGa4Preference, preferenceSnapshot, serverSnapshot);
  const [failed, setFailed] = useState(false);
  const locked = state === 'signal' || state === 'unavailable' || state === 'loading';
  const label = state === 'enabled' ? copy.enabled : state === 'disabled' ? copy.disabled
    : state === 'signal' ? copy.signal : state === 'unavailable' ? copy.unavailable : copy.loading;
  function choose(enabled: boolean) { setFailed(!setGa4Preference(enabled)); }
  return <section className={styles.preference} aria-labelledby="analytics-preference-heading">
    <h2 id="analytics-preference-heading">{copy.preferenceTitle}</h2>
    <p className={styles.status} role="status" aria-live="polite" data-ga4-preference={state}>{label}</p>
    <div className={styles.actions}>
      <button type="button" className="button secondary" aria-pressed={state === 'enabled'} disabled={locked} onClick={() => choose(true)}>{copy.enable}</button>
      <button type="button" className="button secondary" aria-pressed={state === 'disabled'} disabled={locked} onClick={() => choose(false)}>{copy.disable}</button>
    </div>
    {failed && <p role="alert">{copy.saveFailed}</p>}
    <p>{copy.preferenceNote}</p>
    <noscript><p>{copy.noScript}</p></noscript>
  </section>;
}
