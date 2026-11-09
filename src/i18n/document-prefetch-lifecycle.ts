/** Pause speculative Link work only while its owning document is departing. */
export function createDocumentPrefetchLifecycle(target: EventTarget, flush: (publish: () => void) => void) {
  const listeners = new Set<() => void>();
  let departing = false;
  let hidden = false;
  const publish = (next: boolean, synchronous = false) => {
    if (departing === next) return;
    departing = next;
    // Next Link cancels its prefetch task when prefetch changes to false.
    // Commit that ref cleanup before WebKit cancels the in-flight requests:
    // their rejected promises can otherwise resume the prefetch queue.
    const notify = () => { for (const listener of listeners) listener(); };
    if (synchronous) flush(notify);
    else notify();
  };
  const beforeUnload = () => publish(true, true);
  const pageHide = () => { hidden = true; publish(true); };
  const pageShow = () => { hidden = false; publish(false); };
  // A beforeunload prompt may be cancelled without firing pageshow. The first
  // subsequent interaction resumes normal speculation in the retained page.
  const resume = () => { if (!hidden) publish(false); };
  const events = [
    ['beforeunload', beforeUnload], ['pagehide', pageHide], ['pageshow', pageShow],
    ['pointerdown', resume], ['keydown', resume], ['focus', (event: Event) => { if (event.target === target) resume(); }],
  ] as const;
  return {
    getSnapshot: () => departing,
    subscribe(listener: () => void) {
      if (listeners.size === 0) for (const [name, callback] of events) target.addEventListener(name, callback, { capture: true });
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) for (const [name, callback] of events) target.removeEventListener(name, callback, { capture: true });
      };
    },
  };
}
