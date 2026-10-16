'use client';
import { useState } from 'react';
import { youtubeVideoId } from '@/lib/safety';
import { Play } from 'lucide-react';
import styles from './video-player.module.css';
export function VideoPlayer({ url, title }: { url: string | null; title: string }) {
  const [load, setLoad] = useState(false);
  const id = url && youtubeVideoId(url);
  if (!id) return <div className={styles.pending}><span className="quiet-label">영상 공개 준비 중</span><p>지금은 아래 학습 요약을 먼저 읽어보세요</p></div>;
  return <div className="youtube-player">{load ? <iframe src={`https://www.youtube-nocookie.com/embed/${id}`} title={title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /> : <div><p>YouTube에서 제공하는 영상을 불러옵니다.</p><button className="button" onClick={() => setLoad(true)}><Play size={18} />영상 불러오기</button></div>}</div>;
}
