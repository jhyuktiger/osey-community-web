import { ArrowUpRight } from 'lucide-react';
import { sourceResources } from '@/data/resources';
import { ResourcePreviewImage } from './resource-preview-image';
import './resource-previews.css';

export function ResourcePreviews() {
  return <div className="source-preview-list">
    {sourceResources.map(resource => <a className="source-preview" href={resource.source.href} target="_blank" rel="noopener noreferrer" aria-labelledby={`${resource.id}-title ${resource.id}-open`} key={resource.id}>
      <ResourcePreviewImage src={resource.preview.src} width={resource.preview.width} height={resource.preview.height} title={resource.title} />
      <div className="source-preview-copy">
        <p className="source-preview-meta"><span>{resource.type} · {resource.source.pageCount}쪽</span><span>{resource.status}</span></p>
        <h4 className="source-preview-title" id={`${resource.id}-title`}>{resource.title}</h4>
        <p className="source-preview-source">출처: {resource.sourceLabel}</p>
        <span className="source-preview-action" id={`${resource.id}-open`}>원문 열기 <ArrowUpRight size={16} aria-hidden="true" /><span className="sr-only"> · 새 탭에서 열림</span></span>
      </div>
    </a>)}
  </div>;
}
