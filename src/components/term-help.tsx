'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { glossary, type GlossaryTerm } from '@/data/glossary';
import styles from './term-help.module.css';

/** A small enhancement; the server-rendered native disclosure works without JavaScript. */
export function TermHelp({ terms }: { terms: readonly GlossaryTerm[] }) {
  const id = useId();
  const group = useRef<HTMLDivElement>(null);
  const triggers = useRef<Partial<Record<GlossaryTerm, HTMLButtonElement | null>>>({});
  const [enhanced, setEnhanced] = useState(false);
  const [open, setOpen] = useState<GlossaryTerm | null>(null);
  const definitionId = `${id}-definition`;

  useEffect(() => { setEnhanced(true); }, []);

  useEffect(() => {
    if (!open) return;
    const activeTerm = open;
    function outside(event: Event) {
      if (event.target instanceof Node && !group.current?.contains(event.target)) setOpen(null);
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      setOpen(null);
      if (group.current?.contains(document.activeElement)) {
        event.preventDefault();
        triggers.current[activeTerm]?.focus({ preventScroll: true });
      }
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  function close() {
    if (!open) return;
    triggers.current[open]?.focus({ preventScroll: true });
    setOpen(null);
  }

  return <div ref={group} className={styles.group} data-term-help-group="" data-enhanced={enhanced}>
    <div className={styles.controls} role="group" aria-label="용어 도움말">
      <span className={styles.label}>용어 도움말</span>
      {terms.map(key => <button
        key={key}
        ref={element => { triggers.current[key] = element; }}
        id={`${id}-${key}`}
        type="button"
        className={styles.trigger}
        aria-label={`${glossary[key].term} 뜻 보기`}
        aria-expanded={open === key}
        aria-controls={definitionId}
        onClick={() => setOpen(current => current === key ? null : key)}
      >{glossary[key].term}<span aria-hidden="true"> 뜻</span></button>)}
    </div>
    <div
      id={definitionId}
      className={styles.definition}
      data-term-definition=""
      role="region"
      aria-labelledby={open ? `${id}-${open}` : undefined}
      hidden={!enhanced || !open}
    >{open && <>
      <p><strong>{glossary[open].term}</strong> {glossary[open].definition}</p>
      <button className={styles.close} type="button" aria-label={`${glossary[open].term} 설명 닫기`} onClick={close}>닫기</button>
    </>}</div>
    <details className={styles.fallback}>
      <summary>{terms.map(key => glossary[key].term).join(' · ')} 용어 설명</summary>
      <dl>{terms.map(key => <div key={key}><dt>{glossary[key].term}</dt><dd>{glossary[key].definition}</dd></div>)}</dl>
    </details>
  </div>;
}
