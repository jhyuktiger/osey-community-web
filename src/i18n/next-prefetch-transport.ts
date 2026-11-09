import { createDocumentPrefetchLifecycle } from './document-prefetch-lifecycle.ts';

const departureMessage = 'OSEY router prefetch cancelled on document departure';
const abortError = (message = departureMessage) => new DOMException(message, 'AbortError');

function hasPrefetchHeader(headers: HeadersInit | undefined): boolean {
  if (!headers) return false;
  const prefetchName = (name: string) => ['next-router-prefetch', 'next-router-segment-prefetch'].includes(name.toLowerCase());
  if (headers instanceof Headers) return headers.has('Next-Router-Prefetch') || headers.has('Next-Router-Segment-Prefetch');
  if (Array.isArray(headers)) return headers.some(([name]) => prefetchName(name));
  return Object.keys(headers).some(prefetchName);
}

/** Own only Next's speculative reads; navigation and mutations retain native semantics. */
export function createPrefetchTransport(target: EventTarget, nativeFetch: typeof globalThis.fetch) {
  const lifecycle = createDocumentPrefetchLifecycle(target, notify => notify());
  const active = new Set<AbortController>();
  let disposed = false;
  const abortActive = (reason: DOMException) => { for (const controller of [...active]) controller.abort(reason); };
  const unsubscribe = lifecycle.subscribe(() => { if (lifecycle.getSnapshot()) abortActive(abortError()); });

  function fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const request = input instanceof Request ? input : null;
    const method = (init?.method ?? request?.method ?? 'GET').toUpperCase();
    const headers = init?.headers ?? request?.headers;
    if (method !== 'HEAD' && (method !== 'GET' || !hasPrefetchHeader(headers))) return nativeFetch(input, init);

    const caller = init?.signal === undefined ? request?.signal : init.signal;
    if (disposed || lifecycle.getSnapshot()) return Promise.reject(abortError());
    // Caller-owned requests must retain their native signal and unread-body
    // lifetime, without even a clone observer. Only the entry guard applies.
    // The pinned Next static prefetches omit caller signals and remain owned.
    if (caller) return nativeFetch(input, init);

    const controller = new AbortController();
    const signal = controller.signal;
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      active.delete(controller);
      signal.removeEventListener('abort', finish);
      if (signal.aborted && reader) {
        // Only our observation branch is cancelled. The original response body
        // still receives the native fetch abort/error and remains caller-owned.
        void reader.cancel(signal.reason).catch(() => {});
      }
    };
    active.add(controller);
    signal.addEventListener('abort', finish, { once: true });

    const observeBody = async (response: Response) => {
      if (finished) return;
      try {
        if (!response.body) return;
        reader = response.clone().body!.getReader();
        while (!(await reader.read()).done) { /* Drain without retaining chunks. */ }
      } catch { /* Only the independent observer settles here; caller errors remain native. */ }
      finally {
        try { reader?.releaseLock(); } catch { /* An aborted observation may still have a pending read. */ }
        finish();
      }
    };
    try {
      const promise = nativeFetch(input, { ...init, signal });
      // Keep the original promise and Response. Header resolution alone does
      // not release ownership: the clone observes EOF or a body abort/error.
      void promise.then(response => { void observeBody(response); }, finish);
      return promise;
    } catch (error) {
      finish();
      throw error;
    }
  }

  return {
    fetch,
    dispose() {
      if (disposed) return;
      disposed = true;
      unsubscribe();
      abortActive(abortError('OSEY router prefetch transport disposed'));
    },
  };
}

// Register before the router's first speculative request; never replace window.fetch.
const browserTransport = typeof window === 'undefined' ? null : createPrefetchTransport(window, (input, init) => globalThis.fetch(input, init));
export function fetchWithDocumentLifecycle(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  return browserTransport ? browserTransport.fetch(input, init) : globalThis.fetch(input, init);
}
