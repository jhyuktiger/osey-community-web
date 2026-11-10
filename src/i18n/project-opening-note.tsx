import { projectOpeningMessage } from './project-opening-labels';
import type { SiteLocale } from './locales';
import styles from './project-opening-note.module.css';

export function ProjectOpeningNote({ locale }: { locale: SiteLocale }) {
  const text = projectOpeningMessage(locale);
  return <p className={styles.note} data-project-opening data-opening-status={text.status}>
    <span className={styles.title}>{text.title}</span>{' · '}<time dateTime={text.dateTime}>{text.date}</time>
    <small>{text.note}</small>
  </p>;
}
