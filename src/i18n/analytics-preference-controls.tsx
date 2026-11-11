'use client';

import { useState, useSyncExternalStore } from 'react';
import { getGa4Preference, setGa4Preference, subscribeGa4Preference, isGa4PrivacySignal } from './ga4-client';
import { presencePreferenceSnapshot, setPresencePreference, subscribePresencePreference } from './presence-client-store';
import { analyticsCopy } from './analytics-copy';
import type { SiteLocale } from './locales';
import styles from './analytics-settings.module.css';

const ga4PreferenceSnapshot = () => isGa4PrivacySignal() ? 'signal' : getGa4Preference();
const serverSnapshot = () => 'loading' as const;
type PreferenceState = ReturnType<typeof ga4PreferenceSnapshot> | ReturnType<typeof serverSnapshot>;

export function AnalyticsPreferenceControls({ locale }: { locale: SiteLocale }) {
  const copy = analyticsCopy[locale];
  const ga4 = useSyncExternalStore(subscribeGa4Preference, ga4PreferenceSnapshot, serverSnapshot);
  const presence = useSyncExternalStore(subscribePresencePreference, presencePreferenceSnapshot, serverSnapshot);
  return <>
    <PreferenceControl kind="ga4" state={ga4} copy={copy} save={setGa4Preference} />
    <PreferenceControl kind="presence" state={presence} copy={copy} save={setPresencePreference} />
  </>;
}

function PreferenceControl({ kind, state, copy, save }: {
  kind: 'ga4' | 'presence'; state: PreferenceState; copy: typeof analyticsCopy[SiteLocale]; save: (enabled: boolean) => boolean;
}) {
  const [failed, setFailed] = useState(false);
  const isGa4 = kind === 'ga4';
  const heading = isGa4 ? 'analytics-preference-heading' : 'presence-preference-heading';
  const locked = state === 'signal' || state === 'unavailable' || state === 'loading';
  const label = state === 'enabled' ? copy.enabled : state === 'disabled' ? copy.disabled
    : state === 'signal' ? copy.signal : state === 'unavailable' ? copy.unavailable : copy.loading;
  function choose(enabled: boolean) { setFailed(!save(enabled)); }
  return <section className={styles.preference} aria-labelledby={heading}>
    <h2 id={heading}>{isGa4 ? copy.preferenceTitle : copy.presenceTitle}</h2>
    <p className={styles.status} role="status" data-ga4-preference={isGa4 ? state : undefined} data-presence-preference={isGa4 ? undefined : state}>{label}</p>
    <div className={styles.actions}>
      <button type="button" className="button secondary" aria-pressed={state === 'enabled'} disabled={locked} onClick={() => choose(true)}>{isGa4 ? copy.enable : copy.presenceEnable}</button>
      <button type="button" className="button secondary" aria-pressed={state === 'disabled'} disabled={locked} onClick={() => choose(false)}>{isGa4 ? copy.disable : copy.presenceDisable}</button>
    </div>
    {failed && <p role="alert">{copy.saveFailed}</p>}
    <p>{isGa4 ? copy.preferenceNote : copy.presenceDetails}</p>
    {isGa4 && <noscript><p>{copy.noScript}</p></noscript>}
  </section>;
}
