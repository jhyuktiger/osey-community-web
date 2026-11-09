type UrlWriterEnvironment = {
  current: () => string;
  replace: (url: string) => void;
  setTimer: (run: () => void, delay: number) => number;
  clearTimer: (id: number) => void;
  applied: (url: string) => void;
};

const pathname = (value: string) => value.split(/[?#]/, 1)[0];

/** Editing/IME keystrokes retain the debounce; genuine activation may read URLs. */
export function shouldFlushCatalogKey(event: {
  key: string; editing: boolean; isComposing?: boolean; keyCode?: number;
  metaKey?: boolean; ctrlKey?: boolean; altKey?: boolean;
}): boolean {
  if (event.isComposing || event.keyCode === 229) return false;
  if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'k') return true;
  return !event.editing && (event.key === 'Enter' || event.key === ' ');
}

/** Input/results stay immediate; only the optional browser URL write waits. */
export function createCatalogUrlWriter(environment: UrlWriterEnvironment) {
  const sourcePath = pathname(environment.current());
  let pending: { source: string; target: string } | null = null;
  let timer: number | null = null;
  function cancel() {
    if (timer !== null) environment.clearTimer(timer);
    timer = null;
    pending = null;
  }
  function flush() {
    const entry = pending;
    cancel();
    // A timer from an old result list must never rewrite a genuine navigation.
    if (!entry || environment.current() !== entry.source) return;
    try { environment.replace(entry.target); }
    catch { return; } // Browser History limits must not remove the search UI.
    environment.applied(entry.target);
  }
  function schedule(target: string) {
    cancel();
    const current = environment.current();
    if (pathname(current) !== sourcePath || pathname(target) !== sourcePath) return;
    if (current === target) { environment.applied(current); return; }
    pending = { source: current, target };
    timer = environment.setTimer(flush, 300);
  }
  return { schedule, flush, cancel };
}
