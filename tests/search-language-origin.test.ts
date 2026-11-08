import assert from 'node:assert/strict';
import test from 'node:test';
import { LOCALES, languageHref } from '../src/i18n/locales.ts';

// Losing from, shown, or the current fragment breaks a concrete translated return.
test('all 49 language pairs retain a valid search origin and the actual detail fragment', () => {
  for (const source of LOCALES) for (const target of LOCALES) {
    const fromPrefix = source === 'ko' ? '' : `/${source}`;
    const toPrefix = target === 'ko' ? '' : `/${target}`;
    for (const [path, hash] of [
      ['/guides/node-basics', ''], ['/academy/05', '#lesson-summary'], ['/academy/02', '#video-06'], ['/academy/06', '#video-05-1'], ['/academy/08', '#stockfi-update'],
      ['/academy/bitcoin/wallets-and-keys', '#bitcoin-summary'], ['/academy/bitcoin/topics/utxo-and-privacy', '#topic-summary'], ['/support', '#qa-node-price-supply'],
    ]) {
      const current = `${fromPrefix}${path}?${new URLSearchParams({ from: `${fromPrefix}/search?q=node&shown=48` })}${hash}`;
      const translated = new URL(languageHref(current, target), 'https://osey.app');
      assert.equal(translated.pathname, `${toPrefix}${path}`, `${source} → ${target}`);
      assert.equal(translated.searchParams.get('from'), `${toPrefix}/search?q=node&shown=48`, `${source} → ${target}: ${path}`);
      assert.equal(translated.hash, hash);
      const back = new URL(languageHref(languageHref(current, target), source), 'https://osey.app');
      assert.equal(back.searchParams.get('from'), `${fromPrefix}/search?q=node&shown=48`);
    }
  }
});

test('language switching never upgrades aliased, duplicated, cross-locale or wrong-page search context', () => {
  for (const current of [
    '/academy/01?%66rom=%2Fsearch#lesson-summary', '/academy/01?from=%2Fsearch&from=%2Fsearch#lesson-summary', '/academy/01?from=%2Fsearch&%66rom=%2Fsearch#lesson-summary',
    '/academy/01?from=%2Fen%2Fsearch#lesson-summary', '/en/academy/01?from=%2Fsearch#lesson-summary',
    '/academy/02?from=%2Fsearch#video-02', '/academy/06?from=%2Fsearch#video-05-2', '/academy/01?from=%2Fsearch&learning=overview#lesson-summary',
    '/academy/01?from=%2Fsearch%3Fq%3Da%26q%3Db#lesson-summary', '/academy/01?from=%2Fsearch%3Fshown%3D25#lesson-summary',
    '/academy/01?from=%2Fsearch%3Fq%3D' + 'x'.repeat(161) + '#lesson-summary', '/academy/01?from=%2Fsearch%3F%2571%3Da#lesson-summary',
    '/support?from=%2Fsearch#inquiry', '/support?from=%2Fsearch#faq-1', '/support?from=%2Fsearch&inquiry=guide-node-basics#qa-node-price-supply',
    '/about?from=%2Fsearch', '/guides/missing?from=%2Fsearch', '/academy/../academy/01?from=%2Fsearch#lesson-summary', '/%61cademy/01?from=%2Fsearch#lesson-summary', '/academy/01?from=%2Fsearch#lesson-summary ',
  ]) assert.equal(new URL(languageHref(current, 'ja'), 'https://osey.app').searchParams.has('from'), false, current);
});
