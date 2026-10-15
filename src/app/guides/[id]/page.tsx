import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowDownRight, ArrowLeft, ArrowUpRight, Info } from 'lucide-react';
import { guides, stages, topics } from '@/data/content';
import { ExternalResource, GuideLink } from '@/components/ui';
import { ShareButton } from '@/components/share-button';
import { GuideBookmark } from '@/components/guide-bookmark';
import { GuideReturnLink } from '@/components/guide-return-link';
import { sharedOpenGraph } from '@/lib/site-metadata';
import '@/components/library.css';
import '@/components/guide-reading.css';

type Props = { params: Promise<{ id: string }> };
export function generateStaticParams() { return guides.map(guide => ({ id: guide.id })); }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const guide = guides.find(item => item.id === id);
  return guide ? { title: guide.title, description: guide.desc, openGraph: { ...sharedOpenGraph, title: guide.title, description: guide.desc, type: 'article' } } : { title: '가이드를 찾을 수 없어요' };
}

export default async function GuidePage({ params }: Props) {
  const { id } = await params;
  const guide = guides.find(item => item.id === id);
  if (!guide) notFound();
  const lead = guide.id === 'wallet-check' ? '가입을 시작하기 전에 접속 주소와 사용할 지갑을 확인하세요. 제공된 계정 등록·활성화 가이드와 함께 먼저 준비할 항목을 살펴봅니다.' : guide.lead;
  const hasAccountGuide = ['wallet-check', 'signup-guide', 'node-purchase'].includes(guide.id);

  return <div className="container guide-detail guide-reading-detail">
    <nav className="guide-breadcrumb" aria-label="현재 위치"><GuideReturnLink><ArrowLeft size={17} aria-hidden="true" />자료실</GuideReturnLink><span aria-hidden="true">/</span><span>{topics[guide.topic]}</span></nav>
    <article className="guide-article"><header className="guide-heading"><p className="eyebrow">{guide.kind} · {stages[guide.stage]}</p><h1>{guide.title}</h1><p className="lead">{lead}</p><div className="guide-meta"><span>약 {guide.minutes}분</span><time dateTime={guide.updatedAt}>{guide.updatedAt.replaceAll('-', '.')} 개정</time><GuideBookmark id={guide.id} /><ShareButton /></div></header>
      {hasAccountGuide && <aside className="guide-account-note"><Info size={20} aria-hidden="true" /><div><strong>계정 등록·활성화 가이드가 준비되어 있어요.</strong><p>제공된 가이드의 화면과 현재 서비스 화면을 함께 대조하세요.</p><a href="/sources/account-guide.pdf" target="_blank" rel="noopener noreferrer">제공된 계정 가이드 PDF <ArrowUpRight size={16} aria-hidden="true" /><span className="sr-only">새 탭에서 열림</span></a></div></aside>}
      <nav className="guide-contents" aria-labelledby="guide-contents-title">
        <h2 id="guide-contents-title">이 가이드에서 확인할 내용</h2>
        <ol>{guide.sections.map((section, index) => <li key={`contents-${index}`}><a href={`#section-${index + 1}`}><span className="guide-contents-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span><span>{section.title}</span><ArrowDownRight size={15} aria-hidden="true" /></a></li>)}</ol>
        <div className="guide-contents-resources"><a href="#guide-source">출처와 확인 상태 <ArrowDownRight size={14} aria-hidden="true" /></a>{guide.related && <a href="#guide-related">이어서 읽기 <ArrowDownRight size={14} aria-hidden="true" /></a>}</div>
      </nav>
      <div className="guide-body reading">{guide.sections.map((section, index) => <section className="guide-section" key={`${guide.id}-${index}`} id={`section-${index + 1}`} tabIndex={-1} aria-labelledby={`section-${index + 1}-title`}><h2 id={`section-${index + 1}-title`}>{section.title}</h2>{section.text && <p>{section.text}</p>}{section.bullets && <ul>{section.bullets.map((bullet, i) => <li key={i}>{bullet}</li>)}</ul>}{section.table && <div className="guide-table-scroll" role="region" tabIndex={0} aria-label={section.table.caption || `${section.title} 표`}><table><caption>{section.table.caption || section.title}</caption><thead><tr>{section.table.headers.map((header, i) => <th scope="col" key={i}>{header}</th>)}</tr></thead><tbody>{section.table.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => j === 0 ? <th scope="row" key={j}>{cell}</th> : <td key={j}>{cell}</td>)}</tr>)}</tbody></table></div>}</section>)}</div>
      <aside className="source-note guide-source" id="guide-source" tabIndex={-1} aria-labelledby="guide-source-title"><Info size={20} aria-hidden="true" /><div><h2 id="guide-source-title">출처와 확인 상태</h2><p>{guide.source}</p><a href="/sources/odyssey-v5.pdf" target="_blank" rel="noopener noreferrer">V5 발표자료 원문 <ArrowUpRight size={15} aria-hidden="true" /><span className="sr-only">새 탭에서 열림</span></a>{guide.links && <div className="guide-source-links">{guide.links.map(link => <ExternalResource key={link.url} href={link.url}>{link.label}</ExternalResource>)}</div>}</div></aside>
      {guide.related && <section className="guide-related" id="guide-related" tabIndex={-1} aria-labelledby="guide-related-title"><p className="eyebrow">NEXT READING</p><h2 id="guide-related-title">이어서 읽기</h2><GuideLink id={guide.related} /></section>}
      <div className="guide-bottom"><GuideReturnLink className="resource-link"><ArrowLeft size={18} aria-hidden="true" />자료실로 돌아가기</GuideReturnLink><ShareButton /></div>
    </article>
  </div>;
}
