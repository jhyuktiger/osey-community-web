import { ArrowUpRight, Gamepad2 } from 'lucide-react';
import type { SiteLocale } from './locales';
import { oseyGameCopy } from './osey-game';
import { OseyGameLink } from './osey-game-link';
import styles from './osey-game-entry.module.css';

export function OseyGameEntry({ locale, compact = false }: { locale: SiteLocale; compact?: boolean }) {
  const text = oseyGameCopy(locale);
  if (compact) return <div className={styles.compact} data-osey-game-entry="compact">
    <OseyGameLink locale={locale} className={styles.compactLink}>
      <Gamepad2 size={17} aria-hidden="true" /><span><strong>{text.title}</strong><span>{text.category}</span></span><ArrowUpRight size={16} aria-hidden="true" />
    </OseyGameLink>
  </div>;
  return <section className={styles.card} data-osey-game-entry="card" aria-labelledby="osey-game-title">
    <Gamepad2 size={24} aria-hidden="true" />
    <div className={styles.copy}><p>{text.category}</p><h2 id="osey-game-title">{text.title}</h2><p>{text.description}</p></div>
    <OseyGameLink locale={locale} className="button secondary small">{text.play}<ArrowUpRight size={17} aria-hidden="true" /></OseyGameLink>
  </section>;
}
