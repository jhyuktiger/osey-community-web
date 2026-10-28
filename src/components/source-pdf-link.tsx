import { SourcePdfCue } from './source-pdf-cue';
import { ArrowUpRight } from 'lucide-react';
import { sourceResources } from '@/data/resources';
import { MediaLanguageLabel } from '@/i18n/media-language';
import styles from './source-pdf-link.module.css';

export function SourcePdfLink({ resourceId, label, page, className = '' }: {
  resourceId: 'odyssey-v5' | 'account-guide' | 'headquarters-qa'; label: string; page?: number; className?: string;
}) {
  const resource = sourceResources.find(item => item.id === resourceId)!;
  const href = resource.source.href + (page ? `#page=${page}` : '');
  return <a className={`${styles.link} ${className}`} href={href} target="_blank" rel="noopener noreferrer">
    <span className={styles.caption}>{label}<ArrowUpRight size={15} aria-hidden="true" /></span>
    <span><SourcePdfCue locale="ko" bytes={resource.source.bytes} /></span>
    <MediaLanguageLabel locale="ko" sourceLanguage={resource.originalLanguage} />
    <span className="sr-only"> · 새 탭에서 열림</span>
  </a>;
}
