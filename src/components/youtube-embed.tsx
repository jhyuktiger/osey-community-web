'use client';

import { useEffect, useRef } from 'react';
import { connectYouTubePlayback } from '@/i18n/youtube-player';

export function YouTubeEmbed({ videoId, title, describedBy }: { videoId: string; title: string; describedBy?: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    if (frame.current) return connectYouTubePlayback(frame.current, videoId);
  }, [videoId]);
  return <iframe ref={frame} src={`https://www.youtube-nocookie.com/embed/${videoId}`} title={title} aria-describedby={describedBy} allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />;
}
