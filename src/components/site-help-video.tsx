'use client';

import Image from 'next/image';
import Link from '@/i18n/document-link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, Play, X } from 'lucide-react';
import { helpVideos, siteHelpVideoSeries } from '@/data/site-help-videos';
import { AcademyVideoDuration } from '@/i18n/academy-time-labels';
import { MediaLanguageLabel } from '@/i18n/media-language';
import { localePath, type SiteLocale } from '@/i18n/locales';
import { getSiteHelpCurrentGuide, siteHelpCurrentGuideLabels } from '@/i18n/site-help-current-guide';
import { siteHelpEntryLabels } from '@/i18n/site-help-entry';
import { getSiteHelpVideoEntryKind, getSiteHelpVideoMedia, type SiteHelpVideoKind, type SiteHelpVideoMedia } from '@/i18n/site-help-video-media';
import { siteHelpDestinationHref } from '@/lib/site-help-video-navigation';
import { SiteHelpEntryGuide } from './site-help-entry-guide';
import styles from './site-help-video.module.css';

type HelpVideoContextValue = {
  kind: SiteHelpVideoKind; source: (typeof helpVideos)[SiteHelpVideoKind]; media: SiteHelpVideoMedia;
  entry: boolean; locale: SiteLocale; id: string; open: boolean; openVideo: (opener: HTMLElement) => void;
};
const HelpVideoContext = createContext<HelpVideoContextValue | null>(null);

export function SiteHelpVideoLauncher({ thumbnail = false, className = '' }: { thumbnail?: boolean; className?: string }) {
  const context = useContext(HelpVideoContext);
  if (!context) throw new Error('SiteHelpVideoLauncher requires SiteHelpVideo');
  const { kind, source, media, entry, locale, id, open, openVideo } = context;
  const labels = siteHelpEntryLabels[locale];
  const currentGuide = !entry && getSiteHelpCurrentGuide(kind, locale);
  const currentLabels = siteHelpCurrentGuideLabels[locale];
  return <button type="button" className={`${styles.launcher} ${thumbnail ? styles.thumbnailLauncher : ''} ${className}`} data-help-video-open data-help-video-kind={kind} data-help-entry-launcher={entry || undefined} aria-haspopup="dialog" aria-expanded={open} aria-controls={id} onClick={event => openVideo(event.currentTarget)}>
    {entry || currentGuide ? <BookOpen size={24} aria-hidden="true" /> : thumbnail ? <span className={styles.thumbnail} aria-hidden="true"><Image src={media.poster} alt="" width={40} height={56} /><span><Play size={14} aria-hidden="true" /></span></span> : <Play className={styles.play} size={20} aria-hidden="true" />}
    <span className={styles.launcherCopy}><span className={styles.launcherTitle}>{entry ? labels.title : currentGuide ? currentGuide.title : source.title}</span><span className={styles.meta}>{entry ? labels.summary : currentGuide ? currentLabels.summary : <><AcademyVideoDuration locale={locale} seconds={media.durationSeconds} plain /><span aria-hidden="true"> · </span><MediaLanguageLabel locale={locale} sourceLanguage={media.sourceLanguage} kind="video" /></>}</span></span>
    <ArrowUpRight size={18} aria-hidden="true" />
  </button>;
}

export function SiteHelpVideo({ kind: requestedKind, locale = 'ko', children }: {
  kind: SiteHelpVideoKind | 'entry'; locale?: SiteLocale; children?: ReactNode;
}) {
  const entry = requestedKind === 'entry';
  const kind = entry ? getSiteHelpVideoEntryKind(locale) : requestedKind;
  // Keep the launcher's recording choice stable while browsing other clips.
  // Entry launchers begin with the written guide on every open.
  const launcherSource = helpVideos[kind];
  const launcherMedia = getSiteHelpVideoMedia(kind, locale);
  const launcherGuide = getSiteHelpCurrentGuide(kind, locale);
  const id = useId();
  const pathname = usePathname();
  const previousPath = useRef(pathname);
  const dialog = useRef<HTMLDialogElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const restoreFocus = useRef(true);
  const focusHeading = useRef(false);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [activeKind, setActiveKind] = useState(kind);
  const [entryView, setEntryView] = useState<'overview' | 'guide' | 'video'>(entry ? 'overview' : getSiteHelpCurrentGuide(kind, locale) ? 'guide' : 'video');
  const overview = entry && entryView === 'overview';
  const labels = siteHelpEntryLabels[locale];
  const source = helpVideos[activeKind];
  const media = getSiteHelpVideoMedia(activeKind, locale);
  const currentGuide = getSiteHelpCurrentGuide(activeKind, locale);
  const currentLabels = siteHelpCurrentGuideLabels[locale];
  const guide = entryView === 'guide' && currentGuide;
  const currentHref = currentGuide && siteHelpDestinationHref(pathname, localePath(currentGuide.href, locale));
  const CurrentDestination = currentHref?.startsWith('#') ? 'a' : Link;
  const guideHref = siteHelpDestinationHref(pathname, source.guideHref);
  const libraryHref = siteHelpDestinationHref(pathname, '/support#site-help-videos');
  const seriesIndex = siteHelpVideoSeries.findIndex(item => item === activeKind);
  const previous = seriesIndex > 0 ? siteHelpVideoSeries[seriesIndex - 1] : undefined;
  const next = seriesIndex >= 0 ? siteHelpVideoSeries[seriesIndex + 1] : undefined;

  function closeVideo(shouldRestoreFocus = true) {
    restoreFocus.current = shouldRestoreFocus;
    player.current?.pause();
    if (dialog.current?.open) dialog.current.close();
    // Native dialog.close() may restore its opener synchronously. A deliberate
    // destination link must let the page's hash/route focus reach that target.
    if (!shouldRestoreFocus && document.activeElement === returnFocus.current) {
      returnFocus.current?.blur();
    }
    setOpen(false);
  }

  function openVideo(opener: HTMLElement) {
    if (document.querySelector('dialog[open]')) return;
    returnFocus.current = opener;
    restoreFocus.current = true;
    focusHeading.current = false;
    setActiveKind(kind);
    setEntryView(entry ? 'overview' : getSiteHelpCurrentGuide(kind, locale) ? 'guide' : 'video');
    setFailed(false);
    setOpen(true);
  }

  function selectVideo(nextKind: SiteHelpVideoKind) {
    player.current?.pause();
    focusHeading.current = true;
    setFailed(false);
    setActiveKind(nextKind);
    setEntryView(getSiteHelpCurrentGuide(nextKind, locale) ? 'guide' : 'video');
  }

  function showArchivedVideo() {
    player.current?.pause();
    focusHeading.current = true;
    setFailed(false);
    setEntryView('video');
  }

  function showCurrentGuide() {
    player.current?.pause();
    focusHeading.current = true;
    setFailed(false);
    setEntryView('guide');
  }

  function showEntryGuide() {
    player.current?.pause();
    focusHeading.current = true;
    setFailed(false);
    setEntryView('overview');
  }

  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    restoreFocus.current = false;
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
    element.scrollTop = 0;
    document.body.style.overflow = 'hidden';
    closeButton.current?.focus({ preventScroll: true });
    return () => {
      video?.pause();
      if (element.open) element.close();
      document.body.style.overflow = previousOverflow;
      const visibleOpener = opener?.isConnected && opener.getClientRects().length ? opener
        : [...document.querySelectorAll<HTMLElement>('[data-help-video-open]')].find(button => button.getAttribute('aria-controls') === id && button.getClientRects().length);
      if (restoreFocus.current) visibleOpener?.focus({ preventScroll: true });
    };
  }, [open, id]);

  useEffect(() => {
    const video = player.current;
    if (open && focusHeading.current) {
      if (dialog.current) dialog.current.scrollTop = 0;
      heading.current?.focus({ preventScroll: true });
      focusHeading.current = false;
    }
    // Capture the actual element for this clip. React replaces it on a series
    // selection; detached videos must not keep playing audio after a switch.
    return () => video?.pause();
  }, [open, activeKind, entryView]);

  const seriesNavigation = seriesIndex >= 0 && <nav className={styles.seriesNavigation} aria-label="사이트 이용 영상 이어보기" data-help-video-series>
            <span className={styles.seriesPosition}>{seriesIndex + 1} / {siteHelpVideoSeries.length}</span>
            <div className={styles.seriesButtons}>
              {previous && <button type="button" data-help-video-previous onClick={() => selectVideo(previous)}><ArrowLeft size={17} aria-hidden="true" /><span><span className={styles.seriesLabel}>{getSiteHelpCurrentGuide(previous, locale) ? currentLabels.previous : '이전 영상'}</span><strong>{getSiteHelpCurrentGuide(previous, locale)?.title ?? helpVideos[previous].title}</strong>{!getSiteHelpCurrentGuide(previous, locale) && <MediaLanguageLabel locale={locale} sourceLanguage={getSiteHelpVideoMedia(previous, locale).sourceLanguage} kind="video" className={styles.seriesLanguage} />}</span></button>}
              {next && <button type="button" className={styles.next} data-help-video-next onClick={() => selectVideo(next)}><span><span className={styles.seriesLabel}>{getSiteHelpCurrentGuide(next, locale) ? currentLabels.next : '다음 영상'}</span><strong>{getSiteHelpCurrentGuide(next, locale)?.title ?? helpVideos[next].title}</strong>{!getSiteHelpCurrentGuide(next, locale) && <MediaLanguageLabel locale={locale} sourceLanguage={getSiteHelpVideoMedia(next, locale).sourceLanguage} kind="video" className={styles.seriesLanguage} />}</span><ArrowRight size={17} aria-hidden="true" /></button>}
            </div>
          </nav>;

  return <HelpVideoContext.Provider value={{ kind, source: launcherSource, media: launcherMedia, entry, locale, id, open, openVideo }}>
    {children ?? <div className={styles.card} data-site-help-video={kind}><SiteHelpVideoLauncher /></div>}
    <dialog ref={dialog} id={id} className={`${styles.dialog} ${!overview && seriesIndex >= 0 ? styles.seriesDialog : ''}`} data-help-video-dialog data-help-entry-view={open ? entryView : undefined} data-help-video-active-kind={open && !overview ? activeKind : undefined} aria-labelledby={`${id}-title`} aria-describedby={overview || guide ? `${id}-description` : `${id}-description ${id}-language`} onClose={event => {
      // Native close events are queued and can arrive after a later opening.
      if (event.currentTarget.open) return;
      player.current?.pause();
      setOpen(false);
    }} onCancel={event => { event.preventDefault(); closeVideo(); }} onKeyDown={event => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); event.stopPropagation(); }
    }} onClick={event => {
      if (event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) closeVideo();
    }}>
      {open && <>
        <header className={styles.heading}>
          <div>{entry && !overview && <button type="button" className={styles.entryBack} data-help-entry-back onClick={showEntryGuide}><ArrowLeft size={16} aria-hidden="true" />{labels.backToGuide}</button>}<h2 ref={heading} id={`${id}-title`} tabIndex={-1}>{overview ? labels.title : currentGuide ? guide ? currentGuide.title : `${currentGuide.title} · ${currentLabels.archiveTitle}` : source.title}</h2>{!overview && !guide && <p className={styles.meta}><AcademyVideoDuration locale={locale} seconds={media.durationSeconds} plain /><span aria-hidden="true"> · </span><MediaLanguageLabel locale={locale} sourceLanguage={media.sourceLanguage} kind="video" id={`${id}-language`} /></p>}</div>
          <button ref={closeButton} type="button" className={styles.close} data-help-video-close aria-label="영상 안내 닫기" onClick={() => closeVideo()}><X size={22} aria-hidden="true" /></button>
        </header>
        {overview ? <div className={styles.entryContent}>
          <p id={`${id}-description`} className={styles.entryDescription}>{labels.description}</p>
          <SiteHelpEntryGuide locale={locale} pathname={pathname} onNavigate={() => closeVideo(false)} />
          <section className={styles.entryVideos} aria-labelledby={`${id}-videos`}>
            <h3 id={`${id}-videos`}>{labels.videoHeading}</h3>
            <button type="button" className={styles.entryVideo} data-help-entry-video onClick={() => selectVideo(kind)}>
              {launcherGuide ? <BookOpen size={20} aria-hidden="true" /> : <Play size={20} aria-hidden="true" />}
              <span className={styles.entryVideoCopy}><span className={styles.entryWatch}>{launcherGuide ? currentLabels.summary : labels.watchVideo}</span><strong>{launcherGuide ? launcherGuide.title : launcherSource.title}</strong>{!launcherGuide && <span className={styles.meta}><AcademyVideoDuration locale={locale} seconds={launcherMedia.durationSeconds} plain /><span aria-hidden="true"> · </span><MediaLanguageLabel locale={locale} sourceLanguage={launcherMedia.sourceLanguage} kind="video" /></span>}</span>
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </section>
          <Link href={libraryHref} className={styles.libraryLink} data-help-video-library-link onClick={() => closeVideo(false)}>{labels.library}<ArrowRight size={16} aria-hidden="true" /></Link>
        </div> : guide ? <>
          <div className={styles.entryContent} data-help-current-guide={activeKind}>
            <p id={`${id}-description`} className={styles.entryDescription}>{guide.description}</p>
            <ol className={styles.currentSteps}>
              {guide.steps.map((step, index) => <li key={step.title} data-help-current-step={index + 1}><span className={styles.entryNumber} aria-hidden="true">{index + 1}</span><div><h3>{step.title}</h3><p>{step.description}</p></div></li>)}
            </ol>
            <CurrentDestination href={currentHref!} className={styles.guide} data-help-current-link onClick={() => closeVideo(false)}>{guide.action}<ArrowRight size={17} aria-hidden="true" /></CurrentDestination>
            <div className={styles.archiveChoice}><button type="button" className={styles.entryVideo} data-help-video-archive onClick={showArchivedVideo}><Play size={18} aria-hidden="true" />{currentLabels.archive}<ArrowRight size={16} aria-hidden="true" /></button></div>
          </div>
          <footer className={styles.footer}>{seriesNavigation}<Link href={libraryHref} className={styles.libraryLink} data-help-video-library-link onClick={() => closeVideo(false)}>{labels.library}<ArrowRight size={16} aria-hidden="true" /></Link></footer>
        </> : <>
        {currentGuide && <aside className={styles.archiveWarning} data-help-archive-warning><p>{currentGuide.warning}</p><button type="button" className={styles.entryBack} data-help-current-back onClick={showCurrentGuide}><BookOpen size={16} aria-hidden="true" />{currentLabels.back}</button></aside>}
        <div className={styles.stage}>
          <video key={activeKind} ref={player} data-help-video-player src={media.src} poster={media.poster} controls playsInline preload="metadata" aria-label={currentGuide ? `${currentGuide.title} · ${currentLabels.archiveTitle}` : source.title} onError={() => setFailed(true)} />
        </div>
        <footer className={styles.footer}>
          <p id={`${id}-description`}>{source.description}</p>
          {failed && <p className={styles.error} role="status">영상이 재생되지 않으면 파일을 직접 열어 확인해 주세요.</p>}
          <div className={styles.footerActions}>
            {pathname === source.guideHref ? <button type="button" className={styles.guide} data-help-video-guide onClick={() => closeVideo()}>{source.guideLabel}<ArrowRight size={17} aria-hidden="true" /></button>
              : <Link href={guideHref} className={styles.guide} data-help-video-guide onClick={() => closeVideo(false)}>{source.guideLabel}<ArrowRight size={17} aria-hidden="true" /></Link>}
            <a className={styles.file} href={media.src} target="_blank" rel="noopener noreferrer" data-help-video-file>영상 파일 열기<ArrowUpRight size={15} aria-hidden="true" /><span className="sr-only"> · 새 탭에서 열림</span></a>
          </div>
          {seriesNavigation}
          {(seriesIndex >= 0 || activeKind === 'walkthrough') && <Link href={libraryHref} className={styles.libraryLink} data-help-video-library-link onClick={() => closeVideo(false)}>전체 이용 영상 보기<ArrowRight size={16} aria-hidden="true" /></Link>}
        </footer></>}
      </>}
    </dialog>
  </HelpVideoContext.Provider>;
}
