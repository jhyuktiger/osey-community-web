import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as origin from '../src/i18n/bitcoin-topic-origin.ts';

const require = createRequire(import.meta.url);
const swc = require('next/dist/build/swc');
await swc.loadBindings();
const from = '/academy/bitcoin/money-and-trust?from=%2Fsearch%3Fq%3Dmoney%26shown%3D48#bitcoin-continue';
const current = '/academy/bitcoin/topics/bitcoin-origins?' + new URLSearchParams({ from }) + '#topic-summary';
const destination = '/academy/bitcoin/topics/cryptography-and-consensus';
const expected = destination + '?' + new URLSearchParams({ from, via: 'bitcoin-origins' }) + '#topic-summary';

function fixture(href?: string) {
  const location = new URL(href ?? '/academy/bitcoin/topics/bitcoin-origins', 'https://osey.app');
  const router = { pathname: location.pathname, search: location.search };
  const received: Record<string, unknown>[] = [];
  const source = readFileSync(new URL('../src/components/bitcoin-topic-link.tsx', import.meta.url), 'utf8');
  const { code } = swc.transformSync(source, { filename: 'bitcoin-topic-link.tsx',
    jsc: { parser: { syntax: 'typescript', tsx: true }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' }, module: { type: 'commonjs' } });
  const module = { exports: {} as Record<string, React.ComponentType<Record<string, unknown>>> };
  vm.runInNewContext(code, { module, exports: module.exports, URL,
    window: { location, addEventListener() {}, removeEventListener() {} },
    require(id: string) {
      if (id === 'react') return { ...React, useSyncExternalStore: (_subscribe: unknown, snapshot: () => unknown, serverSnapshot: () => unknown) => href ? snapshot() : serverSnapshot() };
      if (id === 'next/navigation') return { usePathname: () => router.pathname, useSearchParams: () => new URLSearchParams(router.search) };
      if (id.includes('bitcoin-topic-origin')) return origin;
      if (id.includes('intent-link')) return { IntentLink: (props: Record<string, unknown>) => {
        received.push(props);
        return React.createElement('a', { href: props.href, className: props.className }, props.children as React.ReactNode);
      } };
      return require(id);
    },
  });
  return { location, router, received, render() {
    const Component = module.exports.BitcoinRelatedTopicLink;
    assert.equal(typeof Component, 'function', 'related topic cards must preserve their validated basic origin');
    return renderToStaticMarkup(React.createElement(Component, { locale: 'ko', currentTopicSlug: 'bitcoin-origins', topicSlug: 'cryptography-and-consensus', className: 'existing-topic-card', children: 'Related topic' }));
  } };
}

test('hydrated related topic links carry the original basic and search through the next published topic', () => {
  const page = fixture(current);
  assert.match(page.render(), /Related topic/);
  assert.equal(page.received[0].href, expected);
  assert.equal(page.received[0].className, 'existing-topic-card');
});

test('server, direct and direct-search related topic links keep the original plain destination', () => {
  for (const href of [undefined, '/academy/bitcoin/topics/bitcoin-origins#topic-summary',
    '/academy/bitcoin/topics/bitcoin-origins?from=%2Fsearch%3Fq%3Dmoney#topic-summary']) {
    const page = fixture(href);
    page.render();
    assert.equal(page.received[0].href, destination, href ?? 'server fallback');
  }
});

test('a stale browser or router context cannot send a related topic link with the previous basic origin', () => {
  const page = fixture(current);
  page.render();
  const navigate = page.received[0].onNavigate as (event: { preventDefault(): void }) => void;
  let prevented = false;
  navigate({ preventDefault() { prevented = true; } });
  assert.equal(prevented, false);
  page.location.search = '?from=%2Fsearch';
  navigate({ preventDefault() { prevented = true; } });
  assert.equal(prevented, true);

  const stale = fixture(current);
  stale.router.pathname = '/academy/bitcoin/topics/money-history';
  stale.render();
  assert.equal(stale.received[0].href, destination);
});
