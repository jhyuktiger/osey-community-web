import { ArrowUpRight, BookOpen } from 'lucide-react';
import { ProjectGuideLink } from './project-guide-link';
import styles from './home-stockfi-shortcut.module.css';

export function HomeStockFiShortcut({ home = false }: { home?: boolean }) {
  return <div id="home-stockfi" className={styles.shortcut} tabIndex={-1} data-home-stockfi-shortcut>
    <ProjectGuideLink guideId="stockfi-overview" className={`${styles.link}${home ? ` ${styles.home}` : ''}`}>
      <BookOpen size={15} aria-hidden="true" />
      <strong>{home ? 'StockFi 소개' : '새 읽을거리 · StockFi'}</strong>
      <ArrowUpRight size={16} aria-hidden="true" />
    </ProjectGuideLink>
  </div>;
}
