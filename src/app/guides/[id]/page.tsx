import { NodePolicyComparison } from '@/i18n/node-policy-comparison';
import { BotComputingScheduleNotice, BotComputingScheduleSource } from '@/components/bot-computing-schedule-notice';
import { botComputingScheduleGuideIds } from '@/data/bot-computing-schedule';
import { LearningPathReturn, LearningPathNavigation } from '@/i18n/learning-path-navigation';
import { lessons } from '@/data/academy';
import { AcademyLessonLink } from '@/components/academy-lesson-link';
import { PrivatePdfNote } from '@/components/private-pdf-note';
import { RelatedFaqs } from '@/components/related-faqs';
import { accountGuideNotice } from '@/data/resources';
import { RelatedGuideLink } from '@/components/related-guide-link';
import type { Metadata } from 'next';
import { indexingMetadata } from '@/lib/indexing-policy';
import { notFound } from 'next/navigation';
import Link from '@/i18n/document-link';
import { ArrowLeft, ArrowUpRight, Info } from 'lucide-react';
import { guides, stages, topics } from '@/data/content';
import { nodeBenefitPolicy, nodePolicyGuideIds } from '@/data/node-policy';
import { ExternalResource } from '@/components/ui';
import { ShareButton } from '@/components/share-button';
import { GuideBookmark } from '@/components/guide-bookmark';
import { GuideReadingNav } from '@/components/guide-reading-nav';
import { GuideLearningVisit } from '@/components/guide-learning-visit';
import { GuideReturnLink } from '@/components/guide-return-link';
import { GuideTable } from '@/components/guide-table';
import { sharedOpenGraph } from '@/lib/site-metadata';
import { InquiryContextLink } from '@/components/inquiry-context-link';
import { ReadingTimeLabel } from '@/i18n/quantity-label-components';
import { SiteHelpVideo } from '@/components/site-help-video';
import '@/components/library.css';
import '@/components/guide-reading.css';

type Props = { params: Promise<{ id: string }> };
export function generateStaticParams() { return guides.map(guide => ({ id: guide.id })); }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const guide = guides.find(item => item.id === id);
  return guide ? { ...indexingMetadata(`/guides/${id}`), title: guide.title, description: guide.desc, openGraph: { ...sharedOpenGraph, title: guide.title, description: guide.desc, type: 'article' } } : { title: '가이드를 찾을 수 없어요' };
}

export default async function GuidePage({ params }: Props) {
  const { id } = await params;
  const guide = guides.find(item => item.id === id);
  if (!guide) notFound();
  const lessonTitles = lessons.map(({ id, title }) => ({ id, title }));
  const guideTitles = guides.map(({ id, title }) => ({ id, title }));
  const hasAccountGuide = ['wallet-check', 'signup-guide', 'node-purchase'].includes(guide.id);
  // Opt in only short scalar comparisons; prose and wider tables keep their reading width.
  const hasCompactTables = ['oneai-overview', 'staking-terms'].includes(guide.id);

  return <div className="container guide-detail guide-reading-detail">
    <GuideLearningVisit id={id} />
    <nav className="guide-breadcrumb" aria-label="현재 위치"><LearningPathReturn kind="guide" id={id} locale="ko" fallback={<GuideReturnLink guideId={id}><ArrowLeft size={17} aria-hidden="true" />자료실</GuideReturnLink>} /><span aria-hidden="true">/</span><span>{topics[guide.topic]}</span></nav>
    <article className="guide-article"><header className="guide-heading"><p className="eyebrow">{guide.kind} · {stages[guide.stage]}</p><h1>{guide.title}</h1><p className="lead">{guide.lead}</p><div className="guide-meta"><span><ReadingTimeLabel locale="ko" count={guide.minutes} /></span><time dateTime={guide.updatedAt}>{guide.updatedAt.replaceAll('-', '.')} 개정</time><GuideBookmark id={guide.id} /><ShareButton /></div></header>
      {['project-overview', 'botchain-carypact'].includes(id) && <p className="guide-inquiry" data-guide-intro-video><AcademyLessonLink id="01" videoKey="01" className="text-link">EP.01 프로젝트 소개 영상 보기<ArrowUpRight size={17} aria-hidden="true" /></AcademyLessonLink></p>}
      {id === 'wallet-check' && <SiteHelpVideo kind="wallet-safety" locale="ko" />}
      {id === 'reading-sources' && <SiteHelpVideo kind="source-check" locale="ko" />}
      {hasAccountGuide && <aside className="guide-account-note"><Info size={20} aria-hidden="true" /><div><strong>계정 등록·활성화 가이드</strong><p data-account-guide-notice>{accountGuideNotice}</p><PrivatePdfNote locale="ko" /></div></aside>}
      <GuideReadingNav key={guide.id} guideId={guide.id} updatedAt={guide.updatedAt} sections={guide.sections.map(section => ({ title: section.title }))} related={Boolean(guide.related)} />
      <div className="guide-body reading">{guide.sections.map((section, index) => botComputingScheduleGuideIds.some(guideId => guideId === guide.id) && section.title === 'BOT 컴퓨팅 파워 지급 일정' ? <BotComputingScheduleNotice key={`${guide.id}-${index}`} locale="ko" id={`section-${index + 1}`} title={section.title} className="guide-section" compact={id !== 'computing-power'} foldSchedule={id === 'computing-power'} /> : <section className="guide-section" key={`${guide.id}-${index}`} id={`section-${index + 1}`} tabIndex={-1} aria-labelledby={`section-${index + 1}-title`}><h2 id={`section-${index + 1}-title`}>{section.title}</h2>{section.text && section.text.split(/\n\s*\n/).map((paragraph, i) => <p key={i}>{paragraph}</p>)}{id === 'botchain-carypact' && section.title === 'BOT Chain의 120일 프로그램' && <div className="guide-inquiry">
        <Link className="text-link" href="/staking">ODS 스테이킹 변경 안내<ArrowUpRight size={16} aria-hidden="true" /></Link><br />
        <Link className="text-link" href="/nodes#bot-computing-schedule">노드 청약 후 BOT 지급 일정<ArrowUpRight size={16} aria-hidden="true" /></Link>
      </div>}{guide.id === 'reading-sources' && index === 1 && <p className="guide-inquiry"><Link className="text-link" href="/academy/01?learning=overview#lesson-summary">입문 3편 시작하기<ArrowUpRight size={16} aria-hidden="true" /></Link></p>}{guide.id === 'reading-sources' && index === 2 && <p className="guide-inquiry"><Link className="text-link" href="/guides">가이드 자료실<ArrowUpRight size={16} aria-hidden="true" /></Link><br /><Link className="text-link" href="/search">전체 검색<ArrowUpRight size={16} aria-hidden="true" /></Link></p>}{section.bullets && <ul>{section.bullets.map((bullet, i) => <li key={i}>{bullet}</li>)}</ul>}{section.table && <GuideTable compact={hasCompactTables && section.table.headers.length === 2} label={section.table.caption || `${section.title} 표`}><table><caption>{section.table.caption || section.title}</caption><thead><tr>{section.table.headers.map((header, i) => <th scope="col" key={i}>{header}</th>)}</tr></thead><tbody>{section.table.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => j === 0 ? <th scope="row" key={j}>{cell}</th> : <td key={j}>{cell}</td>)}</tr>)}</tbody></table></GuideTable>}{guide.id === 'node-basics' && section.table && <Link className="text-link" href="/nodes#node-comparison-title">노드 유형 비교하기<ArrowUpRight size={16} aria-hidden="true" /></Link>}</section>)}</div>
      {id === 'update-check' && <NodePolicyComparison locale="ko" id="guide-policy-comparison" compact />}
      <aside className="source-note guide-source" id="guide-source" tabIndex={-1} aria-labelledby="guide-source-title"><Info size={20} aria-hidden="true" /><div><h2 id="guide-source-title">출처와 확인 상태</h2><p>{guide.source}</p>{guide.sourceType !== 'external' && <PrivatePdfNote locale="ko" />}{nodePolicyGuideIds.includes(guide.id) && <div className="guide-source-links"><a href={nodeBenefitPolicy.sourceHref} target="_blank" rel="noopener noreferrer">노드 혜택 조정 시행 연기 공지 원문 <ArrowUpRight size={15} aria-hidden="true" /><span className="sr-only">한국어 JPEG 이미지 · 새 탭에서 열림</span></a><br /><a href={nodeBenefitPolicy.originalNotice.sourceHref} target="_blank" rel="noopener noreferrer">2026.10.16 노드 혜택 조정 공고 원문 <ArrowUpRight size={15} aria-hidden="true" /><span className="sr-only">새 탭에서 열림</span></a></div>}
        {id === 'reading-sources' && <BotComputingScheduleSource locale="ko" id="guide-bot-computing-schedule" />}
        {guide.links && <div className="guide-source-links">{guide.links.map(link => <ExternalResource key={link.url} href={link.url}>{link.label}</ExternalResource>)}</div>}</div></aside>
      <RelatedFaqs guideId={id} />
      {guide.related && <section className="guide-related" id="guide-related" tabIndex={-1} aria-labelledby="guide-related-title"><p className="eyebrow">RELATED GUIDES</p><h2 id="guide-related-title">관련 가이드</h2><RelatedGuideLink id={guide.related} currentId={guide.id} /></section>}
      <p className="guide-inquiry"><InquiryContextLink className="text-link" id={`guide-${guide.id}`}>이 안내에 관해 문의하기<ArrowUpRight size={16} aria-hidden="true" /></InquiryContextLink></p>
      <LearningPathNavigation kind="guide" id={id} locale="ko" lessons={lessonTitles} guides={guideTitles} /><div className="guide-bottom"><LearningPathReturn kind="guide" id={id} locale="ko" fallback={<GuideReturnLink guideId={id} className="resource-link"><ArrowLeft size={18} aria-hidden="true" />자료실로 돌아가기</GuideReturnLink>} /><ShareButton /></div>
    </article>
  </div>;
}
