'use client';

import Link from '@/i18n/document-link';
import { useState, type ComponentProps } from 'react';
import { allowsIntentPrefetch } from '@/lib/intent-prefetch';

type Props = Omit<ComponentProps<typeof Link>, 'prefetch'>;

/** Secondary navigation stays cold until pointer hover or keyboard focus. */
export function IntentLink({ href, onMouseEnter, onFocus, ...props }: Props) {
  const identity = typeof href === 'string' ? href : JSON.stringify(href);
  const [intendedHref, setIntendedHref] = useState<string | null>(null);
  const warm = (anchor: HTMLAnchorElement, prevented: boolean) => {
    if (allowsIntentPrefetch(anchor.href, window.location.href, prevented)) setIntendedHref(identity);
  };
  return <Link {...props} href={href} prefetch={intendedHref === identity ? null : false}
    onMouseEnter={event => { onMouseEnter?.(event); warm(event.currentTarget, event.defaultPrevented); }}
    onFocus={event => { onFocus?.(event); warm(event.currentTarget, event.defaultPrevented); }} />;
}
