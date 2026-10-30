import type { ReactNode } from 'react';
import styles from './layout.module.css';

export default function BitcoinLayout({ children }: { children: ReactNode }) {
  return <div className={styles.brand} data-bitcoin-brand>{children}</div>;
}
