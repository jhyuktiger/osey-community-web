'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { ArrowUpRight, BookOpen } from 'lucide-react';
import { guides } from '@/data/content';
import { continueGuideListRestore, guideRelatedHref } from '@/lib/guide-return';
import { checklistRelatedHref } from '@/lib/participation-checklist';

export function RelatedGuideLink({ id, currentId }: { id: string; currentId: string }) {
  const guide = guides.find(item => item.id === id);
  if (!guide) return null;
  const children = <><BookOpen size={18} aria-hidden="true" /><span>{guide.title}</span><ArrowUpRight size={18} aria-hidden="true" /></>;
  return <Suspense fallback={<Link prefetch={false} href={`/guides/${id}`} className="resource-link">{children}</Link>}>
    <RelatedGuideTarget id={id} currentId={currentId}>{children}</RelatedGuideTarget>
  </Suspense>;
}

function RelatedGuideTarget({ id, currentId, children }: { id: string; currentId: string; children: ReactNode }) {
  const search = useSearchParams();
  const checklist = checklistRelatedHref(id, currentId, search.toString());
  if (checklist) return <Link prefetch={false} href={checklist} className="resource-link">{children}</Link>;
  const from = search.get('from');
  return <Link prefetch={false} href={guideRelatedHref(id, currentId, from)} className="resource-link" onNavigate={() => {
    continueGuideListRestore(id, currentId, from);
  }}>{children}</Link>;
}
