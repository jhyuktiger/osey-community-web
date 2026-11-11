'use client';
import { parsePresenceResponse } from './presence-labels';
import { hasTrackingOptOut } from './privacy-signals';

const HEARTBEAT_MS = 180_000;
const ACTIVE_WINDOW_MS = 300_000;
export const PRESENCE_PREFERENCE_KEY = 'osey-presence-preference-v1';
const preferenceListeners = new Set<() => void>();
let preferenceWriteFailed = false;
let active: number | null = null;
const listeners = new Set<() => void>();
export const presenceSnapshot = () => active;
export const presenceServerSnapshot = () => null;
export function subscribePresence(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function publish(next: number | null) {
  if (active === next) return;
  active = next;
  for (const listener of listeners) listener();
}

export function presencePreferenceSnapshot(): 'signal' | 'enabled' | 'disabled' | 'unavailable' {
  if (hasTrackingOptOut({
    doNotTrack: navigator.doNotTrack,
    windowDoNotTrack: (window as Window & { doNotTrack?: string }).doNotTrack,
    globalPrivacyControl: (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl,
  })) return 'signal';
  if (preferenceWriteFailed) return 'unavailable';
  try {
    const saved = window.localStorage.getItem(PRESENCE_PREFERENCE_KEY);
    if (saved === 'enabled') return 'enabled';
    return saved === null || saved === 'disabled' ? 'disabled' : 'unavailable';
  } catch { return 'unavailable'; }
}

export function subscribePresencePreference(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === PRESENCE_PREFERENCE_KEY || event.key === null) listener();
  };
  preferenceListeners.add(listener);
  window.addEventListener('storage', onStorage);
  window.addEventListener('pageshow', listener);
  return () => {
    preferenceListeners.delete(listener);
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('pageshow', listener);
  };
}

export function setPresencePreference(enabled: boolean): boolean {
  let saved = false;
  try {
    const value = enabled ? 'enabled' : 'disabled';
    window.localStorage.setItem(PRESENCE_PREFERENCE_KEY, value);
    saved = window.localStorage.getItem(PRESENCE_PREFERENCE_KEY) === value;
  } catch { /* An unavailable preference store leaves tracking off. */ }
  preferenceWriteFailed = !saved;
  for (const listener of preferenceListeners) {
    try { listener(); } catch { /* A settings listener cannot block another subscriber. */ }
  }
  return saved;
}

export function startPresenceTracking() {
  let stopHeartbeat: (() => void) | undefined;
  const sync = () => {
    if (presencePreferenceSnapshot() === 'enabled') {
      stopHeartbeat ??= startPresenceHeartbeat();
    } else if (stopHeartbeat) {
      stopHeartbeat();
      stopHeartbeat = undefined;
    }
  };
  const unsubscribe = subscribePresencePreference(sync);
  sync();
  return () => { unsubscribe(); stopHeartbeat?.(); };
}

function startPresenceHeartbeat() {
  let stopped = false;
  let lastActivity = Date.now();
  let lastRequest = 0;
  let nextAllowed = 0;
  let controller: AbortController | null = null;
  let confirmed: { active: number; at: number } | null = null;
  const eligible = () => presencePreferenceSnapshot() === 'enabled'
    && document.visibilityState === 'visible' && navigator.onLine && Date.now() - lastActivity < ACTIVE_WINDOW_MS;
  const request = async () => {
    if (stopped || controller || Date.now() < nextAllowed || Date.now() - lastRequest < HEARTBEAT_MS || !eligible()) return;
    lastRequest = Date.now();
    controller = new AbortController();
    const current = controller;
    const timeout = window.setTimeout(() => current.abort(), 8000);
    try {
      const response = await fetch('/api/presence', { method: 'POST', credentials: 'same-origin', cache: 'no-store', referrerPolicy: 'no-referrer', signal: current.signal });
      const value = response.ok ? parsePresenceResponse(await response.json()) : null;
      if (!stopped) {
        confirmed = value === null ? null : { active: value, at: Date.now() };
        publish(eligible() ? value : null);
        if (value === null) nextAllowed = Date.now() + 600_000;
      }
    } catch {
      if (!stopped) { confirmed = null; publish(null); nextAllowed = Date.now() + 600_000; }
    } finally {
      clearTimeout(timeout);
      if (controller === current) controller = null;
    }
  };
  const activity = () => { lastActivity = Date.now(); void request(); };
  const visibility = () => {
    if (document.visibilityState === 'visible' && presencePreferenceSnapshot() === 'enabled') {
      if (confirmed && navigator.onLine && Date.now() - confirmed.at < HEARTBEAT_MS) publish(confirmed.active);
      activity();
    }
    else publish(null);
  };
  const offline = () => { confirmed = null; publish(null); };
  const timer = window.setInterval(() => {
    if (!eligible()) publish(null);
    else void request();
  }, 30_000);
  const events = ['pointerdown', 'keydown', 'scroll'] as const;
  for (const event of events) window.addEventListener(event, activity, { passive: true });
  document.addEventListener('visibilitychange', visibility);
  window.addEventListener('online', activity);
  window.addEventListener('offline', offline);
  void request();
  return () => {
    stopped = true;
    controller?.abort();
    window.clearInterval(timer);
    for (const event of events) window.removeEventListener(event, activity);
    document.removeEventListener('visibilitychange', visibility);
    window.removeEventListener('online', activity);
    window.removeEventListener('offline', offline);
    publish(null);
  };
}
