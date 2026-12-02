'use client';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Globe2, Check, ChevronDown, X } from 'lucide-react';
import { LOCALES, localeNames, localeShort, languageLabels, languageHref, type SiteLocale } from './locales';
import { rememberLanguageChoice } from './language-preference';
import { discardFaqLanguageHandoff, rememberFaqLanguageHandoff } from './faq-language-handoff';
import styles from './language-switcher.module.css';

const closeLabels: Record<SiteLocale, string> = {
  ko: '언어 선택 닫기', en: 'Close language selection', 'zh-CN': '关闭语言选择',
  ja: '言語選択を閉じる', es: 'Cerrar selección de idioma', id: 'Tutup pilihan bahasa', vi: 'Đóng lựa chọn ngôn ngữ',
};

function currentLanguageHref() {
  return document.querySelector('[data-not-found-page]') ? '/' : location.pathname + location.search + location.hash;
}

export function LanguageSwitcher({ locale, onOpen }: { locale: SiteLocale; onOpen?: () => void }) {
  const pathname = usePathname();
  const [current, setCurrent] = useState(pathname);
  const [compact, setCompact] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const details = useRef<HTMLDetailsElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLElement>(null);

  useEffect(() => {
    const update = () => {
      const href = currentLanguageHref();
      discardFaqLanguageHandoff(href);
      setCurrent(href);
    };
    update();
    if (details.current) details.current.open = false;
    setSheetOpen(false);
    window.addEventListener('hashchange', update);
    window.addEventListener('popstate', update);
    return () => { window.removeEventListener('hashchange', update); window.removeEventListener('popstate', update); };
  }, [pathname]);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 760px)');
    const update = () => {
      setCompact(media.matches);
      if (!media.matches) setSheetOpen(false);
      const hadPopoverFocus = details.current?.open && details.current.contains(document.activeElement);
      if (details.current) details.current.open = false;
      if (hadPopoverFocus) trigger.current?.focus({ preventScroll: true });
    };
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      // A confirmation modal may temporarily sit above the open language menu.
      if (document.querySelector('dialog[open]')) return;
      if (details.current && !details.current.contains(event.target as Node)) details.current.open = false;
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, []);

  useEffect(() => {
    const modal = dialog.current;
    if (!sheetOpen || !modal) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    modal.showModal();
    modal.querySelector<HTMLAnchorElement>('a[aria-current="true"]')?.focus();
    return () => {
      if (modal.open) modal.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [sheetOpen]);

  const refresh = () => setCurrent(currentLanguageHref());
  const closeSheet = () => setSheetOpen(false);
  const restoreTrigger = () => {
    setSheetOpen(false);
    trigger.current?.focus({ preventScroll: true });
  };
  const links = <nav aria-label={languageLabels[locale]} className={styles.options}>{LOCALES.map(language =>
    <a key={language} href={languageHref(current, language)} hrefLang={language} lang={language}
      onClick={event => {
        const href = currentLanguageHref();
        const destination = languageHref(href, language);
        event.currentTarget.href = destination;
        rememberFaqLanguageHandoff(href, destination, window.history.state, locale, language);
        rememberLanguageChoice(language);
        if (language === locale && !document.querySelector('[data-not-found-page]')) {
          event.preventDefault();
          if (details.current) details.current.open = false;
          closeSheet();
          trigger.current?.focus({ preventScroll: true });
        }
      }}
      onContextMenu={event => { event.currentTarget.href = languageHref(currentLanguageHref(), language); }}
      aria-current={language === locale ? 'true' : undefined}>
      <span>{localeNames[language]}</span>{language === locale && <Check size={16} aria-hidden="true" />}
    </a>)}</nav>;

  return <>
    <details data-language-switcher ref={details} className={styles.desktop}
      onToggle={() => { if (details.current?.open) { refresh(); onOpen?.(); } }}
      onKeyDown={event => {
        if (event.key === 'Escape' && details.current?.open) {
          event.stopPropagation(); details.current.open = false; trigger.current?.focus();
        }
      }}>
      <summary ref={trigger} aria-label={`${languageLabels[locale]}: ${localeNames[locale]}`}
        aria-haspopup={compact ? 'dialog' : undefined} aria-controls={compact ? 'language-dialog' : undefined}
        aria-expanded={compact ? sheetOpen : undefined}
        onClick={event => {
          if (window.matchMedia('(max-width: 760px)').matches && dialog.current?.showModal) {
            event.preventDefault();
            if (details.current) details.current.open = false;
            refresh(); onOpen?.(); setSheetOpen(true);
          }
        }}>
        <Globe2 size={17} aria-hidden="true" /><span>{localeShort[locale]}</span><ChevronDown size={10} aria-hidden="true" />
      </summary>
      {links}
    </details>
    <dialog ref={dialog} id="language-dialog" data-language-dialog className={styles.sheet}
      aria-labelledby="language-dialog-title" aria-modal="true"
      onCancel={closeSheet} onClose={event => { if (!event.currentTarget.open) restoreTrigger(); }}
      onKeyDown={event => {
        if (event.key !== 'Tab') return;
        const controls = event.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]');
        const first = controls[0], last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeSheet();
      }}>
      <div className={styles.sheetHeading}><h2 id="language-dialog-title">{languageLabels[locale]}</h2>
        <button type="button" aria-label={closeLabels[locale]} onClick={closeSheet}><X size={21} aria-hidden="true" /></button>
      </div>
      {links}
    </dialog>
  </>;
}

export function NoScriptLanguages({ locale }: { locale: SiteLocale }) {
  const pathname = usePathname();
  return <noscript><nav className={styles.fallback} aria-label={languageLabels[locale]}>{LOCALES.map(language =>
    <a key={language} href={languageHref(pathname, language)} hrefLang={language} lang={language} aria-current={locale === language ? 'true' : undefined}>{localeNames[language]}</a>)}</nav></noscript>;
}
