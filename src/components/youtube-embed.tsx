'use client';

import { useEffect, useRef, useState } from 'react';
import { connectYouTubePlayback, youtubeEmbedSource } from '@/i18n/youtube-player';

const htmlAttribute = (value: string) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export function YouTubeEmbed({ videoId, title, describedBy }: { videoId: string; title: string; describedBy?: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [embed, setEmbed] = useState<{ videoId: string; src: string } | null>(null);
  useEffect(() => {
    // The iframe's first navigation already includes its actual security origin.
    // Never show a basic player and later navigate it for optional telemetry.
    setEmbed({ videoId, src: youtubeEmbedSource(videoId) });
  }, [videoId]);
  useEffect(() => {
    if (embed?.videoId === videoId && frame.current) return connectYouTubePlayback(frame.current, videoId);
  }, [embed, videoId]);
  const basicSource = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}`;
  return <>
    {embed?.videoId === videoId && <iframe ref={frame} src={embed.src} title={title} aria-describedby={describedBy} allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />}
    <noscript style={{ width: '100%', height: '100%' }} dangerouslySetInnerHTML={{ __html: `<iframe src="${basicSource}" title="${htmlAttribute(title)}"${describedBy ? ` aria-describedby="${htmlAttribute(describedBy)}"` : ''} allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>` }} />
  </>;
}
