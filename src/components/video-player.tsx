import Link from 'next/link';
import { MediaLanguageLabel, type MediaLanguage } from '@/i18n/media-language';
import { SummaryJump } from '@/i18n/summary-jump';
import { youtubeVideoId } from '@/lib/safety';
import { ArrowUpRight } from 'lucide-react';
import styles from './video-player.module.css';
export function VideoPlayer({ url, title, aspect = 'landscape', originalLanguage, inquiryHref, languageLabelId = 'video-original-language' }: { url: string | null; title: string; aspect?: 'portrait' | 'landscape'; originalLanguage?: MediaLanguage; inquiryHref?: string; languageLabelId?: string }) {
  const id = url && youtubeVideoId(url);
  if (!id) return <div className={styles.pending}><span className="quiet-label">영상 공개 준비 중</span><p>지금은 아래 학습 요약을 먼저 읽어보세요</p></div>;
  return <section className={`${styles.video}${aspect === 'portrait' ? ` ${styles.portraitVideo}` : ''}`} aria-label="설명 영상">
    <p className={styles.title}>{title}</p>
    {originalLanguage && <p className={styles.language}><MediaLanguageLabel locale="ko" sourceLanguage={originalLanguage} kind="video" id={languageLabelId} /></p>}
    <SummaryJump locale="ko" />
    <div className={`youtube-player ${styles.frame}`}><iframe src={`https://www.youtube-nocookie.com/embed/${id}`} title={title} aria-describedby={originalLanguage ? languageLabelId : undefined} allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /></div>
    <div className={styles.links}><a aria-describedby={originalLanguage ? languageLabelId : undefined} href={`https://www.youtube.com/watch?v=${id}`} target="_blank" rel="noopener noreferrer">YouTube에서 보기<ArrowUpRight size={16} aria-hidden="true" /><span className="sr-only"> · 새 탭에서 열림</span></a><span>재생이 안 되면 YouTube에서 확인해 주세요.</span>{inquiryHref && <Link href={inquiryHref} data-video-inquiry>이 영상에 대해 문의하기</Link>}</div>
  </section>;
}
