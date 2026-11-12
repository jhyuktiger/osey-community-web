'use client';

import type { AnchorHTMLAttributes } from 'react';
import type { SiteLocale } from './locales';
import { oseyGameCopy, oseyGameHref } from './osey-game';

type StandaloneProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; onNavigate?: () => void };
type Props = Omit<StandaloneProps, 'href'> & { locale: SiteLocale };

export function OseyGameLabel({ locale }: { locale: SiteLocale }) { return oseyGameCopy(locale).navigation; }

/** A public HTML game needs a document navigation, without route prefetch. */
export function StandaloneGameLink({ children, onNavigate, onClick, ...props }: StandaloneProps) {
  return <a {...props} onClick={event => {
    onClick?.(event);
    if (!event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey && (!props.target || props.target === '_self') && !props.download) onNavigate?.();
  }}>{children}</a>;
}

export function OseyGameLink({ locale, children, ...props }: Props) {
  return <StandaloneGameLink {...props} href={oseyGameHref(locale)}>{children ?? oseyGameCopy(locale).navigation}</StandaloneGameLink>;
}
