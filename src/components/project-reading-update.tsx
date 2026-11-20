import { ProjectGuideLink } from './project-guide-link';
import { ArrowUpRight } from 'lucide-react';
import type { LessonReadingUpdate } from '@/data/academy';
import { ContentDisclosure } from './content-disclosure';
import styles from './project-reading-update.module.css';

export function ProjectReadingUpdate({ update, separateFromVideo = false, compact = false }: { update: LessonReadingUpdate; separateFromVideo?: boolean; compact?: boolean }) {
  return <section id={update.id} className={`${styles.update}${compact ? ` ${styles.compact}` : ''}`} tabIndex={-1} aria-labelledby={`${update.id}-title`} data-project-reading-update>
    <p className={styles.meta}>추가 공개자료 · <time dateTime={update.publishedAt}>{update.publishedAt.replaceAll('-', '.')}</time></p>
    <h2 id={`${update.id}-title`}>{update.title}</h2>
    {compact ? <ContentDisclosure title="자료의 상세 설명"><p>{update.text}</p></ContentDisclosure> : <p>{update.text}</p>}
    {separateFromVideo && <p className={styles.note}>기존 EP.08 영상과 별도로 추가한 읽을거리입니다.</p>}
    <ProjectGuideLink className="text-link" guideId={update.guideId}>StockFi 구조와 공개 일정 읽기<ArrowUpRight size={17} aria-hidden="true" /></ProjectGuideLink>
  </section>;
}
