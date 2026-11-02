'use client';

import type { ComponentProps } from 'react';
import { usePathname } from 'next/navigation';
import { siteHelpDestinationHref } from '@/lib/site-help-video-navigation';
import { IntentLink } from './intent-link';

/** A section shortcut keeps an existing FAQ search when already on Support. */
export function SiteHelpLibraryLink(props: Omit<ComponentProps<typeof IntentLink>, 'href'>) {
  const pathname = usePathname();
  return <IntentLink {...props} href={siteHelpDestinationHref(pathname, '/support#site-help-videos')} />;
}
