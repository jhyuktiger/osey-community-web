'use client';
import { useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react';
import './selection-highlight.css';

export function SelectionHighlight({ container, value, selector = '[aria-pressed="true"]' }: { container: RefObject<HTMLElement | null>; value: string | number; selector?: string }) {
  const [position, setPosition] = useState<CSSProperties>();
  useLayoutEffect(() => {
    const parent = container.current;
    if (!parent) return;
    const update = () => {
      const selected = parent.querySelector<HTMLElement>(selector);
      if (!selected) { setPosition(undefined); return; }
      const group = parent.getBoundingClientRect();
      const rect = selected.getBoundingClientRect();
      setPosition({ width: rect.width, height: rect.height, transform: `translate(${rect.left - group.left + parent.scrollLeft - parent.clientLeft}px, ${rect.top - group.top + parent.scrollTop - parent.clientTop}px)` });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(parent);
    parent.querySelectorAll<HTMLElement>('button, label').forEach(element => observer.observe(element));
    return () => observer.disconnect();
  }, [container, value, selector]);
  return <span className="selection-highlight" data-ready={Boolean(position)} style={position} aria-hidden="true" />;
}
