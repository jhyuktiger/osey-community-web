import { siteHelpVideoSeries } from '@/data/site-help-videos';
import type { SiteLocale } from '@/i18n/locales';
import { SiteHelpVideo } from './site-help-video';
import styles from './site-help-video-library.module.css';

export function SiteHelpVideoLibrary({ locale = 'ko' }: { locale?: SiteLocale }) {
  return <section className={`section ${styles.section}`} aria-labelledby="site-help-videos" data-site-help-video-library>
    <header className={styles.heading}>
      <h2 id="site-help-videos" tabIndex={-1}>사이트 이용 영상</h2>
      <p>사용법 7편을 선택한 언어의 영상으로 볼 수 있어요.</p>
    </header>
    <ul className={styles.list}>
      {siteHelpVideoSeries.map(kind => <li key={kind}><SiteHelpVideo kind={kind} locale={locale} /></li>)}
    </ul>
  </section>;
}
