import { ArrowRight } from 'lucide-react';
import Image from 'next/image';
import type { SiteLocale } from './locales';
import { moonlightHomeCopy, moonlightHref } from './moonlight-search';
import styles from './moonlight-home-entry.module.css';

export function MoonlightHomeEntry({ locale }: { locale: SiteLocale }) {
  const { title, description, action } = moonlightHomeCopy(locale);

  return (
    <a className={styles.card} href={moonlightHref} data-moonlight-entry="home">
      <Image
        className={styles.art}
        src="/sea/assets/brand/moonlight-shore.svg"
        alt=""
        width={640}
        height={560}
        unoptimized
      />
      <div className={styles.copy}>
        <strong>{title}</strong>
        <span className={styles.description}>{description}</span>
        <span className={styles.action}>{action}<ArrowRight size={16} aria-hidden="true" /></span>
      </div>
    </a>
  );
}
