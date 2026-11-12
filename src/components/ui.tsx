import Link from '@/i18n/document-link';
import { ArrowUpRight, ArrowRight, BookOpen, Info } from 'lucide-react';
import type { ReactNode } from 'react';
import { guides } from '@/data/content';
import { HeadquartersPdfCitation, PrivatePdfNote } from './private-pdf-note';
import { safeExternalUrl } from '@/lib/safety';

export function ButtonLink({ href, children, secondary = false }: { href: string; children: ReactNode; secondary?: boolean }) {
  return <Link className={`button${secondary ? ' secondary' : ''}`} href={href}>{children}<ArrowRight size={18} aria-hidden="true" /></Link>;
}
export function PageIntro({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <div className="page-intro"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="lead">{description}</p></div>;
}
export function SourceNote({ pages, headquartersPage, children, showQualification = true }: { pages: string; headquartersPage?: number; children?: ReactNode; showQualification?: boolean }) {
  return <aside className="source-note"><Info size={18} aria-hidden="true" /><div>
    <strong>V5 발표자료 {pages}쪽 기준</strong>
    {headquartersPage !== undefined && <HeadquartersPdfCitation locale="ko" pages={String(headquartersPage)} />}
    {showQualification && <p>{children || '자료에 제시된 조건이며 현재 운영·적용 여부는 별도 확인이 필요합니다.'}</p>}
    <PrivatePdfNote locale="ko" />
  </div></aside>;
}
export function GuideLink({ id, label }: { id: string; label?: string }) {
  const guide = guides.find(item => item.id === id);
  return guide ? <Link href={`/guides/${id}`} className="resource-link"><BookOpen size={18} aria-hidden="true" /><span>{label || guide.title}</span><ArrowUpRight size={18} aria-hidden="true" /></Link> : null;
}
export function ExternalResource({ href, children, className = 'resource-link' }: { href: string; children: ReactNode; className?: string }) {
  const safe = safeExternalUrl(href);
  return safe ? <a className={className} href={safe} target="_blank" rel="noopener noreferrer"><span>{children}</span><ArrowUpRight size={18} aria-hidden="true" /><span className="sr-only">새 탭에서 열림</span></a> : <span className="unavailable-link">{children} · 주소 확인 중</span>;
}
export function PendingAction({ label, description }: { label: string; description: string }) {
  return <div className="pending-action"><button type="button" className="button secondary" disabled>{label}</button><p>{description}</p></div>;
}
