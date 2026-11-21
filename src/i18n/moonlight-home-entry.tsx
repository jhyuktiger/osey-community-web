import { ArrowRight } from 'lucide-react';
import { MoonlightCardArt } from '@/components/moonlight-card-art';
import { MoonlightMotionLink } from '@/components/moonlight-motion-link';
import type { SiteLocale } from './locales';
import { moonlightHomeCopy, moonlightHref } from './moonlight-search';
import styles from './moonlight-home-entry.module.css';

export function MoonlightHomeEntry({ locale }: { locale: SiteLocale }) {
  const { title, description, action } = moonlightHomeCopy(locale);

  return (
    <MoonlightMotionLink className={styles.card} href={moonlightHref}>
      <MoonlightCardArt className={styles.art} />
      <div className={styles.copy}>
        <strong>{title}</strong>
        <span className={styles.description}>{description}</span>
        <span className={styles.action}>{action}<ArrowRight size={16} aria-hidden="true" data-moonlight-motion-part="arrow" /></span>
      </div>
    </MoonlightMotionLink>
  );
}
