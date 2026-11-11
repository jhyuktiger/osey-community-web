import { GA4_MEASUREMENT_ID, GA4_ORIGIN, GA4_PREFERENCE_KEY, ga4Campaign, ga4Referrer, ga4Route, ga4VideoCatalog, type Ga4Route } from './ga4-config.ts';
import { subscribeVideoUsage } from './usage-client.ts';

type Preference = 'enabled' | 'disabled' | 'unavailable';
type GoogleTag = (...arguments_: unknown[]) => void;
declare global { interface Window { dataLayer?: IArguments[]; gtag?: GoogleTag } }

const preferenceListeners = new Set<() => void>();
let users = 0;
let guardsInstalled = false;
let initialized = false;
let sdkFailed = false;
let lastPage = '';
let eventsSent = 0;
let stopPlayback: (() => void) | undefined;
let preferenceWriteFailed = false;
const disabledKey = 'ga-disable-' + GA4_MEASUREMENT_ID;
const MAX_DOCUMENT_EVENTS = 256;

function disable() {
  (window as unknown as Record<string, unknown>)[disabledKey] = true;
}

export function isGa4PrivacySignal(): boolean {
  const optedOut = (value: string | null | undefined) => value === '1' || value?.toLowerCase() === 'yes';
  return optedOut(navigator.doNotTrack) || optedOut((window as Window & { doNotTrack?: string }).doNotTrack)
    || !!(navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl;
}

export function getGa4Preference(): Preference {
  if (preferenceWriteFailed) return 'unavailable';
  try {
    const saved = window.localStorage.getItem(GA4_PREFERENCE_KEY);
    if (saved === 'enabled') return 'enabled';
    return saved === null || saved === 'disabled' ? 'disabled' : 'unavailable';
  } catch { return 'unavailable'; }
}

function clearGa4Cookies() {
  // Delete only this implementation's known cookies, without reading cookie data.
  const names = ['_ga', '_ga_' + GA4_MEASUREMENT_ID.slice(2)];
  for (const name of names) for (const domain of ['', ';Domain=osey.app', ';Domain=.osey.app']) {
    try { document.cookie = `${name}=;Max-Age=0;Path=/${domain};SameSite=Lax;Secure`; } catch { /* Optional storage may be blocked. */ }
  }
}

function notifyPreference() {
  for (const listener of preferenceListeners) { try { listener(); } catch { /* A preference view cannot interrupt navigation. */ } }
}

export function subscribeGa4Preference(listener: () => void): () => void {
  preferenceListeners.add(listener);
  return () => { preferenceListeners.delete(listener); };
}

export function setGa4Preference(enabled: boolean): boolean {
  disable();
  let saved = false;
  try {
    window.localStorage.setItem(GA4_PREFERENCE_KEY, enabled ? 'enabled' : 'disabled');
    preferenceWriteFailed = false;
    saved = getGa4Preference() === (enabled ? 'enabled' : 'disabled');
  } catch { /* An unavailable preference store keeps analytics disabled. */ }
  preferenceWriteFailed = !saved;
  if (!enabled || !saved) clearGa4Cookies();
  refresh();
  notifyPreference();
  return saved;
}

function allowedRoute(): Ga4Route | null {
  if (!users || sdkFailed || !/^G-[A-Z0-9]+$/.test(GA4_MEASUREMENT_ID) || ![GA4_ORIGIN, 'https://www.osey.app'].includes(window.location.origin)
    || isGa4PrivacySignal() || getGa4Preference() !== 'enabled') return null;
  return ga4Route(window.location.pathname);
}

function pageFields(route: Ga4Route) {
  return {
    page_location: GA4_ORIGIN + route.pathname,
    page_title: route.title,
    page_referrer: ga4Referrer(document.referrer),
    language: route.locale,
    locale: route.locale,
    ...ga4Campaign(window.location.search),
  };
}

function initialize(fields: ReturnType<typeof pageFields>) {
  if (initialized) return;
  initialized = true;
  window.dataLayer ??= [];
  window.gtag = function () { window.dataLayer!.push(arguments); };
  window.gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  window.gtag('set', { ads_data_redaction: true, url_passthrough: false, allow_google_signals: false, allow_ad_personalization_signals: false, ...fields });
  window.gtag('js', new Date());
  window.gtag('config', GA4_MEASUREMENT_ID, {
    send_page_view: false, cookie_expires: 31_536_000, cookie_update: false, cookie_flags: 'SameSite=Lax;Secure',
    allow_google_signals: false, allow_ad_personalization_signals: false,
  });
  const script = document.createElement('script');
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA4_MEASUREMENT_ID}`;
  script.async = true;
  script.referrerPolicy = 'no-referrer';
  script.addEventListener('error', () => { sdkFailed = true; disable(); script.remove(); }, { once: true });
  document.head.append(script);
}

function emit(name: string, fields: Record<string, unknown>) {
  if (eventsSent >= MAX_DOCUMENT_EVENTS) return;
  eventsSent++;
  window.gtag?.('event', name, { send_to: GA4_MEASUREMENT_ID, ...fields });
}

function reconcile() {
  const route = allowedRoute();
  if (!route) { disable(); lastPage = ''; return; }
  if (document.visibilityState !== 'visible' || navigator.onLine === false) { disable(); return; }
  const fields = pageFields(route);
  // Set safe fields before re-enabling an already loaded SDK after private pages.
  disable();
  initialize(fields);
  window.gtag?.('set', fields);
  (window as unknown as Record<string, unknown>)[disabledKey] = false;
  if (lastPage !== route.pathname) {
    lastPage = route.pathname;
    emit('page_view', fields);
  }
}

function refresh() {
  try { reconcile(); } catch { sdkFailed = true; disable(); }
}

function installGuards() {
  if (guardsInstalled) return;
  guardsInstalled = true;
  // These wrappers remain for the document lifetime: an initialized Google SDK
  // also survives React/locale layout unmounts. Exclusion happens before the URL
  // changes, rather than waiting for a React effect or Google's history listener.
  for (const method of ['pushState', 'replaceState'] as const) {
    const original = window.history[method];
    window.history[method] = function (this: History, ...arguments_: Parameters<History['pushState']>) {
      disable();
      try { return original.apply(this, arguments_); }
      finally { refresh(); }
    };
  }
  window.addEventListener('popstate', refresh, true);
  window.addEventListener('pageshow', () => { refresh(); notifyPreference(); }, true);
  window.addEventListener('online', refresh, true);
  window.addEventListener('offline', disable, true);
  document.addEventListener('visibilitychange', refresh, true);
  window.addEventListener('storage', event => {
    if (event.key !== GA4_PREFERENCE_KEY && event.key !== null) return;
    disable();
    if (getGa4Preference() !== 'enabled') clearGa4Cookies();
    refresh(); notifyPreference();
  }, true);
}

export function trackGa4Route(_pathname: string): void {
  // Read the actual current location: a delayed React effect may describe the
  // previous route after native history has already committed another one.
  refresh();
}

export function startGa4Tracking(): () => void {
  disable();
  users++;
  installGuards();
  if (users === 1) stopPlayback = subscribeVideoUsage((event, videoId) => {
    try {
      const route = allowedRoute();
      const video = Object.hasOwn(ga4VideoCatalog, videoId) ? ga4VideoCatalog[videoId] : undefined;
      if (!route || !video || route.target !== `/academy/${video.lesson_id}` || document.visibilityState !== 'visible'
        || navigator.onLine === false || !['video_start', 'video_complete'].includes(event)) return;
      refresh();
      if (!allowedRoute()) return;
      emit(event, { ...pageFields(route), video_id: videoId, ...video });
    } catch { /* Optional analytics never interrupts playback or the first-party collector. */ }
  });
  refresh();
  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    users--;
    if (!users) { stopPlayback?.(); stopPlayback = undefined; disable(); }
  };
}
