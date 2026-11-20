import Link from '@/i18n/document-link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { ExternalResource } from '@/components/ui';
import { MediaLanguageLabel } from '@/i18n/media-language';
import { ContentDisclosure } from '@/components/content-disclosure';
import { BitcoinReadingEntry } from '@/components/bitcoin-reading-entry';
import { BitcoinTopicVisit } from '@/components/bitcoin-recent-topic';
import { SearchReturnLink } from '@/components/search-return-link';
import { BitcoinTopicReturnLink } from '@/components/bitcoin-topic-return-link';
import { BitcoinRelatedTopicLink } from '@/components/bitcoin-topic-link';
import { BitcoinTopicBasics } from '@/components/bitcoin-topic-basics';
import { bitcoinStudyGuides, bitcoinStudyGroups, bitcoinStudySource } from '@/data/bitcoin-study';
import { bitcoinSectionEvidence } from '@/data/bitcoin-evidence';
import { indexingMetadata } from '@/lib/indexing-policy';
import { sharedOpenGraph } from '@/lib/site-metadata';
import articleStyles from '../../[slug]/page.module.css';
import styles from '@/components/bitcoin-study.module.css';

type Props = { params: Promise<{ slug: string }> };
export function generateStaticParams() { return bitcoinStudyGuides.map(({ slug }) => ({ slug })); }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const guide = bitcoinStudyGuides.find(item => item.slug === slug);
  const title = guide ? `${guide.title} | OSEY Academy` : '학습 내용을 찾을 수 없습니다';
  return { ...indexingMetadata(`/academy/bitcoin/topics/${slug}`), title, description: guide?.summary, openGraph: { ...sharedOpenGraph, title, description: guide?.summary } };
}
export default async function BitcoinTopic({ params }: Props) {
  const { slug } = await params;
  const guide = bitcoinStudyGuides.find(item => item.slug === slug);
  if (!guide) notFound();
  const group = bitcoinStudyGroups.find(item => item.id === guide.group)!;
  const sources = guide.sourceIds.flatMap(id => bitcoinStudySource(id) ?? []);
  const related = guide.related.flatMap(value => bitcoinStudyGuides.find(item => item.slug === value) ?? []);
  return <div className="container lesson-page" data-bitcoin-topic={guide.id}>
    <BitcoinReadingEntry id={guide.id} targetId="topic-summary" />
    <BitcoinTopicVisit slug={slug} />
    <header id="topic-summary" tabIndex={-1} className={styles.topicEntry} aria-labelledby="topic-title">
      <BitcoinTopicReturnLink locale="ko" topicSlug={slug} className="text-link back-link" fallback={<SearchReturnLink locale="ko" className="text-link back-link" expectedPathname={`/academy/bitcoin/topics/${slug}`} fallback={<Link href={`/academy/bitcoin#bitcoin-group-${group.id}`} className="text-link back-link"><ArrowLeft size={17} aria-hidden="true" />{group.title}</Link>} />} />
      <div className="lesson-page-intro"><p className="eyebrow">비트코인 주제별 해설</p><h1 id="topic-title">{guide.title}</h1><p className="lead">{guide.summary}</p></div>
    </header>
    <div className={articleStyles.body}>
      <article className={`reading ${articleStyles.article} ${styles.topicIntro}`}>
        <BitcoinTopicReturnLink locale="ko" topicSlug={slug} showReturn={false} fallback={<BitcoinTopicBasics topicSlug={slug} locale="ko" />} />
        {guide.sections.map((section, index) => {
          const evidence = bitcoinSectionEvidence(guide.slug, index);
          return <section key={section.heading} id={`topic-section-${index+1}`}><h2>{section.heading}</h2>{section.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
            {evidence && <details className={styles.evidence} data-topic-evidence={index}><summary>이 설명의 원문 확인</summary>
              <div className={styles.evidenceBody}>
                {evidence.note && <p className={styles.evidenceNote}>{evidence.note}</p>}
                {evidence.references.map(reference => <div className={styles.evidenceReference} key={`${reference.source.id}:${reference.href}:${reference.locator}`}>
                  <ExternalResource className={styles.evidenceLink} href={reference.href}>{reference.source.publisher} · {reference.locator}</ExternalResource>
                  {reference.source.originalLanguage ? <MediaLanguageLabel locale="ko" sourceLanguage={reference.source.originalLanguage} className={styles.evidenceLanguage} /> : <span className={styles.evidenceLanguage}>원문 언어 확인 중</span>}
                </div>)}
                <p className={styles.evidenceDate}><span>원문 대조일</span> <time dateTime={evidence.checkedAt}>{evidence.checkedAt}</time></p>
              </div>
            </details>}
          </section>;
        })}
        <section className={articleStyles.example}><h3>예를 들어</h3><p>{guide.example}</p></section>
        <section className={styles.checks}><h2>이해했는지 확인해보세요</h2><ul>{guide.checks.map(check => <li key={check}>{check}</li>)}</ul></section>
        <section className={styles.related}><h2>이어서 읽을 주제</h2>{related.map(item => <BitcoinRelatedTopicLink locale="ko" currentTopicSlug={slug} topicSlug={item.slug} key={item.id}>{item.title}<ArrowRight size={17} aria-hidden="true" /></BitcoinRelatedTopicLink>)}</section>
        <BitcoinTopicReturnLink locale="ko" topicSlug={slug} className={`text-link ${styles.basicReturn}`} />
        <div className={styles.returnActions}><Link href="/academy/bitcoin#bitcoin-topic-list" className="text-link"><ArrowLeft size={17} aria-hidden="true" />주제 목록으로 돌아가기</Link></div>
      </article>
      <aside className={articleStyles.sources} aria-labelledby="topic-sources-title"><ContentDisclosure title="설명에 사용한 자료" headingId="topic-sources-title" count={sources.length}><p className={articleStyles.sourceNote}>원문에서 설명의 범위와 작성 시점을 함께 확인하세요.</p>
        {sources.map(source => <div key={source.id} className={articleStyles.source}><ExternalResource href={source.url}>{source.title}</ExternalResource><p className={articleStyles.purpose}>{source.description}</p><p>{source.publisher}<br />{source.kind === 'community' ? '커뮤니티 관점·참고 자료' : '발행 주체의 원문'}<br />{source.originalLanguage ? <MediaLanguageLabel locale="ko" sourceLanguage={source.originalLanguage} className={articleStyles.sourceLanguage} /> : <span>원문 언어 확인 중</span>}<br /><span>자료 확인일</span> <time dateTime={source.checkedAt}>{source.checkedAt}</time></p></div>)}
        <Link href="/academy/bitcoin/resources" className="text-link">더 알아볼 자료<ArrowUpRight size={17} aria-hidden="true" /></Link>
      </ContentDisclosure></aside>
    </div>
  </div>;
}
