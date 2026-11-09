import { BitcoinStudyIndex } from '@/components/bitcoin-study-index';
import Link from '@/i18n/document-link';
import type { Metadata } from 'next';
import { ArrowRight } from 'lucide-react';
import { BitcoinCourseNav } from '@/components/bitcoin-course-nav';
import { BitcoinLessonList, BitcoinResume } from '@/components/bitcoin-progress';
import { BitcoinReadingEntry } from '@/components/bitcoin-reading-entry';
import { OseyPortraitImage } from '@/components/osey-feature-image';
import { bitcoinCourseTitle } from '@/data/bitcoin-academy';
import { indexingMetadata } from '@/lib/indexing-policy';
import { sharedOpenGraph } from '@/lib/site-metadata';
import styles from './page.module.css';

const title = `${bitcoinCourseTitle} | OSEY Academy`;
const description = '기초 8편에서 시작해 역사·기술·보관·결제와 자료 검증까지 알아보세요.';
export const metadata: Metadata = { ...indexingMetadata('/academy/bitcoin'), title, description, openGraph: { ...sharedOpenGraph, title, description } };

export default function BitcoinAcademy() {
  return <div className={`container ${styles.page}`} data-bitcoin-course>
    <BitcoinReadingEntry id="bitcoin-topic-list" targetId="bitcoin-topic-list" />
    <BitcoinCourseNav active="bitcoin" />
    <section className="academy-hero">
      <div><h1>처음 배우는 비트코인</h1><p className="lead">{description}</p><BitcoinResume /></div>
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
