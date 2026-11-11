'use client';

import { useEffect, useRef, useState } from 'react';
import { connectYouTubePlayback, youtubeEmbedSource } from '@/i18n/youtube-player';
import { ACADEMY_FRAGMENT_EVENT } from '@/lib/academy-lesson-navigation';

const htmlAttribute = (value: string) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export function YouTubeEmbed({ videoId, title, describedBy, className }: { videoId: string; title: string; describedBy?: string; className: string }) {
  const container = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const loadedVideo = useRef<string | null>(null);
  const [embed, setEmbed] = useState<{ videoId: string; src: string } | null>(null);
  useEffect(() => {
    const player = container.current;
    if (!player || loadedVideo.current === videoId) return;
    const pathname = window.location.pathname;
    const anchor = player.closest<HTMLElement>('[data-academy-video-anchor], [data-supplementary-video]');
    const intentEvents = ['hashchange', 'popstate', 'pageshow', ACADEMY_FRAGMENT_EVENT] as const;
    let observer: IntersectionObserver | undefined;
    let observationFrame = 0;
    const stop = () => {
      cancelAnimationFrame(observationFrame);
      observer?.disconnect();
      for (const event of intentEvents) window.removeEventListener(event, openSelectedVideo);
      window.removeEventListener('scroll', openVisibleVideo);
      window.removeEventListener('resize', openVisibleVideo);
    };
    function openVideo() {
      if (!player?.isConnected || window.location.pathname !== pathname || loadedVideo.current === videoId) return;
      stop();
      loadedVideo.current = videoId;
      // Set the real security origin before the first iframe request. Once
      // opened, the player keeps its playback state through fragment changes.
      setEmbed({ videoId, src: youtubeEmbedSource(videoId) });
    }
    function openSelectedVideo() {
      if (anchor?.id && window.location.hash === `#${anchor.id}`) openVideo();
    }
    function openVisibleVideo() {
      const bounds = player?.getBoundingClientRect();
      if (bounds && bounds.height > 0 && bounds.bottom > 0 && bounds.top < window.innerHeight) openVideo();
    }
    // The static HTML's only iframe is in noscript. Decide from the committed
    // client URL before rendering the first active iframe or its YouTube API.
    if (window.location.hash !== '#lesson-summary') {
      openVideo();
      return;
    }
    for (const event of intentEvents) window.addEventListener(event, openSelectedVideo);
    observationFrame = requestAnimationFrame(() => {
      // Native and Academy hash scrolling can settle after hydration. Wait
      // before measuring so the initial top-of-page frame cannot trigger load.
      observationFrame = requestAnimationFrame(() => {
        if (typeof IntersectionObserver === 'function') {
          observer = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting && entry.intersectionRatio > 0)) openVideo();
          });
          observer.observe(player);
        } else {
          window.addEventListener('scroll', openVisibleVideo, { passive: true });
          window.addEventListener('resize', openVisibleVideo);
          openVisibleVideo();
        }
      });
    });
    return stop;
  }, [videoId]);
  useEffect(() => {
    if (embed?.videoId === videoId && frame.current) return connectYouTubePlayback(frame.current, videoId);
  }, [embed, videoId]);
  const basicSource = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}`;
  return <div className={className} ref={container} data-video-frame>
    {embed?.videoId === videoId && <iframe ref={frame} src={embed.src} title={title} aria-describedby={describedBy} allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />}
    <noscript style={{ width: '100%', height: '100%' }} dangerouslySetInnerHTML={{ __html: `<iframe src="${basicSource}" title="${htmlAttribute(title)}"${describedBy ? ` aria-describedby="${htmlAttribute(describedBy)}"` : ''} allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>` }} />
  </div>;
}
