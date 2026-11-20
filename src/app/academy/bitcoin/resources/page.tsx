import { bitcoinAllSources } from '@/data/bitcoin-study';
import { bitcoinSourceReadings } from '@/data/bitcoin-source-reading';
import Link from '@/i18n/document-link';
import type { Metadata } from 'next';
import { ArrowLeft } from 'lucide-react';
import { ExternalResource } from '@/components/ui';
import { MediaLanguageLabel } from '@/i18n/media-language';
import { ContentDisclosure } from '@/components/content-disclosure';
import { bitcoinCourseTitle, bitcoinResources } from '@/data/bitcoin-academy';
import { indexingMetadata } from '@/lib/indexing-policy';
import { sharedOpenGraph } from '@/lib/site-metadata';
import styles from './page.module.css';

const title = ['더 알아볼 자료', bitcoinCourseTitle, 'OSEY Academy'].join(' | ');
const description = '비트코인 학습을 이어갈 수 있는 원문과 공개 교육 자료를 모았습니다.';
export const metadata: Metadata = { ...indexingMetadata('/academy/bitcoin/resources'), title, description, openGraph: { ...sharedOpenGraph, title, description } };

export default function BitcoinResourcesPage() {
  return <div className={`container ${styles.page}`} data-bitcoin-resources>
    <Link href="/academy/bitcoin" className="text-link back-link"><ArrowLeft size={17} aria-hidden="true" />비트코인 학습으로 돌아가기</Link>
    <div className="page-intro"><p className="eyebrow">{bitcoinCourseTitle}</p><h1>더 알아볼 자료</h1><p className="lead">{description}</p></div>
    <Link href="/academy/bitcoin#bitcoin-topic-list" className="text-link">주제별 더 배우기<ArrowLeft size={17} aria-hidden="true" /></Link>
    <p className={styles.note}>외부 자료는 학습을 위한 참고 링크이며 서비스 이용을 권하는 뜻은 아닙니다.</p>
    <p className={styles.note}>외부 자료는 새 탭에서 열립니다.</p>
    <div className={styles.list}>{bitcoinAllSources.map(resource => {
      const readings = bitcoinSourceReadings(resource.id);
      return <ContentDisclosure key={resource.id} className={styles.resourceDisclosure} headingId={`${resource.id}-title`} title={<span className={styles.resourceSummary}>
        <span className={styles.resourceTitle}>{resource.title}</span>
        <span className={styles.resourceMeta}><span>{resource.kind === 'community' ? '커뮤니티 학습 자료' : '원문·개발자료'} · {resource.publisher}</span>{resource.originalLanguage ? <MediaLanguageLabel locale="ko" sourceLanguage={resource.originalLanguage} /> : <span>원문 언어 확인 중</span>}</span>
      </span>}>
      <article id={resource.id} className={styles.resource} aria-labelledby={`${resource.id}-title`} tabIndex={-1}>
      <div><ExternalResource href={resource.url}>{resource.title}</ExternalResource><p className={styles.description}>{resource.description}</p>{resource.kind === 'community' && <p className={styles.note}>{resource.rightsNote}</p>}
        {readings.length === 1 ? <div className={styles.readings}>
          <p className={styles.readingCaption}>이 자료를 쉽게 풀어쓴 글</p>
          <Link href={readings[0].href} className={styles.readingLink}>{readings[0].title}</Link>
        </div> : readings.length > 1 ? <details className={styles.readings}>
          <summary>이 자료를 쉽게 풀어쓴 글</summary>
          <ul className={styles.readingList}>{readings.map(reading => <li key={reading.href}><Link href={reading.href} className={styles.readingLink}>{reading.title}</Link></li>)}</ul>
        </details> : null}
      </div>
      <p className={styles.date}><span>자료 확인일</span><time dateTime={resource.checkedAt}>{resource.checkedAt}</time></p>
    </article></ContentDisclosure>;
    })}</div>
    <p className={styles.rights}>{bitcoinResources.find(resource => resource.kind === 'official')?.rightsNote}</p>
  </div>;
}
