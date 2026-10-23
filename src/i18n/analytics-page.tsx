import { analyticsCopy } from './analytics-copy';
import { AnalyticsPreferenceControls } from './analytics-preference-controls';
import type { SiteLocale } from './locales';
import styles from './analytics-settings.module.css';

export function AnalyticsPage({ locale }: { locale: SiteLocale }) {
  const copy = analyticsCopy[locale];
  return <article className={`container ${styles.page}`} lang={locale}>
    <header className="page-intro"><p className="eyebrow">OSEY / ANALYTICS</p><h1>{copy.title}</h1><p className="lead">{copy.intro}</p></header>
    <AnalyticsPreferenceControls locale={locale} />
    <section className={styles.explanation} aria-labelledby="analytics-measurement-heading"><h2 id="analytics-measurement-heading">{copy.measurementTitle}</h2><p>{copy.measurement}</p><p>{copy.google}</p><p>{copy.completion}</p><a className="text-link" href="https://policies.google.com/privacy" target="_blank" rel="noreferrer noopener">{copy.privacyLink}</a></section>
    <section className={styles.explanation} aria-labelledby="analytics-exclusions-heading"><h2 id="analytics-exclusions-heading">{copy.exclusionsTitle}</h2><p>{copy.exclusions}</p></section>
    <section className={styles.explanation} aria-labelledby="analytics-anonymous-heading"><h2 id="analytics-anonymous-heading">{copy.anonymousTitle}</h2><p>{copy.anonymous}</p></section>
  </article>;
}
