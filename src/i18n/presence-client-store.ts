'use client';
import { parsePresenceResponse } from './presence-labels';
import { hasTrackingOptOut } from './privacy-signals';

const HEARTBEAT_MS = 180_000;
const ACTIVE_WINDOW_MS = 300_000;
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

export function startPresenceTracking() {
  // Optional activity display: respect the browser's privacy preference.
  if (hasTrackingOptOut({
    doNotTrack: navigator.doNotTrack,
    windowDoNotTrack: (window as Window & { doNotTrack?: string }).doNotTrack,
    globalPrivacyControl: (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl,
  })) return () => {};
  let stopped = false;
  let lastActivity = Date.now();
  let lastRequest = 0;
  let nextAllowed = 0;
  let controller: AbortController | null = null;
  let confirmed: { active: number; at: number } | null = null;
  const eligible = () => document.visibilityState === 'visible' && navigator.onLine && Date.now() - lastActivity < ACTIVE_WINDOW_MS;
  const request = async () => {
    if (stopped || controller || !eligible() || Date.now() < nextAllowed || Date.now() - lastRequest < HEARTBEAT_MS) return;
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
    if (document.visibilityState === 'visible') {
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
