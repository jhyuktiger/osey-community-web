import Link from '@/i18n/document-link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { AcademyReadingTime } from '@/i18n/academy-time-labels';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { BitcoinLessonVisit, BitcoinReadToggle } from '@/components/bitcoin-progress';
import { BitcoinSelfCheck } from '@/components/bitcoin-self-check';
import { BitcoinNextLesson } from '@/components/bitcoin-next-lesson';
import { BitcoinTopicLink } from '@/components/bitcoin-topic-link';
import { BitcoinTopicBasicReturnLink } from '@/components/bitcoin-topic-basic-links';
import { BitcoinReadingEntry } from '@/components/bitcoin-reading-entry';
import { SearchReturnLink } from '@/components/search-return-link';
import { ExternalResource } from '@/components/ui';
import { MediaLanguageLabel } from '@/i18n/media-language';
import { ContentDisclosure } from '@/components/content-disclosure';
import { bitcoinCourseTitle, bitcoinLessons, bitcoinResources } from '@/data/bitcoin-academy';
import { bitcoinLessonConnections } from '@/data/bitcoin-lesson-connections';
import { bitcoinStudyGuides } from '@/data/bitcoin-study';
import { indexingMetadata } from '@/lib/indexing-policy';
import { sharedOpenGraph } from '@/lib/site-metadata';
import { ConfirmationArt } from './confirmation-art';
import styles from './page.module.css';

export function generateStaticParams() { return bitcoinLessons.map(({ slug }) => ({ slug })); }

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const lesson = bitcoinLessons.find(value => value.slug === slug);
  const title = lesson ? `${lesson.title} | OSEY Academy` : '학습 내용을 찾을 수 없습니다';
  return { ...indexingMetadata(`/academy/bitcoin/${slug}`), title, description: lesson?.summary, openGraph: { ...sharedOpenGraph, title, description: lesson?.summary } };
}

export default async function BitcoinLessonPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const index = bitcoinLessons.findIndex(value => value.slug === slug);
  const lesson = bitcoinLessons[index];
  if (!lesson) notFound();
  const previous = bitcoinLessons[index - 1];
  const next = bitcoinLessons[index + 1];
  const sources = lesson.sourceIds.flatMap(id => bitcoinResources.find(resource => resource.id === id) ?? []);
  const related = (bitcoinLessonConnections[lesson.id] ?? []).flatMap(topicSlug => bitcoinStudyGuides.find(guide => guide.slug === topicSlug) ?? []);
  return <div className="container lesson-page" data-bitcoin-article={lesson.id}>
    <BitcoinLessonVisit id={lesson.id} />
    <BitcoinReadingEntry id={lesson.id} />
    <SearchReturnLink locale="ko" className="text-link back-link" expectedPathname={`/academy/bitcoin/${slug}`} fallback={<Link href="/academy/bitcoin" className="text-link back-link"><ArrowLeft size={17} aria-hidden="true" />{bitcoinCourseTitle}</Link>} />
    <header id="bitcoin-summary" className={`lesson-page-intro ${styles.answer}`} tabIndex={-1} aria-labelledby="bitcoin-answer">
      <p className="eyebrow">{bitcoinCourseTitle} · {String(index + 1).padStart(2, '0')} / {String(bitcoinLessons.length).padStart(2, '0')} · <AcademyReadingTime locale="ko" minutes={lesson.minutes} /></p>
      <h1 id="bitcoin-answer" tabIndex={-1}>{lesson.title}</h1>
      <p className="lead">{lesson.summary}</p>
      <BitcoinTopicBasicReturnLink locale="ko" lessonSlug={slug} position="summary" />
    </header>
    <div className={styles.body}>
      <article className={`reading ${styles.article}`}>
        {lesson.sections.map(section => <section key={section.heading}>
          <h2 id={section.steps ? 'bitcoin-confirmation-heading' : undefined} className={styles.sectionTitle}>{section.heading}</h2>
          {section.steps && <ol className={styles.confirmationFlow} aria-labelledby="bitcoin-confirmation-heading" data-bitcoin-confirmation-flow>
            {section.steps.map((step, index) => <li key={step.title}><ConfirmationArt index={index} /><strong>{step.title}</strong><span>{step.description}</span></li>)}
          </ol>}
          {section.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
        </section>)}
        <section className={styles.example}><h2 className={styles.sectionTitle}>예를 들어</h2><p>{lesson.example}</p></section>
        <BitcoinSelfCheck key={lesson.id} id={lesson.id} check={lesson.check} />
        <BitcoinReadToggle id={lesson.id} />
        <BitcoinTopicBasicReturnLink locale="ko" lessonSlug={slug} position="end" />
        <nav id="bitcoin-continue" tabIndex={-1} className={`lesson-pagination ${styles.pagination}`} aria-label="비트코인 학습 순서">
          {previous ? <Link href={`/academy/bitcoin/${previous.slug}`}><ArrowLeft size={20} aria-hidden="true" /><div><span>이전 학습</span><strong>{previous.title}</strong></div></Link> : <Link href="/academy/bitcoin"><ArrowLeft size={20} aria-hidden="true" /><div><span>{bitcoinCourseTitle}</span><strong>전체 학습 목록</strong></div></Link>}
          <BitcoinNextLesson id={lesson.id} href={next ? `/academy/bitcoin/${next.slug}` : '/academy/bitcoin#bitcoin-topic-list'} title={next ? next.title : '이어서 읽을 주제'} final={!next} />
        </nav>
        <section className={styles.related} aria-labelledby="bitcoin-related-title">
          <p className={styles.optionalLabel}>선택 학습</p>
          <h2 id="bitcoin-related-title">이 주제 더 알아보기</h2>
          {related.map(guide => <BitcoinTopicLink key={guide.id} locale="ko" lessonSlug={lesson.slug} topicSlug={guide.slug}>{guide.title}</BitcoinTopicLink>)}
        </section>
      </article>
      <aside className={styles.sources} aria-labelledby="bitcoin-sources-title"><ContentDisclosure title="확인할 자료" headingId="bitcoin-sources-title" count={sources.length}>
        <p className={styles.sourceNote}>외부 자료는 새 탭에서 열립니다.</p>
        {sources.map(resource => <div key={resource.id} className={styles.source}>
          <ExternalResource href={resource.url}>{resource.title}</ExternalResource>
          <p className={styles.purpose}>{resource.description}</p>
          <p>{resource.publisher}<br />{resource.originalLanguage ? <MediaLanguageLabel locale="ko" sourceLanguage={resource.originalLanguage} className={styles.sourceLanguage} /> : <span>원문 언어 확인 중</span>}<br /><span>자료 확인일</span> <time dateTime={resource.checkedAt}>{resource.checkedAt}</time></p>
        </div>)}
        <Link href="/academy/bitcoin/resources" className="text-link">더 알아볼 자료<ArrowRight size={17} aria-hidden="true" /></Link>
      </ContentDisclosure></aside>
    </div>
  </div>;
}
