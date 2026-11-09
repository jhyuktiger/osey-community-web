import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { localePath, type SiteLocale } from '@/i18n/locales';
import { siteHelpEntryLabels } from '@/i18n/site-help-entry';
import { siteHelpDestinationHref } from '@/lib/site-help-video-navigation';
import styles from './site-help-video.module.css';

export function SiteHelpEntryGuide({ locale, pathname, onNavigate }: {
  locale: SiteLocale;
  pathname: string;
  onNavigate?: () => void;
}) {
  return <ol className={styles.entrySteps}>
    {siteHelpEntryLabels[locale].steps.map((step, index) => {
      const href = siteHelpDestinationHref(pathname, localePath(step.href, locale));
      // Same-page steps need the native hash event used by destination focus.
      const Destination = href.startsWith('#') ? 'a' : Link;
      return <li key={step.href}>
      <Destination href={href} className={styles.entryStep} data-help-entry-step={index + 1} onClick={onNavigate}>
        <span className={styles.entryNumber} aria-hidden="true">{index + 1}</span>
        <span className={styles.entryStepCopy}><strong>{step.title}</strong><span>{step.description}</span></span>
        <ArrowRight size={17} aria-hidden="true" />
      </Destination>
    </li>;
    })}
  </ol>;
}
