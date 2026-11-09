import Link from '@/i18n/document-link';
import { lessons } from '@/data/academy';
import { guides } from '@/data/content';
import { sourceResources } from '@/data/resources';
import { ResourcePreviewImage } from './resource-preview-image';
import styles from './content-library-summary.module.css';

const summaryPreviews: Record<string, { src: string; width: number; height: number }> = {
  'odyssey-v5': { src: '/previews/odyssey-v5-summary.webp', width: 128, height: 72 },
  'account-guide': { src: '/previews/account-guide-summary.webp', width: 99, height: 128 },
  'headquarters-qa': { src: '/previews/headquarters-qa-summary.webp', width: 91, height: 128 },
};

export function ContentLibrarySummary() {
  return <div className={styles.summary} role="group" aria-label="ODYSSEY 학습 자료 둘러보기">
    <Link className={styles.materials} href="/support#resources-title" aria-label={`제공된 원문 자료 ${sourceResources.length}개 보기`}>
      <span className={styles.previews} aria-hidden="true">
        {sourceResources.map(resource => {
          const preview = summaryPreviews[resource.id] ?? resource.preview;
          return <span className={styles.thumbnail} key={resource.id} data-orientation={preview.width > preview.height ? 'landscape' : 'portrait'}>
            <ResourcePreviewImage src={preview.src} width={preview.width} height={preview.height} title={resource.title} />
          </span>;
        })}
      </span>
      <span className={styles.materialLabel}>원문 자료 <strong>{sourceResources.length}개</strong></span>
    </Link>
    <div className={styles.counts}>
      <Link href="/academy">ODYSSEY 학습 요약 <strong>{lessons.length}편</strong></Link>
      <Link href="/guides">가이드 <strong>{guides.length}개</strong></Link>
    </div>
  </div>;
}
