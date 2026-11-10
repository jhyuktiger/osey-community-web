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
const basic = '/academy/bitcoin/wallets-and-keys';
const topic = '/academy/bitcoin/topics/utxo-and-privacy';

function fixture(file: 'bitcoin-topic-link' | 'bitcoin-topic-return-link', href?: string) {
  const location = new URL(href ?? basic, 'https://osey.app');
  const received: Record<string, unknown>[] = [];
  const router = { pathname: location.pathname, search: location.search };
  const browser = { location, addEventListener() {}, removeEventListener() {} };
  const Link = (props: Record<string, unknown>) => {
    received.push(props);
    return React.createElement('a', { href: props.href, className: props.className }, props.children as React.ReactNode);
  };
  const source = readFileSync(new URL(`../src/components/${file}.tsx`, import.meta.url), 'utf8');
  const { code } = swc.transformSync(source, { filename: file + '.tsx',
    jsc: { parser: { syntax: 'typescript', tsx: true }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' }, module: { type: 'commonjs' } });
  const module = { exports: {} as Record<string, React.ComponentType<Record<string, unknown>>> };
  vm.runInNewContext(code, { module, exports: module.exports, URL, window: browser,
    require(id: string) {
      if (id === 'react') return { ...React, useSyncExternalStore: (_subscribe: unknown, snapshot: () => unknown, serverSnapshot: () => unknown) => href ? snapshot() : serverSnapshot() };
      if (id === 'next/navigation') return { usePathname: () => router.pathname, useSearchParams: () => new URLSearchParams(router.search) };
      if (id.includes('bitcoin-topic-origin')) return origin;
      if (id.includes('intent-link')) return { IntentLink: Link };
      if (id === 'lucide-react') return { ArrowLeft: () => React.createElement('svg', { 'aria-hidden': true }) };
      return require(id);
    },
  });
  const name = file === 'bitcoin-topic-link' ? 'BitcoinTopicLink' : 'BitcoinTopicReturnLink';
  return { location, router, received,
    render(props: Record<string, unknown>) { return renderToStaticMarkup(React.createElement(module.exports[name], props)); },
  };
}

test('server topic links already contain an explicit return; hydrated links preserve only validated basic search state', () => {
  const props = { locale: 'ko', lessonSlug: 'wallets-and-keys', topicSlug: 'utxo-and-privacy', children: '주제 읽기', className: 'existing-related-link' };
  const server = fixture('bitcoin-topic-link');
  assert.match(server.render(props), /주제 읽기/);
  assert.equal(server.received[0].href, origin.bitcoinTopicHref('ko', 'wallets-and-keys', 'utxo-and-privacy'));
  assert.equal(server.received[0].className, 'existing-related-link');
  const current = `${basic}?${new URLSearchParams({ from: '/search?q=keys&shown=48' })}#bitcoin-answer`;
  const client = fixture('bitcoin-topic-link', current);
  client.render(props);
  assert.equal(client.received[0].href, origin.bitcoinTopicHref('ko', 'wallets-and-keys', 'utxo-and-privacy', current));
  assert.equal(origin.bitcoinTopicReturn(topic, new URL(String(client.received[0].href), 'https://osey.app').search, '#topic-summary')?.target,
    `${basic}?${new URLSearchParams({ from: '/search?q=keys&shown=48' })}#bitcoin-continue`);
});

test('a topic return preserves server fallback and direct/search/malformed entry fallback without a false basic label', () => {
  const props = { locale: 'ko', topicSlug: 'utxo-and-privacy', fallback: React.createElement('a', { href: '/academy/bitcoin#bitcoin-group-technology' }, '기술 주제') };
  for (const href of [undefined, topic + '#topic-summary', `${topic}?from=%2Fsearch%3Fq%3Dkeys#topic-summary`,
    `${topic}?%66rom=${encodeURIComponent(basic + '#bitcoin-continue')}#topic-summary`,
    origin.bitcoinTopicHref('ko', 'wallets-and-keys', 'utxo-and-privacy') + '&bad=1']) {
    const page = fixture('bitcoin-topic-return-link', href);
    assert.match(page.render(props), /기술 주제/);
    assert.equal(page.received.length, 0);
  }
});

test('a validated topic return renders its literal continuation and refuses stale context at navigation', () => {
  const href = origin.bitcoinTopicHref('ko', 'wallets-and-keys', 'utxo-and-privacy');
  const page = fixture('bitcoin-topic-return-link', href);
  const props = { locale: 'ko', topicSlug: 'utxo-and-privacy', className: 'text-link back-link', fallback: '목록' };
  assert.match(page.render(props), /기초 학습으로 돌아가기/);
  assert.equal(page.received[0].href, basic + '#bitcoin-continue');
  assert.equal(page.received[0].className, 'text-link back-link');
  const navigate = page.received[0].onNavigate as (event: { preventDefault(): void }) => void;
  let prevented = false;
  navigate({ preventDefault() { prevented = true; } });
  assert.equal(prevented, false);
  page.location.search = '?from=%2Fsearch';
  navigate({ preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
});

test('a stale router snapshot or wrong expected topic cannot claim a validated basic return', () => {
  const href = origin.bitcoinTopicHref('ko', 'wallets-and-keys', 'utxo-and-privacy');
  const props = { locale: 'ko', topicSlug: 'utxo-and-privacy', fallback: '목록' };
  const page = fixture('bitcoin-topic-return-link', href);
  page.router.pathname = '/academy/bitcoin/topics/money-history';
  assert.match(page.render(props), /목록/);
  assert.equal(page.received.length, 0);
  const wrong = fixture('bitcoin-topic-return-link', href);
  assert.match(wrong.render({ ...props, topicSlug: 'money-history' }), /목록/);
  assert.equal(wrong.received.length, 0);
});
