'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { getChecklistReturnTarget } from '@/lib/participation-checklist';
import { getGuideReturnTarget, requestGuideListRestore } from '@/lib/guide-return';

export function GuideReturnLink({ children, className, guideId }: { children: ReactNode; className?: string; guideId?: string }) {
  return <Suspense fallback={<Link href="/guides" className={className}>{children}</Link>}>
    <GuideReturnTarget className={className} guideId={guideId}>{children}</GuideReturnTarget>
  </Suspense>;
}

function GuideReturnTarget({ children, className, guideId }: { children: ReactNode; className?: string; guideId?: string }) {
  const search = useSearchParams();
  const checklist = guideId ? getChecklistReturnTarget(guideId, search.toString()) : null;
  if (checklist) return <Link href={checklist.href} className={className} data-checklist-return={checklist.id}><ArrowLeft size={17} aria-hidden="true" />확인 목록으로 돌아가기</Link>;
  const from = search.get('from');
  const target = getGuideReturnTarget(from);
  return <Link href={target} className={className} onNavigate={() => {
    requestGuideListRestore(from);
  }}>{children}</Link>;
}
