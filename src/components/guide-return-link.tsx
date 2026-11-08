'use client';

import { IntentLink as Link } from './intent-link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useSyncExternalStore, type ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { getChecklistReturnTarget } from '@/lib/participation-checklist';
import { getGuideReturnTarget, requestGuideListRestore } from '@/lib/guide-return';
import { getSearchGuideReturn, requestSearchRestore } from '@/lib/search-return';
import { SearchReturnLabel } from '@/i18n/search-return-label';
import { getProjectGuideReturn } from '@/lib/project-guide-return';

export function GuideReturnLink({ children, className, guideId }: { children: ReactNode; className?: string; guideId?: string }) {
  return <Suspense fallback={<Link href="/guides" className={className}>{children}</Link>}>
    <GuideReturnTarget className={className} guideId={guideId}>{children}</GuideReturnTarget>
  </Suspense>;
}

const rawSearchSnapshot = () => window.location.search;
const serverSearchSnapshot = () => null;
function subscribeToSearchChange(notify: () => void) {
  window.addEventListener('popstate', notify);
  window.addEventListener('hashchange', notify);
  return () => { window.removeEventListener('popstate', notify); window.removeEventListener('hashchange', notify); };
}

function GuideReturnTarget({ children, className, guideId }: { children: ReactNode; className?: string; guideId?: string }) {
  const search = useSearchParams();
  // Parsed router params normalize encoded aliases. The new handoff validates
  // the actual URL spelling after hydration; SSR keeps its canonical fallback.
  const rawSearch = useSyncExternalStore(subscribeToSearchChange, rawSearchSnapshot, serverSearchSnapshot);
  const checklist = guideId ? getChecklistReturnTarget(guideId, search.toString()) : null;
  if (checklist) return <Link href={checklist.href} className={className} data-checklist-return={checklist.id}><ArrowLeft size={17} aria-hidden="true" />확인 목록으로 돌아가기</Link>;
  const project = rawSearch === null ? null : getProjectGuideReturn(guideId, rawSearch);
  if (project) {
    const label = project.kind === 'home' ? '홈으로 돌아가기' : project.kind === 'about' ? '프로젝트 소개로 돌아가기' : project.kind === 'academy' ? 'Academy로 돌아가기' : '읽던 StockFi 안내로 돌아가기';
    // The validated reading URL already names its destination and fragment.
    // Let the browser restore it without a cached Flight response or SPA scroll.
    return <a href={project.href} className={className} data-project-guide-return={project.kind}><ArrowLeft size={17} aria-hidden="true" />{label}</a>;
  }
  const searchTarget = rawSearch === null ? null : getSearchGuideReturn(guideId, rawSearch);
  if (searchTarget) return <Link href={searchTarget} className={className} data-search-return="" onNavigate={() => requestSearchRestore(guideId, window.location.search)}><ArrowLeft size={17} aria-hidden="true" /><SearchReturnLabel locale="ko" /></Link>;
  const from = search.get('from');
  const target = getGuideReturnTarget(from);
  return <Link href={target} className={className} onNavigate={() => {
    requestGuideListRestore(from);
  }}>{children}</Link>;
}
