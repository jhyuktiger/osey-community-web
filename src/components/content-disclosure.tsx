import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import styles from './content-disclosure.module.css';

/** Keep secondary content in the document, available with native keyboard controls. */
export function ContentDisclosure({ title, children, headingId, headingLevel = 2, id, count, className = '' }: {
  title: ReactNode; children: ReactNode; headingId?: string; headingLevel?: 2 | 3;
  id?: string; count?: number; className?: string;
}) {
  const Heading = headingLevel === 3 ? 'h3' : 'h2';
  return <details id={id} className={`${styles.disclosure} ${className}`} data-content-disclosure tabIndex={id ? -1 : undefined}>
    <summary className={styles.summary}>
      {headingId ? <Heading id={headingId} tabIndex={-1}>{title}</Heading> : <span className={styles.title}>{title}</span>}
      {count !== undefined && <span className={styles.count}>{count}</span>}
      <ChevronDown size={18} aria-hidden="true" />
    </summary>
    <div className={styles.body}>{children}</div>
  </details>;
}
