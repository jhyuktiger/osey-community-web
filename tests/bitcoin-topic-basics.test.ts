import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { bitcoinLessons } from '../src/data/bitcoin-academy.ts';
import * as connections from '../src/data/bitcoin-lesson-connections.ts';
import { bitcoinStudyGuides } from '../src/data/bitcoin-study.ts';
import * as origin from '../src/i18n/bitcoin-topic-origin.ts';
import * as basicOrigin from '../src/i18n/bitcoin-topic-basic-origin.ts';
import { loadDocumentLink } from './helpers/document-link.ts';

const require = createRequire(import.meta.url);
const swc = require('next/dist/build/swc');
await swc.loadBindings();
type Component = React.ComponentType<Record<string, unknown>>;

function loadComponent(file: string, dependencies: Record<string, unknown> = {}, browser?: object) {
  const source = readFileSync(new URL(`../src/components/${file}.tsx`, import.meta.url), 'utf8');
  const { code } = swc.transformSync(source, { filename: file + '.tsx',
    jsc: { parser: { syntax: 'typescript', tsx: true }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' }, module: { type: 'commonjs' } });
  const module = { exports: {} as Record<string, Component> };
  vm.runInNewContext(code, { module, exports: module.exports, URL, ...(browser ? { window: browser } : {}),
    require(id: string) {
      if (Object.hasOwn(dependencies, id)) return dependencies[id];
      if (id === '@/i18n/document-link') return { __esModule: true, default: loadDocumentLink().default };
      if (id === '@/data/bitcoin-academy') return { bitcoinLessons };
      if (id === '@/data/bitcoin-lesson-connections') return connections;
      if (id.endsWith('.css')) return { __esModule: true, default: new Proxy({}, { get: (_target, name) => name }) };
      return require(id);
    },
  });
  return module.exports;
}

function basicLinks(href?: string) {
  const location = new URL(href ?? '/academy/bitcoin/topics/custody-and-backups', 'https://osey.app');
  const browser = { location, addEventListener() {}, removeEventListener() {} };
  const IntentLink = loadComponent('intent-link', {
    '@/lib/intent-prefetch': { allowsIntentPrefetch: () => false },
  }, browser).IntentLink;
  return loadComponent('bitcoin-topic-basic-links', {
    react: { ...React, useSyncExternalStore: (_subscribe: unknown, snapshot: () => unknown, serverSnapshot: () => unknown) => href ? snapshot() : serverSnapshot() },
    'next/navigation': { usePathname: () => location.pathname, useSearchParams: () => location.searchParams },
    './intent-link': { IntentLink },
    '@/i18n/bitcoin-topic-basic-origin': basicOrigin,
    '@/lib/bitcoin-topic-basic-history': {},
  }, browser);
}

function basics(topicSlug = 'custody-and-backups', href?: string) {
  return React.createElement(loadComponent('bitcoin-topic-basics', {
    './bitcoin-topic-basic-links': basicLinks(href),
  }).BitcoinTopicBasics, { topicSlug, locale: 'ko' });
}

function fallbackFixture(href?: string) {
  const location = new URL(href ?? '/academy/bitcoin/topics/custody-and-backups', 'https://osey.app');
  const browser = { location, addEventListener() {}, removeEventListener() {} };
  const router = { pathname: location.pathname, search: location.search };
  const IntentLink = loadComponent('intent-link', {
    // Navigation is not activated in these render tests.
    '@/lib/intent-prefetch': { allowsIntentPrefetch: () => false },
  }, browser).IntentLink;
  const { BitcoinTopicReturnLink } = loadComponent('bitcoin-topic-return-link', {
    react: { ...React, useSyncExternalStore: (_subscribe: unknown, snapshot: () => unknown, serverSnapshot: () => unknown) => href ? snapshot() : serverSnapshot() },
    'next/navigation': { usePathname: () => router.pathname, useSearchParams: () => new URLSearchParams(router.search) },
    './intent-link': { IntentLink },
    '@/i18n/bitcoin-topic-origin': origin,
  }, browser);
  return {
    router,
    render: () => renderToStaticMarkup(React.createElement(BitcoinTopicReturnLink, {
      locale: 'ko', topicSlug: 'custody-and-backups', fallback: basics(),
    })),
  };
}

test('every published topic offers one or two distinct existing basic lessons', () => {
  const basics = (connections as Record<string, unknown>).bitcoinTopicBasics as Readonly<Record<string, readonly string[]>> | undefined;
  assert.ok(basics, 'Topics need their own compact prerequisite mapping');
  assert.deepEqual(Object.keys(basics).sort(), bitcoinStudyGuides.map(guide => guide.slug).sort());
  for (const guide of bitcoinStudyGuides) {
    const ids: readonly string[] = basics[guide.slug];
    assert.ok(ids.length >= 1 && ids.length <= 2, guide.slug);
    assert.equal(new Set(ids).size, ids.length, `${guide.slug}: repeated prerequisite`);
    for (const id of ids) {
      assert.equal(bitcoinLessons.filter(lesson => lesson.id === id).length, 1, `${guide.slug}: unpublished basic ${id}`);
    }
  }
});

test('topic prerequisites retain every existing basic-to-topic connection', () => {
  const basics = (connections as Record<string, unknown>).bitcoinTopicBasics as Readonly<Record<string, readonly string[]>> | undefined;
  assert.ok(basics, 'Prerequisites must reverse existing optional topic links');
  for (const [id, topics] of Object.entries(connections.bitcoinLessonConnections)) {
    for (const topic of topics) assert.ok(basics[topic]?.includes(id), `${topic}: lost its related basic ${id}`);
  }
});

test('SSR exposes useful basic titles and summary links without reading browser state or marking progress', () => {
  const html = renderToStaticMarkup(basics());
  assert.match(html, /data-bitcoin-topic-basics="custody-and-backups"/);
  assert.match(html, /먼저 읽으면 좋은 기초/);
  assert.match(html, /지갑과 개인키의 역할/);
  assert.match(html, /손실 위험과 사기 예방/);
  assert.match(html, /href="\/academy\/bitcoin\/wallets-and-keys#bitcoin-summary"/);
  assert.match(html, /href="\/academy\/bitcoin\/risks-and-scams#bitcoin-summary"/);
  assert.equal((html.match(/data-bitcoin-basic-link=/gu) ?? []).length, 2);
  assert.doesNotMatch(html, /돌아가기|읽음 표시|완료/);
});

test('unknown or inherited-property topic names cannot invent a prerequisite destination', () => {
  for (const slug of ['not-published', '__proto__', 'constructor', 'toString', '']) {
    assert.equal(renderToStaticMarkup(basics(slug)), '', slug);
  }
});

test('server, direct, search and invalid origins retain prerequisite fallback with no invented return', () => {
  const topic = '/academy/bitcoin/topics/custody-and-backups';
  for (const href of [undefined, topic, topic + '#topic-summary',
    topic + '?from=%2Fsearch%3Fq%3Dwallet#topic-summary',
    topic + '?from=%2Facademy%2Fbitcoin%2Fmoney-and-trust%23bitcoin-continue#topic-summary',
    topic + '?%66rom=%2Facademy%2Fbitcoin%2Fwallets-and-keys%23bitcoin-continue#topic-summary',
  ]) {
    const html = fallbackFixture(href).render();
    assert.match(html, /data-bitcoin-topic-basics="custody-and-backups"/, href ?? 'server fallback');
    assert.match(html, /지갑과 개인키의 역할/);
    assert.doesNotMatch(html, /기초 학습으로 돌아가기|data-bitcoin-topic-return/);
  }
});

test('a validated actual basic origin replaces the prerequisite section with its exact continuation', () => {
  for (const slug of ['wallets-and-keys', 'risks-and-scams']) {
    const page = fallbackFixture(origin.bitcoinTopicHref('ko', slug, 'custody-and-backups'));
    const html = page.render();
    assert.match(html, /기초 학습으로 돌아가기/);
    assert.match(html, new RegExp(`href="/academy/bitcoin/${slug}#bitcoin-continue"`, 'u'));
    assert.doesNotMatch(html, /먼저 읽으면 좋은 기초|data-bitcoin-topic-basics|data-bitcoin-basic-link/);
    page.router.pathname = '/academy/bitcoin/topics/money-history';
    assert.match(page.render(), /data-bitcoin-topic-basics="custody-and-backups"/, 'A stale router cannot hide the usable fallback');
  }
});

test('a topic search links the prerequisite and the prerequisite exposes both explicit return locations', () => {
  const topic = '/academy/bitcoin/topics/custody-and-backups';
  const search = '?' + new URLSearchParams({ from: '/search?q=keys&shown=48' });
  const target = topic + search + '#topic-basic-wallets-and-keys';
  const detour = '/academy/bitcoin/wallets-and-keys?' + new URLSearchParams({ from: target }) + '#bitcoin-summary';
  const html = renderToStaticMarkup(basics('custody-and-backups', topic + search + '#topic-summary'));
  assert.ok(html.includes('href="' + detour + '"'));
  assert.match(html, /id="topic-basic-wallets-and-keys"/);
  const Return = basicLinks(detour).BitcoinTopicBasicReturnLink;
  for (const position of ['summary', 'end']) {
    const rendered = renderToStaticMarkup(React.createElement(Return, { locale: 'ko', lessonSlug: 'wallets-and-keys', position }));
    assert.match(rendered, /읽던 심화 글로 돌아가기/);
    assert.ok(rendered.includes('href="' + target + '"'));
    assert.ok(rendered.includes('data-bitcoin-prerequisite-return="' + position + '"'));
  }
  const Direct = basicLinks('/academy/bitcoin/wallets-and-keys#bitcoin-summary').BitcoinTopicBasicReturnLink;
  assert.equal(renderToStaticMarkup(React.createElement(Direct, { locale: 'ko', lessonSlug: 'wallets-and-keys', position: 'summary' })), '');
});
