'use client';
import { SourcePdfCue } from './source-pdf-cue';
import { MediaLanguageLabel } from '@/i18n/media-language';

import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Maximize2 } from 'lucide-react';
import { accountGuideNotice, sourceResources } from '@/data/resources';
import { ResourcePreviewImage } from './resource-preview-image';
import { ResourceLightbox } from './resource-lightbox';
import './resource-previews.css';

export function ResourcePreviews() {
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<typeof sourceResources[number] | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setReady(typeof HTMLDialogElement !== 'undefined' && typeof HTMLDialogElement.prototype.showModal === 'function');
  }, []);

  return <div className="source-preview-list">
    {sourceResources.map(resource => {
      const noticeId = resource.id === 'account-guide' ? 'account-guide-preview-notice' : undefined;
      const description = [`${resource.id}-language`, noticeId].filter(Boolean).join(' ');
      return <article className="source-preview" key={resource.id} data-resource-id={resource.id}>
        <a className="source-preview-cover-link" href={resource.source.href} target="_blank" rel="noopener noreferrer" aria-label={`${resource.title} 원문 PDF 열기 · 새 탭에서 열림`} aria-describedby={description}>
          <ResourcePreviewImage src={resource.preview.src} width={resource.preview.width} height={resource.preview.height} title={resource.title} />
        </a>
        <div className="source-preview-copy">
          <p className="source-preview-meta"><span>{resource.type} · {resource.source.pageCount}쪽 · <SourcePdfCue locale="ko" bytes={resource.source.bytes} includeFormat={false} /></span><MediaLanguageLabel locale="ko" sourceLanguage={resource.originalLanguage} id={`${resource.id}-language`} /></p>
          <h4 className="source-preview-title" id={`${resource.id}-title`}>{resource.title}</h4>
          <p className="source-preview-source">출처: {resource.sourceLabel}</p>
          {noticeId && <p className="source-preview-source" id={noticeId} data-account-guide-notice>{accountGuideNotice}</p>}
        </div>
        <div className="source-preview-actions">
            <a className="source-preview-action" href={resource.source.href} target="_blank" rel="noopener noreferrer" aria-labelledby={`${resource.id}-title ${resource.id}-open`} aria-describedby={description}><span id={`${resource.id}-open`}>원문 PDF 열기<span className="sr-only"> · 새 탭에서 열림</span></span> <ArrowUpRight size={16} aria-hidden="true" /></a>
            <button type="button" className="source-preview-enlarge" hidden={!ready} aria-label={`${resource.title} 첫 페이지 확대`} aria-describedby={description} aria-haspopup="dialog" aria-controls="resource-lightbox" aria-expanded={selected?.id === resource.id} onClick={event => { opener.current = event.currentTarget; setSelected(resource); }}><Maximize2 size={15} aria-hidden="true" />첫 페이지 확대</button>
        </div>
      </article>;
    })}
    <ResourceLightbox resource={selected} opener={opener.current} onClose={() => setSelected(null)} />
  </div>;
}
