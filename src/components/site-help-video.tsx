'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, ArrowUpRight, Play, X } from 'lucide-react';
import { helpVideos } from '@/data/site-help-videos';
import { AcademyVideoDuration } from '@/i18n/academy-time-labels';
import { MediaLanguageLabel } from '@/i18n/media-language';
import type { SiteLocale } from '@/i18n/locales';
import { getSiteHelpVideoMedia, type SiteHelpVideoKind, type SiteHelpVideoMedia } from '@/i18n/site-help-video-media';
import styles from './site-help-video.module.css';

type HelpVideoContextValue = {
  kind: SiteHelpVideoKind; source: (typeof helpVideos)[SiteHelpVideoKind]; media: SiteHelpVideoMedia;
  locale: SiteLocale; id: string; open: boolean; openVideo: (opener: HTMLElement) => void;
};
const HelpVideoContext = createContext<HelpVideoContextValue | null>(null);

export function SiteHelpVideoLauncher({ thumbnail = false, className = '' }: { thumbnail?: boolean; className?: string }) {
  const context = useContext(HelpVideoContext);
  if (!context) throw new Error('SiteHelpVideoLauncher requires SiteHelpVideo');
  const { kind, source, media, locale, id, open, openVideo } = context;
  return <button type="button" className={`${styles.launcher} ${thumbnail ? styles.thumbnailLauncher : ''} ${className}`} data-help-video-open data-help-video-kind={kind} aria-haspopup="dialog" aria-expanded={open} aria-controls={id} onClick={event => openVideo(event.currentTarget)}>
    {thumbnail ? <span className={styles.thumbnail} aria-hidden="true"><Image src={media.poster} alt="" width={40} height={56} /><span><Play size={14} aria-hidden="true" /></span></span> : <Play className={styles.play} size={20} aria-hidden="true" />}
    <span className={styles.launcherCopy}><span className={styles.launcherTitle}>{thumbnail && kind === 'walkthrough' ? '사이트 이용법' : source.title}</span><span className={styles.meta}><AcademyVideoDuration locale={locale} seconds={media.durationSeconds} plain /><span aria-hidden="true"> · </span><MediaLanguageLabel locale={locale} sourceLanguage={media.sourceLanguage} kind="video" /></span></span>
    <ArrowUpRight size={18} aria-hidden="true" />
  </button>;
}

export function SiteHelpVideo({ kind, locale = 'ko', children }: {
  kind: SiteHelpVideoKind; locale?: SiteLocale; children?: ReactNode;
}) {
  const source = helpVideos[kind];
  const media = getSiteHelpVideoMedia(kind, locale);
  const id = useId();
  const pathname = usePathname();
  const previousPath = useRef(pathname);
  const dialog = useRef<HTMLDialogElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);

  function closeVideo() {
    player.current?.pause();
    if (dialog.current?.open) dialog.current.close();
    setOpen(false);
  }

  function openVideo(opener: HTMLElement) {
    if (document.querySelector('dialog[open]')) return;
    returnFocus.current = opener;
    setFailed(false);
    setOpen(true);
  }

  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    if (dialog.current?.open) dialog.current.close();
    player.current?.pause();
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const element = dialog.current;
    if (!element) return;
    const previousOverflow = document.body.style.overflow;
    const opener = returnFocus.current;
    const video = player.current;
    element.showModal();
    document.body.style.overflow = 'hidden';
    closeButton.current?.focus({ preventScroll: true });
    return () => {
      video?.pause();
      if (element.open) element.close();
      document.body.style.overflow = previousOverflow;
      const visibleOpener = opener?.isConnected && opener.getClientRects().length ? opener
        : [...document.querySelectorAll<HTMLElement>('[data-help-video-open]')].find(button => button.getAttribute('aria-controls') === id && button.getClientRects().length);
      visibleOpener?.focus({ preventScroll: true });
    };
  }, [open, id]);

  return <HelpVideoContext.Provider value={{ kind, source, media, locale, id, open, openVideo }}>
    {children ?? <div className={styles.card} data-site-help-video={kind}><SiteHelpVideoLauncher /></div>}
    <dialog ref={dialog} id={id} className={styles.dialog} data-help-video-dialog aria-labelledby={`${id}-title`} aria-describedby={`${id}-description ${id}-language`} onClose={() => { player.current?.pause(); setOpen(false); }} onCancel={event => { event.preventDefault(); closeVideo(); }} onKeyDown={event => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); event.stopPropagation(); }
    }} onClick={event => {
      if (event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) closeVideo();
    }}>
      {open && <>
        <header className={styles.heading}>
          <div><h2 id={`${id}-title`}>{source.title}</h2><p className={styles.meta}><AcademyVideoDuration locale={locale} seconds={media.durationSeconds} plain /><span aria-hidden="true"> · </span><MediaLanguageLabel locale={locale} sourceLanguage={media.sourceLanguage} kind="video" id={`${id}-language`} /></p></div>
          <button ref={closeButton} type="button" className={styles.close} data-help-video-close aria-label="영상 안내 닫기" onClick={closeVideo}><X size={22} aria-hidden="true" /></button>
        </header>
        <div className={styles.stage}>
          <video ref={player} data-help-video-player src={media.src} poster={media.poster} controls playsInline preload="metadata" aria-label={source.title} onError={() => setFailed(true)} />
        </div>
        <footer className={styles.footer}>
          <p id={`${id}-description`}>{source.description}</p>
          {failed && <p className={styles.error} role="status">영상이 재생되지 않으면 파일을 직접 열어 확인해 주세요.</p>}
          <div className={styles.footerActions}>
            {pathname === source.guideHref ? <button type="button" className={styles.guide} data-help-video-guide onClick={closeVideo}>{source.guideLabel}<ArrowRight size={17} aria-hidden="true" /></button>
              : <Link href={source.guideHref} className={styles.guide} data-help-video-guide onClick={closeVideo}>{source.guideLabel}<ArrowRight size={17} aria-hidden="true" /></Link>}
            <a className={styles.file} href={media.src} target="_blank" rel="noopener noreferrer" data-help-video-file>영상 파일 열기<ArrowUpRight size={15} aria-hidden="true" /><span className="sr-only"> · 새 탭에서 열림</span></a>
          </div>
        </footer>
      </>}
    </dialog>
  </HelpVideoContext.Provider>;
}
