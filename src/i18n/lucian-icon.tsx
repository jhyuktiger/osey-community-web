'use client';

import { Bookmark, BookOpen, Check, Copy, Menu, Moon, Sun, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import './lucian-icon.css';

type LucianIconName = 'sun' | 'moon' | 'bookmark' | 'copy' | 'menu' | 'book';

export interface LucianIconProps {
  name: LucianIconName;
  state?: string;
  size?: number;
  className?: string;
  animate?: 'hover' | 'click' | 'none';
}

// Each upstream module registers a browser custom element at import time.
// Keep these imports inside the effect so prerendering never evaluates them.
const loadIcon = {
  sun: () => import('@/vendor/lucian-icons/sun.js'),
  moon: () => import('@/vendor/lucian-icons/moon.js'),
  bookmark: () => import('@/vendor/lucian-icons/bookmark.js'),
  copy: () => import('@/vendor/lucian-icons/copy.js'),
  menu: () => import('@/vendor/lucian-icons/menu.js'),
  book: () => import('@/vendor/lucian-icons/book.js'),
};

function reflectAttributes(icon: HTMLElement, state: string | undefined, size: number, animate: 'hover' | 'click' | 'none') {
  // React 19 assigns existing custom-element properties. Upstream's state is
  // read-only, and animate is a native method, so always use native attributes.
  icon.setAttribute('animate', animate);
  icon.setAttribute('size', String(size));
  if (state === undefined) icon.removeAttribute('state');
  else icon.setAttribute('state', state);
}

export function LucianIcon({ name, state, size = 24, className, animate = 'none' }: LucianIconProps) {
  const [readyName, setReadyName] = useState<LucianIconName | null>(null);
  const host = useRef<HTMLSpanElement | null>(null);
  const element = useRef<HTMLElement | null>(null);
  const ready = readyName === name;
  const pixels = Number.isFinite(size) ? Math.min(512, Math.max(8, size)) : 24;
  const latest = useRef({ state, pixels, animate });

  useLayoutEffect(() => {
    latest.current = { state, pixels, animate };
    const icon = element.current;
    if (icon?.localName === `lucian-${name}`) reflectAttributes(icon, state, pixels, animate);
  }, [name, state, pixels, animate]);

  useEffect(() => {
    if (!window.customElements) return;
    let active = true;
    void loadIcon[name]().then(() => {
      if (!active || !host.current || !customElements.get(`lucian-${name}`)) return;
      const icon = document.createElement(`lucian-${name}`);
      icon.className = 'lucian-icon__glyph';
      icon.setAttribute('aria-hidden', 'true');
      icon.setAttribute('tone', 'line');
      icon.setAttribute('weight', '1.75');
      // Set the real state before connection so restored selections start in
      // their settled pose, with no initial or idle animation.
      reflectAttributes(icon, latest.current.state, latest.current.pixels, latest.current.animate);
      host.current.replaceChildren(icon);
      element.current = icon;
      setReadyName(name);
    }).catch(() => {
      // A failed optional chunk keeps the existing, accessible button usable.
    });
    return () => {
      active = false;
      element.current?.remove();
      element.current = null;
      setReadyName(null);
    };
  }, [name]);

  const Fallback = name === 'sun' ? Sun : name === 'moon' ? Moon
    : name === 'bookmark' ? Bookmark : name === 'copy' ? state === 'copied' ? Check : Copy
    : name === 'menu' ? state === 'open' ? X : Menu : BookOpen;

  return <span
    className={`lucian-icon${className ? ` ${className}` : ''}`}
    style={{ '--lucian-icon-size': `${pixels}px` } as CSSProperties}
    data-lucian-icon={name}
    data-icon-ready={ready}
    data-icon-state={state}
    aria-hidden="true"
  >
    <Fallback className="lucian-icon__glyph lucian-icon__fallback" size={pixels} strokeWidth={1.75} fill={name === 'bookmark' && state === 'on' ? 'currentColor' : 'none'} aria-hidden="true" />
    <span className="lucian-icon__native" ref={host} />
  </span>;
}
