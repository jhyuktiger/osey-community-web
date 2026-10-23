import { isUsageEvent, usageRoute, usageVideoIds, type UsageEventName } from './usage-events.ts';
import { isNavigationBlocked } from './navigation-outcome.ts';
import { getLearningTopicFromUrl } from './learning-path-context.ts';

// Memory belongs to this document only, including React Strict Mode remounts.
// A full reload starts a new bounded set; no visitor identifier is issued.
const usageSeen = new Set<string>();
const MAX_DOCUMENT_EVENTS = 256;
let usageTransportFailed = false;
const videoGuideOrder = ['01', '05', '03', '04', '06', '02'];
type VideoUsageEvent = 'video_start' | 'video_complete';
const videoUsageListeners = new Set<(event: VideoUsageEvent, target: string) => void>();
const usagePrivacyOptOut = () => ['1', 'yes'].includes(navigator.doNotTrack?.toLowerCase() ?? '')
  || ['1', 'yes'].includes((window as Window & { doNotTrack?: string }).doNotTrack?.toLowerCase() ?? '')
  || !!(navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl;

/** Each optional transport subscribes directly; one sink cannot silence another. */
export function recordVideoUsage(event: VideoUsageEvent, target: string) {
  for (const listener of videoUsageListeners) { try { listener(event, target); } catch { /* Playback and other sinks remain independent. */ } }
}

export function subscribeVideoUsage(listener: (event: VideoUsageEvent, target: string) => void): () => void {
  videoUsageListeners.add(listener);
  return () => { videoUsageListeners.delete(listener); };
}

export function createUsageCollector() {
  let stopped = false;
  let currentPath = '';
  const pendingClicks = new WeakMap<Event, (() => void)[]>();
  const deferClick = (event: Event, action: () => void) => {
    const actions = pendingClicks.get(event) ?? [];
    actions.push(action); pendingClicks.set(event, actions);
  };
  // Native events can run microtasks between individual listeners. Start the
  // microtask only at window bubble, after React and navigation guards ran.
  const finishClick = (event: Event) => {
    const actions = pendingClicks.get(event);
    if (!actions) return;
    pendingClicks.delete(event);
    queueMicrotask(() => { if (!isNavigationBlocked(event)) for (const action of actions) action(); });
  };
  const eligible = () => !stopped && !usageTransportFailed && !usagePrivacyOptOut()
    && navigator.onLine !== false && document.visibilityState === 'visible';
  const emit = (event: UsageEventName, target: string) => {
    if (!eligible()) return;
    const route = usageRoute(currentPath);
    if (!route) return;
    const value = { event, target, locale: route.locale };
    if (!isUsageEvent(value)) return;
    const key = `${route.locale}:${route.target}:${event}:${target}`;
    if (usageSeen.has(key) || usageSeen.size >= MAX_DOCUMENT_EVENTS) return;
    usageSeen.add(key);
    try {
      void fetch('/api/usage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value), credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', keepalive: true })
        .then(response => { if (!response.ok) usageTransportFailed = true; })
        .catch(() => { usageTransportFailed = true; });
    } catch { usageTransportFailed = true; }
  };
  const route = (pathname: string) => {
    currentPath = pathname;
    const parsed = usageRoute(pathname);
    if (parsed) emit('page_view', parsed.target);
  };
  const click = (event: MouseEvent) => {
    if (!eligible() || event.button !== 0 || !(event.target instanceof Element)) return;
    const element = event.target;
    const emitAnchor = (name: UsageEventName, target: string) => deferClick(event, () => emit(name, target));
    const actionable = element.closest<HTMLElement>('button, a, input');
    if (actionable?.hasAttribute('disabled') || actionable?.getAttribute('aria-disabled') === 'true') return;
    const topic = element.closest<HTMLElement>('[data-learning-topic]');
    if (topic?.getAttribute('aria-pressed') === 'false') {
      const id = topic.getAttribute('data-learning-topic') ?? '';
      deferClick(event, () => {
        // Next may commit the URL before its deferred aria-pressed update.
        const committedTopic = getLearningTopicFromUrl(window.location.pathname + window.location.search);
        if (topic.getAttribute('aria-pressed') === 'true' || committedTopic === id) emit('learning_topic', id);
      });
      return;
    }
    const reading = element.closest<HTMLButtonElement>('.reading-progress button[aria-pressed="false"]');
    const lesson = usageRoute(currentPath)?.target.match(/^\/academy\/(0[1-8])$/)?.[1];
    if (reading && lesson) {
      deferClick(event, () => { if (reading.getAttribute('aria-pressed') === 'true') emit('read_mark', lesson); });
      return;
    }
    const anchor = element.closest<HTMLAnchorElement>('a[href]');
    if (!anchor || anchor.hasAttribute('download')) return;
    const href = anchor.getAttribute('href') ?? '';
    if (href.toLowerCase().startsWith('mailto:')) {
      // Never parse or copy the email address, subject or body into telemetry.
      deferClick(event, () => { if (!event.defaultPrevented) emit('inquiry_open', 'email'); });
      return;
    }
    const policy = anchor.getAttribute('data-policy-source');
    if (policy) { emitAnchor('source_compare_open', policy); return; }
    const recommendation = anchor.getAttribute('data-learning-recommendation');
    if (recommendation) { emitAnchor('learning_link', recommendation); return; }
    let url: URL;
    try { url = new URL(href, window.location.href); } catch { return; }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return;
    if (['www.youtube.com', 'youtube.com', 'm.youtube.com', 'youtu.be'].includes(url.hostname)) {
      const video = url.hostname === 'youtu.be' ? url.pathname.slice(1) : url.pathname === '/watch' ? url.searchParams.get('v') : url.pathname.startsWith('/shorts/') ? url.pathname.slice(8) : null;
      if (video && (usageVideoIds as readonly string[]).includes(video)) emitAnchor('youtube_open', video);
      return;
    }
    if (url.origin !== window.location.origin) return;
    const destination = usageRoute(url.pathname);
    if (!destination) return;
    if (destination.target === '/support' && url.hash === '#inquiry') { emitAnchor('inquiry_open', 'form'); return; }
    const next = destination.target.match(/^\/academy\/(0[1-8])$/)?.[1];
    if (!lesson || !next) return;
    const forwardVideo = anchor.closest('.academy-video-navigation') && videoGuideOrder.indexOf(next) > videoGuideOrder.indexOf(lesson);
    const forwardGuide = anchor.closest('.lesson-pagination, .lesson-next-step') && Number(next) > Number(lesson);
    if (forwardVideo || forwardGuide) emitAnchor('next_lesson', next);
  };
  const change = (event: Event) => {
    if (event.target instanceof HTMLSelectElement && event.target.hasAttribute('data-learning-topic')) emit('learning_topic', event.target.value);
  };
  const visible = () => { if (currentPath) route(currentPath); };
  // Respect privacy before installing any optional telemetry listeners.
  if (!usagePrivacyOptOut()) {
    videoUsageListeners.add(emit);
    document.addEventListener('click', click, true);
    window.addEventListener('click', finishClick);
    document.addEventListener('change', change, true);
    document.addEventListener('visibilitychange', visible);
  }
  return { route, stop() {
    stopped = true;
    videoUsageListeners.delete(emit);
    document.removeEventListener('click', click, true);
    window.removeEventListener('click', finishClick);
    document.removeEventListener('change', change, true);
    document.removeEventListener('visibilitychange', visible);
  } };
}
