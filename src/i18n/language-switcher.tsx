'use client';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Globe2, Check } from 'lucide-react';
import { LOCALES, localeNames, localeShort, languageLabels, languageHref, type SiteLocale } from './locales';
import styles from './language-switcher.module.css';

export function LanguageSwitcher({locale, mobile=false}:{locale:SiteLocale;mobile?:boolean}){
 const pathname=usePathname();const [current,setCurrent]=useState(pathname);const details=useRef<HTMLDetailsElement>(null);
 useEffect(()=>{const update=()=>setCurrent(location.pathname+location.search+location.hash);update();window.addEventListener('hashchange',update);window.addEventListener('popstate',update);return()=>{window.removeEventListener('hashchange',update);window.removeEventListener('popstate',update);};},[pathname]);
 useEffect(()=>{
  const dismiss=(event:PointerEvent)=>{if(!details.current?.contains(event.target as Node)&&details.current)details.current.open=false;};
  document.addEventListener('pointerdown',dismiss);return()=>document.removeEventListener('pointerdown',dismiss);
 },[]);
 const refresh=()=>setCurrent(location.pathname+location.search+location.hash);
 const links=<nav aria-label={languageLabels[locale]} className={styles.options}>{LOCALES.map(language=><a key={language} href={languageHref(current,language)} hrefLang={language} lang={language} onClick={event=>{event.currentTarget.href=languageHref(location.pathname+location.search+location.hash,language);}} onContextMenu={event=>{event.currentTarget.href=languageHref(location.pathname+location.search+location.hash,language);}} aria-current={language===locale?'true':undefined}><span>{localeNames[language]}</span>{language===locale&&<Check size={14} aria-hidden="true"/>}</a>)}</nav>;
 if(mobile)return <div className={styles.mobile}><p><Globe2 size={16} aria-hidden="true"/>{languageLabels[locale]}</p>{links}</div>;
 return <details data-language-switcher ref={details} onToggle={()=>{if(details.current?.open)refresh();}} className={styles.desktop} onKeyDown={event=>{if(event.key==='Escape'&&details.current?.open){event.stopPropagation();details.current.open=false;details.current.querySelector('summary')?.focus();}}}><summary aria-label={languageLabels[locale]}><Globe2 size={17} aria-hidden="true"/><span>{localeShort[locale]}</span></summary>{links}</details>;
}

export function NoScriptLanguages({locale}:{locale:SiteLocale}){
 const pathname=usePathname();
 return <noscript><nav className={styles.fallback} aria-label={languageLabels[locale]}>{LOCALES.map(language=><a key={language} href={languageHref(pathname,language)} hrefLang={language} lang={language} aria-current={locale===language?'true':undefined}>{localeNames[language]}</a>)}</nav></noscript>;
}
