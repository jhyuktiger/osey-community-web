import { siteHelpVideoSeries } from '@/data/site-help-videos';
import type { SiteLocale } from '@/i18n/locales';
import { siteHelpCurrentGuideLabels } from '@/i18n/site-help-current-guide';
import { ContentDisclosure } from './content-disclosure';
import { SiteHelpVideo } from './site-help-video';
import styles from './site-help-video-library.module.css';

export function SiteHelpVideoLibrary({ locale = 'ko' }: { locale?: SiteLocale }) {
  return <section className={`section ${styles.section}`} aria-labelledby="site-help-videos" data-site-help-video-library>
    <ContentDisclosure title="사이트 이용 영상" headingId="site-help-videos" count={siteHelpVideoSeries.length}>
    <header className={styles.heading}><p>{siteHelpCurrentGuideLabels[locale].libraryDescription}</p></header>
    <ul className={styles.list}>
      {siteHelpVideoSeries.map(kind => <li key={kind}><SiteHelpVideo kind={kind} locale={locale} /></li>)}
    </ul>
    </ContentDisclosure>
  </section>;
}
