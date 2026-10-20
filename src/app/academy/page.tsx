import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { AcademyCountSummary } from '@/i18n/learning-count-labels';
import type { Metadata } from 'next';
import { OseyPortraitImage } from '@/components/osey-feature-image';
import { AcademyLibrary } from '@/components/academy-library';
import { AcademyResume } from '@/components/academy-resume';
import { PublishedVideoList } from '@/components/published-video-list';
import { ExternalResource } from '@/components/ui';
import { lessons } from '@/data/academy';
import { participation } from '@/data/content';
import styles from './page.module.css';
export const metadata: Metadata = { title: 'OSEY Academy', description: '오세이의 8편 학습 여정으로 ODYSSEY, OneAI, 노드와 스테이킹의 핵심 내용을 이해하세요.' };
export default function Academy() {
  return <div className={`container ${styles.page}`}><section className="academy-hero"><div><p className="eyebrow">OSEY / 오세이</p><h1>쉽게 이해하는<br />오디세이 이야기</h1><p className="lead">처음 만나는 프로젝트도 어렵지 않도록.<br />오세이가 안내하는 8편의 학습 여정을 만나보세요.</p><AcademyResume /><p className="academy-note"><AcademyCountSummary locale="ko" lessons={lessons.length} videos={lessons.filter(lesson => lesson.youtubeUrl).length} /></p><Link href="/academy/05" className={`text-link ${styles.latestVideo}`}>EP.02 노드 영상 보기<ArrowUpRight size={17} aria-hidden="true" /></Link></div><div className="academy-brand-visual"><OseyPortraitImage sizes="(max-width: 760px) 100vw, 510px" /></div></section><PublishedVideoList id="academy-published-videos" className={styles.publishedVideos} /><AcademyLibrary /><section className="academy-channel section"><div><p className="eyebrow">STAY CONNECTED</p><h2>웹에서 이해하고<br />영상으로 다시 만나요</h2><p>OSEY YouTube 채널에서 공개 콘텐츠를 만나보세요.<br />EP.01 프로젝트 소개와 EP.02 노드 영상을 볼 수 있어요. 나머지 영상도 공개되면 연결합니다.</p></div><ExternalResource href={participation.youtubeChannelUrl} className="button secondary">OSEY YouTube 채널 열기</ExternalResource></section></div>;
}
