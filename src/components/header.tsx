'use client';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Menu, X, Moon, Sun, ArrowUpRight } from 'lucide-react';
import { GlobalSearch } from './global-search';

const navigation = [['/', '홈'], ['/about', '프로젝트'], ['/nodes', '노드'], ['/staking', '스테이킹'], ['/academy', 'OSEY Academy'], ['/support', '도움말·자료']] as const;
export function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const previousPath = useRef(pathname);
  useEffect(() => { setDark(document.documentElement.dataset.theme === 'dark'); }, []);
  useEffect(() => {
    setOpen(false);
    if (previousPath.current !== pathname) document.getElementById('main-content')?.focus({ preventScroll: true });
    previousPath.current = pathname;
  }, [pathname]);
  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 1190px)');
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
        const target = document.querySelector<HTMLElement>('.desktop-nav a[aria-current="page"]') ?? document.querySelector<HTMLElement>('.desktop-nav a');
        target?.focus({ preventScroll: true });
      }
    };
    update();
    document.addEventListener('focusin', rememberFocus);
    mobile.addEventListener('change', update);
    return () => {
      document.removeEventListener('focusin', rememberFocus);
      mobile.removeEventListener('change', update);
    };
  }, []);
  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); document.getElementById('menu-toggle')?.focus(); } };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open]);
  function toggleTheme() {
    const value = !dark;
    setDark(value);
    document.documentElement.dataset.theme = value ? 'dark' : 'light';
    try { localStorage.setItem('odyssey-concept-theme', value ? 'dark' : 'light'); } catch { /* Storage is optional. */ }
  }
  function isCurrentSection(href: string) {
    if (href === '/' && pathname === '/share/osey') return true;
    return pathname === href || href !== '/' && pathname.startsWith(`${href}/`);
  }
  function selectMenuPage(href: string) {
    setOpen(false);
    if (pathname === href) document.getElementById('main-content')?.focus({ preventScroll: true });
  }
  return <>
    <div className="proofbar"><div className="container"><span>ODYSSEY <span className="proof-x">×</span> OSEY <span className="proof-descriptor">COMMUNITY PLATFORM</span></span><span>로컬 미리보기 · 안내 및 데모</span></div></div>
    <header className="site-header"><div className="container header-inner">
      <Link href="/" className="brand" aria-label="ODYSSEY 홈">
        <Image className="brand-light" src="/brand/odyssey.png" alt="ODYSSEY" width={148} height={37} priority />
        <Image className="brand-dark" src="/brand/odyssey-white.png" alt="ODYSSEY" width={148} height={37} loading="eager" />
      </Link>
      <nav className="desktop-nav" aria-label="주요 메뉴">{navigation.map(([href, label]) => <Link href={href} key={href} aria-current={isCurrentSection(href) ? 'page' : undefined}>{label}</Link>)}</nav>
      <div className="header-tools"><GlobalSearch onOpen={() => setOpen(false)} /><button className="icon-button" onClick={toggleTheme} aria-label={dark ? '라이트 모드로 전환' : '다크 모드로 전환'}>{dark ? <Sun size={19} /> : <Moon size={19} />}</button><Link className="dashboard-link" href="/dashboard" aria-current={isCurrentSection('/dashboard') ? 'page' : undefined}>대시보드 미리보기 <span className="demo-small">DEMO</span><ArrowUpRight size={15} aria-hidden="true" /></Link><button id="menu-toggle" className="icon-button mobile-menu-toggle" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="mobile-navigation" aria-label={open ? '메뉴 닫기' : '메뉴 열기'}>{open ? <X size={22} /> : <Menu size={22} />}</button></div>
    </div>
    {open && <nav id="mobile-navigation" className="mobile-navigation container" aria-label="모바일 주요 메뉴">{navigation.map(([href, label]) => <Link key={href} href={href} onNavigate={() => selectMenuPage(href)} aria-current={isCurrentSection(href) ? 'page' : undefined}>{label}<ArrowUpRight size={18} aria-hidden="true" /></Link>)}<Link href="/guides" onNavigate={() => selectMenuPage('/guides')} aria-current={isCurrentSection('/guides') ? 'page' : undefined}>전체 가이드<ArrowUpRight size={18} aria-hidden="true" /></Link><Link href="/dashboard" onNavigate={() => selectMenuPage('/dashboard')} aria-current={isCurrentSection('/dashboard') ? 'page' : undefined}>대시보드 미리보기 · DEMO<ArrowUpRight size={18} aria-hidden="true" /></Link></nav>}
    </header>
  </>;
}
