'use client';
import Image from 'next/image';
import { SiteHelpLibraryLink } from './site-help-library-link';
import { IntentLink as Link } from './intent-link';
import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { ArrowRight, ArrowUpRight, ChevronDown } from 'lucide-react';
import { GlobalSearch } from './global-search';
import { ThemePicker } from './theme-picker';
import styles from './header.module.css';
import { LanguageSwitcher } from '@/i18n/language-switcher';
import { LucianIcon } from '@/i18n/lucian-icon';
import { createThemePreference, THEME_PREFERENCE_KEY, type Theme, type ThemeMode } from '@/lib/theme-preference';
import { getActiveNavigationHref } from '@/lib/header-active-navigation';
import { OseyGameLabel, OseyGameLink } from '@/i18n/osey-game-link';

const projectNavigation = [['/start', '처음 시작하기'], ['/about', '프로젝트 소개'], ['/nodes', '노드'], ['/staking', '스테이킹'], ['/guides/stockfi-overview', 'StockFi 소개']] as const;
const navigation = [['/', '홈'], ['/academy', 'OSEY Academy'], ['/academy/bitcoin', '비트코인'], ['/guides', '자료·가이드'], ['/game', ''], ['/support', '도움말·문의']] as const;
const navigationHrefs = [...projectNavigation.map(([href]) => href), ...navigation.map(([href]) => href), '/dashboard'];
export function Header() {
  const pathname = usePathname();
  const currentHref = getActiveNavigationHref(pathname === '/share/osey' ? '/' : pathname, navigationHrefs, '/');
  const projectActive = projectNavigation.some(([href]) => href === currentHref);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [themeMode, setThemeMode] = useState<ThemeMode>('system');
  const [themeCloseCount, setThemeCloseCount] = useState(0);
  const themePreference = useRef<ReturnType<typeof createThemePreference> | null>(null);
  const projectMenu = useRef<HTMLDetailsElement>(null);
  const projectTrigger = useRef<HTMLElement>(null);
  const previousPath = useRef(pathname);
  useEffect(() => { setReady(true); }, []);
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
    // Native Project navigation can already be open before React hydrates.
    // Dismiss it only for an actual route change, not the initial mount.
    if (previousPath.current === pathname) return;
    setOpen(false);
    closeProjectMenu();
    document.getElementById('main-content')?.focus({ preventScroll: true });
    previousPath.current = pathname;
  }, [pathname]);
  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      // A blocked inquiry navigation keeps its originating link available.
      if (document.querySelector('dialog[open]')) return;
      if (event.target instanceof Node && !projectMenu.current?.contains(event.target)) closeProjectMenu();
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, []);
  useEffect(() => {
    const mobile = window.matchMedia(document.documentElement.lang === 'ko' ? '(max-width: 1190px)' : '(max-width: 1399px)');
    let lastFocused = document.activeElement;
    const rememberFocus = () => { lastFocused = document.activeElement; };
    const update = () => {
      // CSS may hide and blur a navigation link before the media change fires.
      const focused = document.activeElement === document.body ? lastFocused : document.activeElement;
      if (mobile.matches) {
        closeProjectMenu();
        if (focused?.closest('.desktop-nav')) document.getElementById('menu-toggle')?.focus({ preventScroll: true });
        return;
      }
      const menuHadFocus = focused?.id === 'menu-toggle' || document.getElementById('mobile-navigation')?.contains(focused);
      setOpen(false);
      if (menuHadFocus) {
        const target = focused?.closest('[data-theme-toggle="menu"]')
          ? document.querySelector<HTMLElement>('[data-theme-toggle="header"]')
          : document.querySelector<HTMLElement>('.desktop-nav [data-project-active="true"] > summary, .desktop-nav > a[aria-current="page"], .brand[aria-current="page"]') ?? document.querySelector<HTMLElement>('.desktop-nav > details > summary, .desktop-nav > a');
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
    const menu = document.getElementById('mobile-navigation');
    const toggle = document.getElementById('menu-toggle');
    const header = menu?.closest('.site-header');
    let frame = 0;
    let menuHadFocus = false;
    const inDisclosure = (target: EventTarget | null) => target === toggle || (target instanceof Node && menu?.contains(target));
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        // A modal above the menu owns Escape and restores focus to its originating link.
        if (event.defaultPrevented || document.querySelector('dialog[open]')) return;
        setOpen(false);
        toggle?.focus();
      } else if (event.key === 'Tab' && !event.defaultPrevented && inDisclosure(event.target)) {
        cancelAnimationFrame(frame);
        // Let native Tab pick the destination before unmounting any menu controls.
        frame = requestAnimationFrame(() => {
          if (!inDisclosure(document.activeElement)) setOpen(false);
        });
      }
    };
    const rememberPointerFocus = () => { menuHadFocus = menu?.contains(document.activeElement) ?? false; };
    const dismissOutside = (event: MouseEvent) => {
      if (event.detail === 0 || !(event.target instanceof Node) || header?.contains(event.target) || document.querySelector('dialog[open]')) return;
      // Wait for a click so scrolling and links outside the menu keep their native behavior.
      if (menuHadFocus && (document.activeElement === document.body || menu?.contains(document.activeElement))) {
        toggle?.focus({ preventScroll: true });
      }
      setOpen(false);
    };
    window.addEventListener('keydown', close);
    document.addEventListener('pointerdown', rememberPointerFocus, true);
    document.addEventListener('click', dismissOutside);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', close);
      document.removeEventListener('pointerdown', rememberPointerFocus, true);
      document.removeEventListener('click', dismissOutside);
    };
  }, [open]);
  function selectTheme(mode: ThemeMode) {
    const theme = themePreference.current?.select(mode);
    if (!theme) return;
    setThemeMode(mode);
    document.documentElement.dataset.theme = theme;
  }
  function openOtherControl() {
    setOpen(false);
    closeProjectMenu();
    setThemeCloseCount(count => count + 1);
  }
  function closeProjectMenu() {
    if (projectMenu.current) projectMenu.current.open = false;
  }
  function closeMobileGroup(event: ReactKeyboardEvent<HTMLDetailsElement>) {
    if (event.key !== 'Escape' || event.defaultPrevented || !event.currentTarget.open || document.querySelector('dialog[open]')) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.open = false;
    event.currentTarget.querySelector('summary')?.focus({ preventScroll: true });
  }
  function selectMenuPage(href: string) {
    setOpen(false);
    closeProjectMenu();
    if (pathname === href) document.getElementById('main-content')?.focus({ preventScroll: true });
  }
  return <>
    <header className="site-header"><div className={`container header-inner ${styles.inner}`}>
      <Link href="/" className="brand" aria-label="ODYSSEY 홈" aria-current={currentHref === '/' ? 'page' : undefined} onNavigate={() => selectMenuPage('/')}>
        <Image className="brand-light" src="/brand/odyssey.png" alt="ODYSSEY" width={148} height={37} priority />
        <Image className="brand-dark" src="/brand/odyssey-white.png" alt="ODYSSEY" width={148} height={37} loading="eager" />
      </Link>
      <nav className="desktop-nav" aria-label="주요 메뉴">
        <details ref={projectMenu} className={styles.projectNavigation} data-project-navigation="desktop" data-project-active={projectActive ? 'true' : undefined}
          onToggle={() => {
            if (!projectMenu.current?.open) return;
            setOpen(false);
            setThemeCloseCount(count => count + 1);
            document.querySelectorAll<HTMLDetailsElement>('details[data-language-switcher]').forEach(details => { details.open = false; });
          }}
          onBlur={event => {
            // WebKit may blur the summary without focusing a clicked child link.
            if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget) && !document.querySelector('dialog[open]')) closeProjectMenu();
          }}
          onKeyDown={event => {
            if (event.key === 'Escape' && projectMenu.current?.open) {
              event.preventDefault();
              event.stopPropagation();
              closeProjectMenu();
              projectTrigger.current?.focus({ preventScroll: true });
            }
          }}>
          <summary ref={projectTrigger}>프로젝트<ChevronDown size={12} aria-hidden="true" /></summary>
          <div className={styles.projectLinks}>{projectNavigation.map(([href, label]) => <Link key={href} href={href} onNavigate={() => selectMenuPage(href)} aria-current={currentHref === href ? 'page' : undefined}>{label}<ArrowUpRight size={16} aria-hidden="true" /></Link>)}</div>
        </details>
        {navigation.slice(1).map(([href, label]) => href === '/game'
          ? <OseyGameLink locale="ko" key={href} />
          : <Link href={href} key={href} className={href === '/academy/bitcoin' ? styles.bitcoinLink : undefined} aria-current={currentHref === href ? 'page' : undefined}>{label}</Link>)}
      </nav>
      <div className="header-tools"><LanguageSwitcher locale="ko" onOpen={openOtherControl} /><GlobalSearch onOpen={openOtherControl} /><ThemePicker mode={themeMode} onChange={selectTheme} closeSignal={`${pathname}:${themeCloseCount}`} onOpen={() => {
        setOpen(false);
        closeProjectMenu();
        document.querySelectorAll<HTMLDetailsElement>('details[data-language-switcher]').forEach(details => { details.open = false; });
      }} /><button id="menu-toggle" className="icon-button mobile-menu-toggle" disabled={!ready} onClick={() => { setOpen(!open); closeProjectMenu(); setThemeCloseCount(count => count + 1); }} aria-expanded={open} aria-controls="mobile-navigation" aria-label={open ? '메뉴 닫기' : '메뉴 열기'}><LucianIcon name="menu" size={22} state={open ? 'open' : 'closed'} /></button></div>
    </div>
    {open && <nav id="mobile-navigation" className={`mobile-navigation container ${styles.mobileNavigationEntry}`} aria-label="모바일 주요 메뉴">
      <details className={styles.mobileGroup} data-project-navigation="mobile" data-project-active={projectActive ? 'true' : undefined} onKeyDown={closeMobileGroup}>
        <summary><span>프로젝트</span>{projectActive && <span className={styles.currentProject}>{projectNavigation.find(([href]) => href === currentHref)?.[1]}</span>}<ChevronDown size={17} aria-hidden="true" /></summary>
        <div className={styles.mobileProjectLinks}>{projectNavigation.map(([href, label]) => <Link key={href} href={href} data-project-stockfi={href === '/guides/stockfi-overview' ? '' : undefined} onNavigate={() => selectMenuPage(href)} aria-current={currentHref === href ? 'page' : undefined}>{label}<ArrowRight size={17} aria-hidden="true" /></Link>)}</div>
      </details>
      {navigation.slice(1).map(([href, label]) => href === '/game'
        ? <OseyGameLink locale="ko" key={href} onNavigate={() => selectMenuPage(href)}><OseyGameLabel locale="ko" /><ArrowRight size={17} aria-hidden="true" /></OseyGameLink>
        : <Link key={href} href={href} className={href === '/academy/bitcoin' ? styles.bitcoinLink : undefined} onNavigate={() => selectMenuPage(href)} aria-current={currentHref === href ? 'page' : undefined}>{label}<ArrowRight size={17} aria-hidden="true" /></Link>)}
      <details className={`${styles.mobileGroup} ${styles.utilities}`} data-mobile-utilities onKeyDown={closeMobileGroup}>
        <summary>사이트 안내·설정<ChevronDown size={17} aria-hidden="true" /></summary>
        <div className={styles.utilityLinks}>
          <Link href="/" onNavigate={() => selectMenuPage('/')} aria-current={currentHref === '/' ? 'page' : undefined}>홈<ArrowRight size={17} aria-hidden="true" /></Link>
          <SiteHelpLibraryLink data-menu-help-library onNavigate={() => selectMenuPage('/support#site-help-videos')}>사이트 이용 영상<ArrowRight size={17} aria-hidden="true" /></SiteHelpLibraryLink>
          <Link className={styles.secondary} href="/dashboard" onNavigate={() => selectMenuPage('/dashboard')} aria-current={currentHref === '/dashboard' ? 'page' : undefined}>대시보드 미리보기 · DEMO<ArrowRight size={17} aria-hidden="true" /></Link>
          <ThemePicker placement="menu" mode={themeMode} onChange={selectTheme} />
        </div>
      </details>
    </nav>}
    </header>
  </>;
}
