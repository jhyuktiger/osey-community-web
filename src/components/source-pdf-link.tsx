import { SourcePdfCue } from './source-pdf-cue';
import { ArrowUpRight } from 'lucide-react';
import { accountGuideNotice, sourceResources } from '@/data/resources';
import { MediaLanguageLabel } from '@/i18n/media-language';
import styles from './source-pdf-link.module.css';

export function SourcePdfLink({ resourceId, label, page, className = '' }: {
  resourceId: 'odyssey-v5' | 'account-guide' | 'headquarters-qa'; label: string; page?: number; className?: string;
}) {
  const resource = sourceResources.find(item => item.id === resourceId)!;
  const href = resource.source.href + (page ? `#page=${page}` : '');
  const noticeId = resourceId === 'account-guide' ? 'account-guide-reference-note' : undefined;
  return <>{noticeId && <p id={noticeId} data-account-guide-notice>{accountGuideNotice}</p>}
  <a className={`${styles.link} ${className}`} href={href} target="_blank" rel="noopener noreferrer" aria-describedby={noticeId}>
    <span className={styles.caption}>{label}<ArrowUpRight size={15} aria-hidden="true" /></span>
    <span><SourcePdfCue locale="ko" bytes={resource.source.bytes} /></span>
    <MediaLanguageLabel locale="ko" sourceLanguage={resource.originalLanguage} />
    <span className="sr-only"> · 새 탭에서 열림</span>
  </a></>;
}
