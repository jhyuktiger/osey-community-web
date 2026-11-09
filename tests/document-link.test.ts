import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { createElement, type ComponentType, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadDocumentLink } from './helpers/document-link.ts';

const require = createRequire(import.meta.url);

test('SSR preserves Link href, ref, events and every caller prefetch policy without browser state', async () => {
  const { loadBindings } = require('next/dist/build/swc');
  await loadBindings();
  const received: Record<string, unknown>[] = [];
  const nextLink = (props: Record<string, unknown>) => {
    received.push(props);
    return createElement('a', { href: props.href }, props.children as ReactNode);
  };
  const Link = loadDocumentLink(nextLink).default as ComponentType<Record<string, unknown>>;
  const href = '/guides/node-basics?from=%2Fsearch%3Fq%3Dnode%26shown%3D48#summary';
  const ref = { current: null };
  const onNavigate = () => {};
  for (const prefetch of [undefined, null, false, true, 'auto']) {
    const html = renderToStaticMarkup(createElement(Link, { href, ref, onNavigate, prefetch }, 'Read'));
    assert.equal(html, `<a href="${href}">Read</a>`);
    const props = received.at(-1)!;
    assert.equal(props.href, href);
    assert.equal(props.ref, ref);
    assert.equal(props.onNavigate, onNavigate);
    assert.equal(props.prefetch, prefetch, `SSR preserves ${String(prefetch)}`);
  }
});
