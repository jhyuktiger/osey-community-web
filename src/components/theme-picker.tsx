'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronDown, Monitor } from 'lucide-react';
import { LucianIcon } from '@/i18n/lucian-icon';
import type { ThemeMode } from '@/lib/theme-preference';
import styles from './theme-picker.module.css';

const options = [['system', '기기 설정'], ['light', '라이트'], ['dark', '다크']] as const;

function ModeIcon({ mode }: { mode: ThemeMode }) {
  return mode === 'system' ? <Monitor size={18} aria-hidden="true" /> : <LucianIcon name={mode === 'dark' ? 'moon' : 'sun'} size={18} />;
}

type Props = {
  mode: ThemeMode;
  onChange: (mode: ThemeMode) => void;
  placement?: 'header' | 'menu';
  closeSignal?: string;
  onOpen?: () => void;
};

export function ThemePicker({ mode, onChange, placement = 'header', closeSignal, onOpen }: Props) {
  const id = useId();
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const openingIndex = useRef(0);

  useEffect(() => { setReady(true); }, []);
  useEffect(() => { setOpen(false); }, [closeSignal]);
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => items.current[openingIndex.current]?.focus({ preventScroll: true }));
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    const compact = window.matchMedia('(max-width: 760px)');
    const resized = () => { if (compact.matches) setOpen(false); };
    document.addEventListener('pointerdown', outside);
    compact.addEventListener('change', resized);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('pointerdown', outside);
      compact.removeEventListener('change', resized);
    };
  }, [open]);

  function show(index = options.findIndex(([value]) => value === mode)) {
    openingIndex.current = index;
    onOpen?.();
    setOpen(true);
  }
  function dismiss(returnFocus: boolean) {
    setOpen(false);
    if (returnFocus) trigger.current?.focus({ preventScroll: true });
  }
  function menuKey(event: KeyboardEvent<HTMLDivElement>) {
    const current = items.current.findIndex(item => item === document.activeElement);
    let next: number | undefined;
    if (event.key === 'ArrowDown') next = (current + 1) % options.length;
    if (event.key === 'ArrowUp') next = (current + options.length - 1) % options.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = options.length - 1;
    if (next !== undefined) {
      event.preventDefault();
      items.current[next]?.focus({ preventScroll: true });
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      dismiss(true);
    } else if (event.key === 'Tab') {
      // Keep the browser's forward tab order; Shift+Tab returns to the trigger.
      if (event.shiftKey) event.preventDefault();
      dismiss(true);
    }
  }

  if (placement === 'menu') return <fieldset className={styles.mobile} disabled={!ready} data-theme-picker="menu" data-theme-toggle="menu" data-theme-mode={mode}>
    <legend>화면 모드</legend>
    <div className={styles.choices}>{options.map(([value, label]) => <label className={styles.choice} key={value}>
      <input type="radio" name={id} value={value} data-theme-value={value} checked={mode === value} onChange={() => onChange(value)} />
      <span><ModeIcon mode={value} /><span>{label}</span></span>
    </label>)}</div>
  </fieldset>;

  return <div className={styles.header} data-theme-picker="header" ref={root} onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }}>
    <button ref={trigger} type="button" className={`icon-button ${styles.trigger}`} disabled={!ready} data-theme-toggle="header" data-theme-mode={mode}
      aria-label="화면 모드" aria-describedby={`${id}-current`} title="화면 모드" aria-haspopup="menu" aria-expanded={open} aria-controls={`${id}-menu`}
      onClick={() => open ? dismiss(false) : show()} onKeyDown={event => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          show(event.key === 'ArrowDown' ? 0 : options.length - 1);
        }
      }}>
      <ModeIcon mode={mode} /><ChevronDown size={10} aria-hidden="true" />
    </button>
    <span id={`${id}-current`} className="sr-only">{options.find(([value]) => value === mode)?.[1]}</span>
    {open && <div id={`${id}-menu`} className={styles.popup} role="menu" aria-label="화면 모드" onKeyDown={menuKey}>
      {options.map(([value, label], index) => <button key={value} ref={element => { items.current[index] = element; }} type="button" role="menuitemradio" aria-checked={mode === value} tabIndex={-1} data-theme-value={value}
        className={styles.option} onClick={() => { onChange(value); dismiss(true); }}>
        <ModeIcon mode={value} /><span>{label}</span>{mode === value ? <Check size={16} aria-hidden="true" /> : <span aria-hidden="true" />}
      </button>)}
    </div>}
  </div>;
}
