'use client';
import { useState } from 'react';
import { youtubeVideoId } from '@/lib/safety';
import { Play } from 'lucide-react';
export function VideoPlayer({ url, title }: { url: string | null; title: string }) {
  const [load, setLoad] = useState(false);
  const id = url && youtubeVideoId(url);
  if (!id) return <div className="video-pending"><span className="quiet-label">영상 공개 준비 중</span><h2>먼저 학습 내용을 읽어보세요.</h2><p>공개 YouTube 주소가 확인되면 여기에서 영상을 볼 수 있습니다.<br />현재는 아래의 핵심 내용과 관련 가이드를 제공합니다.</p><a href="#lesson-summary" className="text-link">학습 요약으로 이동 ↓</a></div>;
  return <div className="youtube-player">{load ? <iframe src={`https://www.youtube-nocookie.com/embed/${id}`} title={title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /> : <div><p>YouTube에서 제공하는 영상을 불러옵니다.</p><button className="button" onClick={() => setLoad(true)}><Play size={18} />영상 불러오기</button></div>}</div>;
}
