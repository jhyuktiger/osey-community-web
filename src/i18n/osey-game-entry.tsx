import { ArrowUpRight, Gamepad2 } from 'lucide-react';
import type { SiteLocale } from './locales';
import { oseyGameCopy } from './osey-game';
import { OseyGameLink } from './osey-game-link';
import styles from './osey-game-entry.module.css';

export function OseyGameHeroLink({ locale }: { locale: SiteLocale }) {
  const text = oseyGameCopy(locale);
  return <OseyGameLink locale={locale} className={styles.heroLink} data-osey-game-entry="hero" aria-label={`${text.navigation} · ${text.title}`} title={text.title}>
    <span className={styles.heroCircle} aria-hidden="true"><Gamepad2 size={25} /></span>
    <span className={styles.heroLabel}>{text.navigation}</span>
  </OseyGameLink>;
}

export function OseyGameEntry({ locale }: { locale: SiteLocale }) {
  const text = oseyGameCopy(locale);
  return <section className={styles.card} data-osey-game-entry="card" aria-labelledby="osey-game-title">
    <Gamepad2 size={24} aria-hidden="true" />
    <div className={styles.copy}><p>{text.category}</p><h2 id="osey-game-title">{text.title}</h2><p>{text.description}</p></div>
    <OseyGameLink locale={locale} className="button secondary small">{text.play}<ArrowUpRight size={17} aria-hidden="true" /></OseyGameLink>
  </section>;
}
