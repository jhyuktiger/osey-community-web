import { siteHelpVideoSeries } from '@/data/site-help-videos';
import type { SiteLocale } from '@/i18n/locales';
import { SiteHelpVideo } from './site-help-video';
import styles from './site-help-video-library.module.css';

export function SiteHelpVideoLibrary({ locale = 'ko' }: { locale?: SiteLocale }) {
  return <section className={`section ${styles.section}`} aria-labelledby="site-help-videos" data-site-help-video-library>
    <header className={styles.heading}>
      <h2 id="site-help-videos" tabIndex={-1}>사이트 이용 영상</h2>
      <p>필요한 기능을 짧은 영상으로 확인하세요.</p>
    </header>
    <ul className={styles.list}>
      {siteHelpVideoSeries.map(kind => <li key={kind}><SiteHelpVideo kind={kind} locale={locale} /></li>)}
    </ul>
  </section>;
}
