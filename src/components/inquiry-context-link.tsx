'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { inquiryContextHref } from '@/lib/inquiry-context';
import { activateInquiryReference } from '@/i18n/inquiry-draft-memory';

/** The static fallback is canonical; an accepted click reads this content's current state. */
export function InquiryContextLink({ id, className, children }: { id: string; className?: string; children: ReactNode }) {
  const router = useRouter();
  const [href, setHref] = useState(() => inquiryContextHref(id));
  const currentHref = () => inquiryContextHref(id, `${window.location.pathname}${window.location.search}${window.location.hash}`);
  const refresh = () => setHref(currentHref());
  useEffect(() => {
    const update = () => setHref(inquiryContextHref(id, `${window.location.pathname}${window.location.search}${window.location.hash}`));
    update();
    window.addEventListener('popstate', update);
    window.addEventListener('hashchange', update);
    window.addEventListener('pageshow', update);
    return () => {
      window.removeEventListener('popstate', update);
      window.removeEventListener('hashchange', update);
      window.removeEventListener('pageshow', update);
    };
  }, [id]);
  return <Link prefetch={false} href={href} className={className} data-inquiry-entry onMouseEnter={refresh} onFocus={refresh} onPointerDown={refresh} onNavigate={event => {
    const next = currentHref();
    activateInquiryReference(document.documentElement.lang, new URL(next, window.location.href).search);
    if (next !== href) {
      event.preventDefault();
      router.push(next);
    }
  }}>{children}</Link>;
}
