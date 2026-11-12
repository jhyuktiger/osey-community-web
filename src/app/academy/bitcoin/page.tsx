import { BitcoinStudyIndex } from '@/components/bitcoin-study-index';
import Link from '@/i18n/document-link';
import type { Metadata } from 'next';
import { ArrowRight } from 'lucide-react';
import { BitcoinCourseNav } from '@/components/bitcoin-course-nav';
import { BitcoinLessonList, BitcoinResume } from '@/components/bitcoin-progress';
import { BitcoinReadingEntry } from '@/components/bitcoin-reading-entry';
import { BitcoinRecentTopic } from '@/components/bitcoin-recent-topic';
import { OseyPortraitImage } from '@/components/osey-feature-image';
import { bitcoinCourseTitle, bitcoinLessons } from '@/data/bitcoin-academy';
import { bitcoinStudyGuides } from '@/data/bitcoin-study';
import { AcademyReadingTime } from '@/i18n/academy-time-labels';
import { BitcoinArticleCount } from '@/i18n/bitcoin-course-labels';
import { indexingMetadata } from '@/lib/indexing-policy';
import { sharedOpenGraph } from '@/lib/site-metadata';
import styles from './page.module.css';

const title = `${bitcoinCourseTitle} | OSEY Academy`;
const description = '돈의 원리부터 지갑·전송·사기 예방까지, 짧은 글로 차근차근 배워보세요.';
const topicTitles = Object.fromEntries(bitcoinStudyGuides.map(({ slug, title }) => [slug, title]));
export const metadata: Metadata = { ...indexingMetadata('/academy/bitcoin'), title, description, openGraph: { ...sharedOpenGraph, title, description } };

export default function BitcoinAcademy() {
  return <div className={`container ${styles.page}`} data-bitcoin-course>
    <BitcoinReadingEntry id="bitcoin-topic-list" targetId="bitcoin-topic-list" />
    <BitcoinCourseNav active="bitcoin" />
    <section className="academy-hero">
      <div><h1>처음 배우는 비트코인</h1><p className="lead">{description}</p>
        <div className={styles.courseMeta} aria-label="기초 과정 안내" data-bitcoin-course-overview><span>처음 배우는 분께</span><BitcoinArticleCount locale="ko" kind="basic" count={bitcoinLessons.length} /><AcademyReadingTime locale="ko" minutes={bitcoinLessons.reduce((sum, lesson) => sum + lesson.minutes, 0)} /></div>
        <BitcoinResume /><BitcoinRecentTopic locale="ko" titles={topicTitles} /></div>
      <div className={`academy-brand-visual ${styles.portrait}`}><OseyPortraitImage variant="bitcoin" sizes="(max-width: 760px) 100vw, 510px" /></div>
    </section>
    <section className={styles.curriculum} aria-labelledby="bitcoin-curriculum-title">
      <div className={`section-heading ${styles.heading}`}><h2 id="bitcoin-curriculum-title">먼저 읽는 기초 8편</h2><p>순서대로 읽거나 궁금한 주제를 골라보세요.</p></div>
      <p className={styles.timeNote}>읽기 시간은 요약 분량을 기준으로 한 예상입니다.</p>
      <BitcoinLessonList />
    </section>
    <BitcoinStudyIndex />
    <div className={styles.resources}><Link href="/academy/bitcoin/resources" className="text-link">더 알아볼 자료<ArrowRight size={18} aria-hidden="true" /></Link></div>
  </div>;
}
