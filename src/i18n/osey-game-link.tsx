'use client';

import type { AnchorHTMLAttributes } from 'react';
import type { SiteLocale } from './locales';
import { oseyGameCopy, oseyGameHref } from './osey-game';

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & { locale: SiteLocale; onNavigate?: () => void };

export function OseyGameLabel({ locale }: { locale: SiteLocale }) { return oseyGameCopy(locale).navigation; }

/** A public HTML game needs a document navigation, without route prefetch. */
export function OseyGameLink({ locale, children, onNavigate, onClick, ...props }: Props) {
  return <a {...props} href={oseyGameHref(locale)} onClick={event => {
    onClick?.(event);
    if (!event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey && (!props.target || props.target === '_self') && !props.download) onNavigate?.();
  }}>{children ?? oseyGameCopy(locale).navigation}</a>;
}
