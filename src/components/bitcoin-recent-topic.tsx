'use client';

import { Suspense, useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import Link from '@/i18n/document-link';
import { languageHref, type SiteLocale } from '@/i18n/locales';
import { bitcoinRecentTopic } from '@/i18n/bitcoin-recent-topic';
import { bitcoinRecentTopicLabels } from '@/i18n/bitcoin-recent-topic-labels';
import { useBitcoinProgress } from './bitcoin-use-progress';
import styles from './bitcoin-progress.module.css';

/** Advanced reading is separate from the eight explicit basic read marks. */
export function BitcoinRecentTopic({ locale, titles }: { locale: SiteLocale; titles: Readonly<Record<string, string>> }) {
  const { recentTopic, storageAvailable } = useBitcoinProgress();
  const title = recentTopic && titles[recentTopic.slug];
  const destination = recentTopic && bitcoinRecentTopic(languageHref(recentTopic.href, locale));
  if (!title || !destination) return null;
  const labels = bitcoinRecentTopicLabels[locale];
  return <div className={styles.recentTopic} data-bitcoin-recent-topic>
    <Link href={destination.href} className="text-link">
      <span><span className={styles.recentLabel}>{labels.recent}</span><span className={styles.recentTitle}>{title}</span></span>
      <ArrowRight size={17} aria-hidden="true" />
    </Link>
    {!storageAvailable && <p className={styles.note} role="status">{labels.temporary}</p>}
  </div>;
}

export function BitcoinTopicVisit({ slug }: { slug: string }) {
  return <Suspense fallback={null}><BitcoinTopicVisitTarget slug={slug} /></Suspense>;
}

function BitcoinTopicVisitTarget({ slug }: { slug: string }) {
  const pathname = usePathname();
  const search = useSearchParams();
  const { visitTopic } = useBitcoinProgress();
  useEffect(() => {
    const record = () => {
      const current = window.location;
      // An old component can remain mounted while the next route is committing.
      if (pathname !== current.pathname || search.toString() !== new URLSearchParams(current.search).toString()) return;
      const topic = bitcoinRecentTopic(current.pathname + current.search + current.hash);
      if (topic?.slug === slug) visitTopic(topic.href);
    };
    record();
    window.addEventListener('hashchange', record);
    window.addEventListener('popstate', record);
    window.addEventListener('pageshow', record);
    return () => {
      window.removeEventListener('hashchange', record);
      window.removeEventListener('popstate', record);
      window.removeEventListener('pageshow', record);
    };
  }, [pathname, search, slug, visitTopic]);
  return null;
}
