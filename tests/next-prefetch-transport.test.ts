import assert from 'node:assert/strict';
import test from 'node:test';

import { createPrefetchTransport as create } from '../src/i18n/next-prefetch-transport.ts';

const url = 'https://osey.app/start/__next._tree.txt';
const prefetch = { headers: { RSC: '1', 'Next-Router-Prefetch': '1' } };
const departureMessage = 'OSEY router prefetch cancelled on document departure';
const settle = () => new Promise<void>(resolve => setImmediate(resolve));

class TrackedTarget extends EventTarget {
  active = new Set<EventListenerOrEventListenerObject>();
  override addEventListener(type: string, callback: EventListenerOrEventListenerObject | null, options?: AddEventListenerOptions | boolean) {
    if (callback) this.active.add(callback);
    super.addEventListener(type, callback, options);
  }
  override removeEventListener(type: string, callback: EventListenerOrEventListenerObject | null, options?: EventListenerOptions | boolean) {
    if (callback) this.active.delete(callback);
    super.removeEventListener(type, callback, options);
  }
}

test('HEAD200 cannot start its late RSC continuation after document departure', async () => {
  const target = new EventTarget();
  const response = new Response(null, { status: 200 });
  let nativeCalls = 0;
  const transport = create(target, (() => { nativeCalls++; return Promise.resolve(response); }) as typeof fetch);
  try {
    assert.equal(await transport.fetch('https://osey.app/start', { method: 'HEAD' }), response);
    target.dispatchEvent(new Event('beforeunload'));
    await assert.rejects(transport.fetch(url, prefetch), (error: unknown) => error instanceof DOMException && error.name === 'AbortError' && error.message === departureMessage);
    assert.equal(nativeCalls, 1, 'the late RSC attempt never reaches native fetch');
  } finally { transport.dispose(); }
});

test('navigation GET, ordinary GET and POST keep the exact native promise, input and options even during departure', () => {
  const target = new EventTarget();
  const promise = Promise.resolve(new Response(null));
  const calls: [RequestInfo | URL, RequestInit | undefined][] = [];
  const transport = create(target, ((input, init) => { calls.push([input, init]); return promise; }) as typeof fetch);
  try {
    target.dispatchEvent(new Event('beforeunload'));
    for (const init of [undefined, { headers: { RSC: '1' }, priority: 'auto' as const, credentials: 'same-origin' as const }, { method: 'POST', headers: prefetch.headers, body: 'action' }]) {
      const input = new URL(url);
      assert.equal(transport.fetch(input, init), promise);
      assert.equal(calls.at(-1)![0], input);
      assert.equal(calls.at(-1)![1], init);
    }
    const input = new Request(url, prefetch);
    const override = { headers: { RSC: '1' } };
    assert.equal(transport.fetch(input, override), promise, 'init headers replace Request headers instead of merging a stale prefetch marker');
    assert.equal(calls.at(-1)![1], override);
  } finally { transport.dispose(); }
});

test('HEAD and each supported prefetch header shape are managed without changing request metadata or Response identity', async () => {
  const fixtures: [RequestInfo | URL, RequestInit | undefined][] = [
    [url, { method: 'head', credentials: 'include' }],
    [url, { headers: { 'NEXT-ROUTER-PREFETCH': '1', RSC: '1' }, priority: 'low', credentials: 'same-origin', cache: 'force-cache', redirect: 'manual' }],
    [url, { headers: new Headers({ 'Next-Router-Segment-Prefetch': '/_tree' }) }],
    [url, { headers: [['nExT-rOuTeR-pReFeTcH', '1']] }],
    [new Request(url, { headers: { 'Next-Router-Segment-Prefetch': '/_tree' } }), { signal: null }],
    [new Request(url, { method: 'HEAD' }), { signal: null }],
  ];
  for (const [input, init] of fixtures) {
    const target = new EventTarget();
    const response = new Response(null);
    let actualInput: RequestInfo | URL | undefined, actual: RequestInit | undefined;
    const transport = create(target, ((value, options) => { actualInput = value; actual = options; return Promise.resolve(response); }) as typeof fetch);
    try {
      assert.equal(await transport.fetch(input, init), response);
      assert.equal(actualInput, input);
      assert.ok(actual?.signal instanceof AbortSignal);
      if (init) for (const key of Object.keys(init) as (keyof RequestInit)[]) if (key !== 'signal') assert.equal(actual![key], init[key], `preserve ${key}`);
      target.dispatchEvent(new Event('beforeunload'));
      assert.equal(actual!.signal!.aborted, false, 'a bodyless completed response no longer belongs to the departing document');
      await assert.rejects(transport.fetch(input, init), { name: 'AbortError' });
    } finally { transport.dispose(); }
  }
});

test('all caller-signal speculative requests retain exact native promise/options and no body observation, including pre-aborted Requests', async () => {
  const reason = new DOMException('native caller cancellation', 'AbortError');
  for (const requestInput of [false, true]) for (const preAborted of [false, true]) {
    const target = new EventTarget(); const caller = new AbortController();
    if (preAborted) caller.abort(reason);
    const input = requestInput ? new Request(url, { headers: prefetch.headers, signal: caller.signal }) : url;
    const init = requestInput ? undefined : { ...prefetch, signal: caller.signal };
    const response = new Response('caller payload'); let clones = 0;
    const nativeClone = response.clone.bind(response);
    response.clone = () => { clones++; return nativeClone(); };
    const promise = preAborted ? Promise.reject(reason) : Promise.resolve(response);
    const calls: [RequestInfo | URL, RequestInit | undefined][] = [];
    const transport = create(target, ((value, options) => { calls.push([value, options]); return promise; }) as typeof fetch);
    try {
      const result = transport.fetch(input, init);
      assert.equal(result, promise, 'even a pre-aborted caller keeps the native promise');
      assert.equal(calls.at(-1)![0], input);
      assert.equal(calls.at(-1)![1], init, 'caller options and effective Request signal are untouched');
      if (preAborted) await assert.rejects(result, error => error === reason);
      else assert.equal(await result, response);
      await settle();
      assert.equal(clones, 0, 'caller response bodies are wholly native and never cloned by the transport');
      target.dispatchEvent(new Event('beforeunload'));
      assert.equal(caller.signal.aborted, preAborted, 'document departure does not take over the caller controller');
      await assert.rejects(transport.fetch(input, init), { name: 'AbortError' });
      assert.equal(calls.length, 1, 'the departure entry guard still blocks a new speculative request');
    } finally { transport.dispose(); }
  }
});

test('a resolved Response keeps its controller until pending body completion and preserves the original body error', async () => {
  const target = new EventTarget();
  let body!: ReadableStreamDefaultController<Uint8Array>, signal!: AbortSignal;
  const response = new Response(new ReadableStream<Uint8Array>({ start(controller) { body = controller; } }));
  const promise = Promise.resolve(response);
  const transport = create(target, ((_input, init) => {
    signal = init!.signal!;
    signal.addEventListener('abort', () => body.error(signal.reason), { once: true });
    return promise;
  }) as typeof fetch);
  try {
    assert.equal(transport.fetch(url, prefetch), promise, 'observing the body does not replace the native fetch promise');
    assert.equal(await promise, response, 'the original Response reaches the caller');
    assert.equal(signal.aborted, false);
    const reading = response.text();
    target.dispatchEvent(new Event('beforeunload'));
    assert.equal(signal.aborted, true, 'departure aborts the request after headers while its body is pending');
    await assert.rejects(reading, error => error === signal.reason);
    await settle();
  } finally { transport.dispose(); }
});

test('clone EOF ends owned no-caller lifetime without consuming the original response body', async () => {
  const target = new EventTarget(); let signal!: AbortSignal;
  const response = new Response(new ReadableStream<Uint8Array>({ start(controller) { controller.enqueue(new TextEncoder().encode('original payload')); controller.close(); } }));
  const transport = create(target, ((_input, init) => { signal = init!.signal!; return Promise.resolve(response); }) as typeof fetch);
  try {
    assert.equal(await transport.fetch(url, prefetch), response);
    assert.equal(await response.clone().text(), 'original payload');
    await settle();
    assert.equal(response.bodyUsed, false, 'the transport never consumes the caller branch');
    target.dispatchEvent(new Event('beforeunload'));
    assert.equal(signal.aborted, false, 'completed speculative observation releases document ownership');
    assert.equal(await response.text(), 'original payload');
  } finally { transport.dispose(); }
});

test('observer failure cleans up while original fetch rejection and Response errors remain unchanged', async () => {
  const target = new EventTarget(); const response = new Response('caller still reads');
  response.clone = () => { throw new Error('clone observation unavailable'); };
  let signal!: AbortSignal;
  const transport = create(target, ((_input, init) => { signal = init!.signal!; return Promise.resolve(response); }) as typeof fetch);
  try {
    assert.equal(await transport.fetch(url, prefetch), response);
    await settle();
    target.dispatchEvent(new Event('beforeunload')); assert.equal(signal.aborted, false);
    assert.equal(await response.text(), 'caller still reads');
  } finally { transport.dispose(); }
  const reason = new TypeError('original network failure'); const pending = Promise.reject(reason);
  const failed = create(new EventTarget(), (() => pending) as typeof fetch);
  try { assert.equal(failed.fetch(url, prefetch), pending); await assert.rejects(pending, error => error === reason); }
  finally { failed.dispose(); }
});

test('canceled departure and pageshow resume fresh controllers while hidden input stays blocked and dispose releases listeners', async () => {
  const target = new TrackedTarget(); const signals: AbortSignal[] = [];
  const transport = create(target, ((_input, init) => { signals.push(init!.signal!); return Promise.resolve(new Response(null)); }) as typeof fetch);
  assert.ok(target.active.size > 0, 'lifecycle is eager before the first request');
  target.dispatchEvent(new Event('beforeunload'));
  await assert.rejects(transport.fetch(url, prefetch), { name: 'AbortError' });
  for (const event of ['pointerdown', 'keydown', 'focus']) {
    target.dispatchEvent(new Event(event));
    assert.equal((await transport.fetch(url, prefetch)).status, 200);
    assert.equal(signals.at(-1)!.aborted, false);
    target.dispatchEvent(new Event('beforeunload'));
  }
  target.dispatchEvent(new Event('pagehide')); target.dispatchEvent(new Event('pointerdown'));
  await assert.rejects(transport.fetch(url, prefetch), { name: 'AbortError' });
  target.dispatchEvent(new Event('pageshow'));
  assert.equal((await transport.fetch(url, prefetch)).status, 200);
  transport.dispose(); transport.dispose();
  assert.equal(target.active.size, 0);
  await assert.rejects(transport.fetch(url, prefetch), { name: 'AbortError' });
});

test('dispose aborts a pending owned request and releases lifecycle listeners', async () => {
  const target = new TrackedTarget(); let signal!: AbortSignal;
  const transport = create(target, ((_input, init) => new Promise((_resolve, reject) => {
    signal = init!.signal!; signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  })) as typeof fetch);
  const pending = transport.fetch(url, prefetch);
  transport.dispose();
  assert.equal(signal.aborted, true);
  await assert.rejects(pending, { name: 'AbortError' });
  assert.equal(target.active.size, 0);
});

test('ownership needs no AbortSignal.any: callers remain native while no-caller prefetches still abort', async () => {
  const originalAny = Object.getOwnPropertyDescriptor(AbortSignal, 'any')!;
  Object.defineProperty(AbortSignal, 'any', { configurable: true, value: undefined });
  const target = new EventTarget(); const caller = new AbortController(); const promise = Promise.resolve(new Response(null));
  const calls: [RequestInfo | URL, RequestInit | undefined][] = [];
  const transport = create(target, ((input, init) => { calls.push([input, init]); return promise; }) as typeof fetch);
  try {
    const init = { ...prefetch, signal: caller.signal };
    assert.equal(transport.fetch(url, init), promise);
    assert.equal(calls.at(-1)![1], init, 'fallback preserves the caller native signal and all options');
    const request = new Request(url, { ...prefetch, signal: caller.signal });
    assert.equal(transport.fetch(request), promise);
    assert.equal(calls.at(-1)![0], request);
    assert.equal(calls.at(-1)![1], undefined, 'Request-provided signal is kept inside the original Request');
    target.dispatchEvent(new Event('beforeunload'));
    await assert.rejects(transport.fetch(url, init), { name: 'AbortError' });
    assert.equal(calls.length, 2, 'a late managed request remains blocked before native fetch');
    target.dispatchEvent(new Event('pointerdown'));
    const withoutCaller = transport.fetch(url, prefetch);
    const ownedSignal = calls.at(-1)![1]!.signal!;
    target.dispatchEvent(new Event('beforeunload'));
    assert.equal(ownedSignal.aborted, true, 'fixed Next prefetches without a caller remain owned on older browsers');
    await withoutCaller;
    assert.equal(caller.signal.aborted, false, 'the fallback never takes ownership of the caller controller');
  } finally {
    transport.dispose();
    Object.defineProperty(AbortSignal, 'any', originalAny);
  }
});
