import { recordVideoUsage } from './usage-client.ts';
import { usageVideoIds } from './usage-events.ts';

// Shared across localized components, like the usage collector. Only the
// documented IFrame API owns communication with the cross-origin player.
type YouTubePlayer = { destroy(): void };
type YouTubeApi = { Player: new (iframe: HTMLIFrameElement, options: {
  events: { onStateChange(event: { data: number }): void };
}) => YouTubePlayer };
declare global { interface Window {
  YT?: YouTubeApi;
  onYouTubeIframeAPIReady?: () => void;
} }

let apiPromise: Promise<YouTubeApi | null> | undefined;
function loadYouTubeApi(): Promise<YouTubeApi | null> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise(resolve => {
    const script = document.createElement('script');
    const previousReady = window.onYouTubeIframeAPIReady;
    const finish = (api: YouTubeApi | null) => {
      clearTimeout(timeout);
      script.removeEventListener('error', failed);
      if (window.onYouTubeIframeAPIReady === ready) window.onYouTubeIframeAPIReady = previousReady;
      resolve(api);
    };
    const ready = () => {
      try { previousReady?.(); } finally { finish(window.YT?.Player ? window.YT : null); }
    };
    const failed = () => finish(null);
    const timeout = setTimeout(failed, 10_000);
    window.onYouTubeIframeAPIReady = ready;
    script.addEventListener('error', failed, { once: true });
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    document.head.append(script);
  });
  return apiPromise;
}

function playbackTrackingAllowed(): boolean {
  return !(['1', 'yes'].includes(navigator.doNotTrack?.toLowerCase() ?? '')
    || ['1', 'yes'].includes((window as Window & { doNotTrack?: string }).doNotTrack?.toLowerCase() ?? '')
    || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl);
}

/** Build the initial iframe URL before mounting any interactive player. */
export function youtubeEmbedSource(videoId: string): string {
  const src = new URL(`https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}`);
  if (playbackTrackingAllowed()) {
    src.searchParams.set('enablejsapi', '1');
    src.searchParams.set('origin', window.location.origin);
  }
  return src.href;
}

/** Attach without navigating an iframe that may already be playing. */
export function connectYouTubePlayback(iframe: HTMLIFrameElement, videoId: string): () => void {
  if (!(usageVideoIds as readonly string[]).includes(videoId) || !playbackTrackingAllowed()) return () => {};
  try {
    const src = new URL(iframe.src);
    // Never retrofit API parameters into an active frame or omit origin safety.
    if (src.origin !== 'https://www.youtube-nocookie.com' || src.pathname !== `/embed/${videoId}`
      || src.searchParams.get('enablejsapi') !== '1' || src.searchParams.get('origin') !== window.location.origin) return () => {};
  } catch { return () => {}; }
  let stopped = false;
  let player: YouTubePlayer | undefined;
  let started = false;
  let completed = false;
  const restoreIframe = (parent: ParentNode | null, next: ChildNode | null) => {
    // destroy() removes the iframe. React still owns that node, including during
    // development effect replays, so restore it before React removes/reuses it.
    if (parent && !iframe.parentNode) parent.insertBefore(iframe, next?.parentNode === parent ? next : null);
  };
  void loadYouTubeApi().then(api => {
    if (stopped || !api || !iframe.isConnected) return;
    const parent = iframe.parentNode;
    const next = iframe.nextSibling;
    try {
      player = new api.Player(iframe, { events: { onStateChange({ data }) {
        if (stopped) return;
        if (data === 1 && !started) {
          started = true;
          recordVideoUsage('video_start', videoId);
        } else if (data === 0 && started && !completed) {
          completed = true;
          recordVideoUsage('video_complete', videoId);
        }
      } } });
    } catch {
      // SDK/script blocking must never remove the basic embed or fallback link.
      restoreIframe(parent, next);
    }
  });
  return () => {
    if (stopped) return;
    stopped = true;
    const parent = iframe.parentNode;
    const next = iframe.nextSibling;
    try { player?.destroy(); } catch { /* Playback is optional; navigation stays usable. */ }
    restoreIframe(parent, next);
  };
}
