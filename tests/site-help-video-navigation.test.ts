import assert from 'node:assert/strict';
import test from 'node:test';
import { siteHelpDestinationHref } from '../src/lib/site-help-video-navigation.ts';

test('returning from a help clip to its current page section retains the visitor selection or search', () => {
  for (const [current, destination] of [
    ['https://osey.app/nodes?nodes=explorer,captain', '/nodes#node-selection-title'],
    ['https://osey.app/staking?period=360', '/staking#staking-selection-title'],
    ['https://osey.app/support?q=node', '/support#site-help-videos'],
    ['https://osey.app/es/support?q=node', '/es/support#site-help-videos'],
  ]) {
    const before = new URL(current);
    const href = siteHelpDestinationHref(before.pathname, destination);
    const after = new URL(href, before);
    assert.equal(after.pathname, before.pathname);
    assert.equal(after.search, before.search);
    assert.equal(after.hash, new URL(destination, before).hash);
    assert.ok(href.startsWith('#'));
  }
});

test('cross-page, explicit-query and neighboring-path destinations retain their authored behavior', () => {
  for (const destination of ['/about#ecosystem', '/nodes?nodes=sage#node-selection-title', '/nodes-extra#topic', '/search', 'https://example.com/nodes#topic']) {
    assert.equal(siteHelpDestinationHref('/nodes', destination), destination);
  }
});
