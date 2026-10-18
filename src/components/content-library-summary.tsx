import Link from 'next/link';
import { lessons } from '@/data/academy';
import { guides } from '@/data/content';
import { sourceResources } from '@/data/resources';
import { ResourcePreviewImage } from './resource-preview-image';
import styles from './content-library-summary.module.css';

export function ContentLibrarySummary() {
  return <div className={styles.summary} role="group" aria-label="학습 자료 둘러보기">
    <Link className={styles.materials} href="/support#resources-title" aria-label={`제공된 원문 자료 ${sourceResources.length}개 보기`}>
      <span className={styles.previews} aria-hidden="true">
        {sourceResources.map(resource => <span className={styles.thumbnail} key={resource.id}>
          <ResourcePreviewImage src={resource.preview.src} width={resource.preview.width} height={resource.preview.height} title={resource.title} />
        </span>)}
      </span>
      <span className={styles.materialLabel}>원문 자료</span>
    </Link>
    <div className={styles.counts}>
      <Link href="/academy">학습 요약 <strong>{lessons.length}편</strong></Link>
      <Link href="/guides">가이드 <strong>{guides.length}개</strong></Link>
    </div>
  </div>;
}
