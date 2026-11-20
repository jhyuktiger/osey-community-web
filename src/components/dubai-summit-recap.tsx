import { Globe2 } from 'lucide-react';
import type { SiteLocale } from '@/i18n/locales';
import { dubaiSummitCopy, getDubaiSummit } from '@/i18n/dubai-summit';
import { MediaLanguageLabel } from '@/i18n/media-language';
import { ExternalResource } from './ui';
import styles from './dubai-summit-recap.module.css';

export function DubaiSummitTopicLabel({ locale }: { locale: SiteLocale }) {
  return <>{dubaiSummitCopy(locale).navigationLabel}</>;
}

export function DubaiSummitHomeLink({ locale }: { locale: SiteLocale }) {
  const recap = getDubaiSummit(locale);
  return <div className={styles.homeRow} data-dubai-summit-home>
    <ExternalResource href={recap.href} className={styles.homeLink}>
      <Globe2 size={15} aria-hidden="true" />
      <span className={styles.homeText}>
        <strong>{recap.homeLabel}</strong>
        <MediaLanguageLabel locale={locale} sourceLanguage={recap.sourceLanguage} />
      </span>
    </ExternalResource>
  </div>;
}

export function DubaiSummitRecap({ locale }: { locale: SiteLocale }) {
  const recap = getDubaiSummit(locale);
  return <section id="dubai-summit" className={styles.recap} tabIndex={-1} aria-labelledby="dubai-summit-title" data-dubai-summit-recap>
    <h2 id="dubai-summit-title">{recap.title}</h2>
    <p>{recap.description}</p>
    <ExternalResource href={recap.href} className={styles.recapLink}>{recap.linkLabel}</ExternalResource>
    <p className={styles.source}>
      <MediaLanguageLabel locale={locale} sourceLanguage={recap.sourceLanguage} />
      <span aria-hidden="true"> · </span>
      <span>{recap.newTabLabel}</span>
    </p>
  </section>;
}
