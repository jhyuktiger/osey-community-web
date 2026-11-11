'use client';
import { SourcePdfCue } from './source-pdf-cue';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, FileText, X } from 'lucide-react';
import { MediaLanguageLabel } from '@/i18n/media-language';
import { accountGuideNotice, type sourceResources } from '@/data/resources';
import './resource-lightbox.css';

// Interaction reference: Lucian UX/UI Prompt #061 (MIT), https://lucianlabs.dev/uxui-prompt/#061.
type Resource = typeof sourceResources[number];

function FirstPage({ resource }: { resource: Resource }) {
  const [failed, setFailed] = useState(false);

  return failed ? <div className="resource-lightbox-fallback" role="status">
    <FileText size={28} aria-hidden="true" />
    <p>첫 페이지를 표시할 수 없습니다.</p>
    <span>아래 링크에서 원문 PDF를 확인하세요.</span>
  </div> : <Image src={resource.preview.src} alt={`${resource.title} 원문 첫 페이지`} width={resource.preview.width} height={resource.preview.height} unoptimized loading="eager" decoding="async" onError={() => setFailed(true)} />;
}

export function ResourceLightbox({ resource, opener, onClose }: {
  resource: Resource | null;
  opener: HTMLButtonElement | null;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<number | null>(null);
  const noticeId = resource?.id === 'account-guide' ? 'account-guide-lightbox-notice' : undefined;
  const description = ['resource-lightbox-language', noticeId].filter(Boolean).join(' ');

  function closePreview() {
    const element = dialog.current;
    if (!element?.open || closeTimer.current !== null) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { element.close(); return; }
    element.dataset.closing = 'true';
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = null;
      element.close();
    }, 220);
  }

  useEffect(() => {
    const element = dialog.current;
    if (!resource || !element) return;
    const previousOverflow = document.body.style.overflow;
    delete element.dataset.closing;
    element.showModal();
    document.body.style.overflow = 'hidden';
    close.current?.focus({ preventScroll: true });

    return () => {
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
      if (element.open) element.close();
      document.body.style.overflow = previousOverflow;
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [resource, opener]);

  return <dialog ref={dialog} id="resource-lightbox" className="resource-lightbox" aria-labelledby="resource-lightbox-title resource-lightbox-kind" aria-describedby={`resource-lightbox-source ${description}`} onClose={onClose} onCancel={event => { event.preventDefault(); closePreview(); }} onKeyDown={event => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); event.stopPropagation(); }
    if (event.key !== 'Tab') return;
    const controls = event.currentTarget.querySelectorAll<HTMLElement>('button, a[href]');
    const first = controls[0], last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  }} onClick={event => {
    if (event.target !== event.currentTarget) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) closePreview();
  }}>
    {resource && <>
      <header className="resource-lightbox-heading">
        <div><p id="resource-lightbox-kind">첫 페이지 미리보기 · 전체 {resource.source.pageCount}쪽</p><h2 id="resource-lightbox-title">{resource.title}</h2>{noticeId && <p id={noticeId} data-account-guide-notice>{accountGuideNotice}</p>}</div>
        <button ref={close} type="button" className="resource-lightbox-close" aria-label="미리보기 닫기" onClick={closePreview}><X size={22} aria-hidden="true" /></button>
      </header>
      <div className="resource-lightbox-stage"><FirstPage resource={resource} /></div>
      <footer className="resource-lightbox-footer">
        <div><p id="resource-lightbox-source">출처: {resource.sourceLabel}</p><MediaLanguageLabel locale="ko" sourceLanguage={resource.originalLanguage} id="resource-lightbox-language" /></div>
        <a aria-describedby={description} href={resource.source.href} target="_blank" rel="noopener noreferrer"><span>원문 PDF 열기 · <SourcePdfCue locale="ko" bytes={resource.source.bytes} includeFormat={false} /></span> <ArrowUpRight size={17} aria-hidden="true" /><span className="sr-only"> · 새 탭에서 열림</span></a>
      </footer>
    </>}
  </dialog>;
}
