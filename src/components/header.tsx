'use client';
import Image from 'next/image';
import { SiteHelpLibraryLink } from './site-help-library-link';
import { IntentLink as Link } from './intent-link';
import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { GlobalSearch } from './global-search';
import { ThemePicker } from './theme-picker';
import styles from './header.module.css';
import { LanguageSwitcher } from '@/i18n/language-switcher';
import { LucianIcon } from '@/i18n/lucian-icon';
import { createThemePreference, THEME_PREFERENCE_KEY, type Theme, type ThemeMode } from '@/lib/theme-preference';
import { getActiveNavigationHref } from '@/lib/header-active-navigation';

const navigation = [['/', '홈'], ['/about', '프로젝트'], ['/nodes', '노드'], ['/staking', '스테이킹'], ['/academy', 'OSEY Academy'], ['/academy/bitcoin', '비트코인'], ['/guides', '자료·가이드'], ['/support', '도움말·문의']] as const;
const navigationHrefs = [...navigation.map(([href]) => href), '/dashboard'];
export function Header() {
  const pathname = usePathname();
  const currentHref = getActiveNavigationHref(pathname === '/share/osey' ? '/' : pathname, navigationHrefs, '/');
  const [open, setOpen] = useState(false);
  const [themeMode, setThemeMode] = useState<ThemeMode>('system');
  const [themeCloseCount, setThemeCloseCount] = useState(0);
  const themePreference = useRef<ReturnType<typeof createThemePreference> | null>(null);
  const previousPath = useRef(pathname);
  useLayoutEffect(() => {
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    const preference = createThemePreference({
      read: () => localStorage.getItem(THEME_PREFERENCE_KEY),
      write: theme => localStorage.setItem(THEME_PREFERENCE_KEY, theme),
      systemDark: system.matches,
    });
    themePreference.current = preference;
    const apply = (theme: Theme) => {
      document.documentElement.dataset.theme = theme;
      setThemeMode(preference.mode);
    };
    apply(preference.theme);
    const followSystem = () => apply(preference.setSystemDark(system.matches));
    system.addEventListener('change', followSystem);
    return () => system.removeEventListener('change', followSystem);
  }, []);
  useEffect(() => {
    setOpen(false);
    if (previousPath.current !== pathname) document.getElementById('main-content')?.focus({ preventScroll: true });
    previousPath.current = pathname;
  }, [pathname]);
  useEffect(() => {
    const mobile = window.matchMedia(document.documentElement.lang === 'ko' ? '(max-width: 1190px)' : '(max-width: 1399px)');
    let lastFocused = document.activeElement;
    const rememberFocus = () => { lastFocused = document.activeElement; };
    const update = () => {
      // CSS may hide and blur a navigation link before the media change fires.
      const focused = document.activeElement === document.body ? lastFocused : document.activeElement;
      if (mobile.matches) {
        if (focused?.closest('.desktop-nav')) document.getElementById('menu-toggle')?.focus({ preventScroll: true });
        return;
      }
      const menuHadFocus = focused?.id === 'menu-toggle' || document.getElementById('mobile-navigation')?.contains(focused);
      setOpen(false);
      if (menuHadFocus) {
        const target = focused?.closest('[data-theme-toggle="menu"]')
          ? document.querySelector<HTMLElement>('[data-theme-toggle="header"]')
          : document.querySelector<HTMLElement>('.desktop-nav a[aria-current="page"], .brand[aria-current="page"]') ?? document.querySelector<HTMLElement>('.desktop-nav a');
        target?.focus({ preventScroll: true });
      }
    };
    const compactTools = window.matchMedia('(max-width: 760px)');
    const updateThemeFocus = () => {
      const focused = document.activeElement === document.body ? lastFocused : document.activeElement;
      if (compactTools.matches && focused?.closest('[data-theme-picker="header"]')) document.getElementById('menu-toggle')?.focus({ preventScroll: true });
      if (!compactTools.matches && focused?.closest('[data-theme-toggle="menu"]')) document.querySelector<HTMLElement>('[data-theme-toggle="header"]')?.focus({ preventScroll: true });
    };
    update();
    updateThemeFocus();
    document.addEventListener('focusin', rememberFocus);
    mobile.addEventListener('change', update);
    compactTools.addEventListener('change', updateThemeFocus);
    window.addEventListener('resize', updateThemeFocus);
    return () => {
      document.removeEventListener('focusin', rememberFocus);
      mobile.removeEventListener('change', update);
      compactTools.removeEventListener('change', updateThemeFocus);
      window.removeEventListener('resize', updateThemeFocus);
    };
  }, []);
  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); document.getElementById('menu-toggle')?.focus(); } };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open]);
  function selectTheme(mode: ThemeMode) {
    const theme = themePreference.current?.select(mode);
    if (!theme) return;
    setThemeMode(mode);
    document.documentElement.dataset.theme = theme;
  }
  function openOtherControl() {
    setOpen(false);
    setThemeCloseCount(count => count + 1);
  }
  function selectMenuPage(href: string) {
    setOpen(false);
    if (pathname === href) document.getElementById('main-content')?.focus({ preventScroll: true });
  }
  return <>
    <header className="site-header"><div className={`container header-inner ${styles.inner}`}>
      <Link href="/" className="brand" aria-label="ODYSSEY 홈" aria-current={currentHref === '/' ? 'page' : undefined} onNavigate={() => selectMenuPage('/')}>
        <Image className="brand-light" src="/brand/odyssey.png" alt="ODYSSEY" width={148} height={37} priority />
        <Image className="brand-dark" src="/brand/odyssey-white.png" alt="ODYSSEY" width={148} height={37} loading="eager" />
      </Link>
      <nav className="desktop-nav" aria-label="주요 메뉴">{navigation.slice(1).map(([href, label]) => <Link href={href} key={href} className={href === '/academy/bitcoin' ? styles.bitcoinLink : undefined} aria-current={currentHref === href ? 'page' : undefined}>{label}</Link>)}</nav>
      <div className="header-tools"><LanguageSwitcher locale="ko" onOpen={openOtherControl} /><GlobalSearch onOpen={openOtherControl} /><ThemePicker mode={themeMode} onChange={selectTheme} closeSignal={`${pathname}:${themeCloseCount}`} onOpen={() => {
        setOpen(false);
        document.querySelectorAll<HTMLDetailsElement>('details[data-language-switcher]').forEach(details => { details.open = false; });
      }} /><button id="menu-toggle" className="icon-button mobile-menu-toggle" onClick={() => { setOpen(!open); setThemeCloseCount(count => count + 1); }} aria-expanded={open} aria-controls="mobile-navigation" aria-label={open ? '메뉴 닫기' : '메뉴 열기'}><LucianIcon name="menu" size={22} state={open ? 'open' : 'closed'} /></button></div>
    </div>
    {open && <nav id="mobile-navigation" className={`mobile-navigation container ${styles.mobileNavigationEntry}`} aria-label="모바일 주요 메뉴">{navigation.map(([href, label]) => <Link key={href} href={href} className={href === '/academy/bitcoin' ? styles.bitcoinLink : undefined} onNavigate={() => selectMenuPage(href)} aria-current={currentHref === href ? 'page' : undefined}>{label}<ArrowUpRight size={18} aria-hidden="true" /></Link>)}<SiteHelpLibraryLink className={styles.tutorialLink} data-menu-help-library onNavigate={() => selectMenuPage('/support#site-help-videos')}>사이트 이용 영상<ArrowUpRight size={18} aria-hidden="true" /></SiteHelpLibraryLink><Link className={styles.secondary} href="/dashboard" onNavigate={() => selectMenuPage('/dashboard')} aria-current={currentHref === '/dashboard' ? 'page' : undefined}>대시보드 미리보기 · DEMO<ArrowUpRight size={18} aria-hidden="true" /></Link><ThemePicker placement="menu" mode={themeMode} onChange={selectTheme} /></nav>}
    </header>
  </>;
}
