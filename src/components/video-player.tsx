'use client';
import { useEffect, useRef, useState } from 'react';
import { youtubeVideoId } from '@/lib/safety';
import { ArrowUpRight, Play } from 'lucide-react';
import styles from './video-player.module.css';
export function VideoPlayer({ url, title }: { url: string | null; title: string }) {
  const [load, setLoad] = useState(false);
  const player = useRef<HTMLIFrameElement>(null);
  const id = url && youtubeVideoId(url);
  useEffect(() => { if (load) player.current?.focus(); }, [load]);
  if (!id) return <div className={styles.pending}><span className="quiet-label">영상 공개 준비 중</span><p>지금은 아래 학습 요약을 먼저 읽어보세요</p></div>;
  return <section className={styles.video} aria-label="설명 영상">
    <p className={styles.title}>{title}</p>
    <div className={`youtube-player ${styles.frame}`}>{load
      ? <iframe ref={player} src={`https://www.youtube-nocookie.com/embed/${id}`} title={title} allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
      : <div className={styles.prompt}><Play size={26} aria-hidden="true" /><p>YouTube 영상을 불러오면 YouTube에 연결됩니다.</p><button type="button" className="button" onClick={() => setLoad(true)}>영상 불러오기</button></div>}
    </div>
    <div className={styles.links}><a href={`https://www.youtube.com/watch?v=${id}`} target="_blank" rel="noopener noreferrer">YouTube에서 보기<ArrowUpRight size={16} aria-hidden="true" /><span className="sr-only"> · 새 탭에서 열림</span></a><span>재생이 안 되면 YouTube에서 확인해 주세요.</span></div>
  </section>;
}
