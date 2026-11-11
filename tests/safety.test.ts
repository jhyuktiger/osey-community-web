import test from 'node:test';
import assert from 'node:assert/strict';
import { safeExternalUrl, youtubeVideoId } from '../src/lib/safety.ts';

test('market disclosure sources allow only the reviewed SEC and Binance directories', () => {
  for (const url of ['https://www.sec.gov/edgar/search/', 'https://www.binance.com/en/support/announcement/list/48']) {
    assert.equal(safeExternalUrl(url), url);
    assert.equal(safeExternalUrl(`${url}?ref=other`), null);
    assert.equal(safeExternalUrl(`${url}#other`), null);
  }
  assert.equal(safeExternalUrl('https://www.binance.com/en/trade/BTC_USDT'), null);
});
import { matchesQuery, searchableSections } from '../src/lib/search.ts';
import { bitcoinResources } from '../src/data/bitcoin-academy.ts';

test('StockFi references allow only the reviewed public homepages and exact release', () => {
  const release = 'https://www.globenewswire.com/de/news-release/2026/11/06/3397674/0/en/stockfi-announces-phased-launch-of-u-s-stock-tokenization-platform-on-bsc-bridging-traditional-equities-with-the-meme-ecosystem.html';
  for (const url of ['https://stockfi.notion.site/', 'https://stockfi.pro/', release]) assert.equal(safeExternalUrl(url), url);
  for (const url of [
    'https://stockfi.net/', 'https://stockfi.pro/#/node-sale', 'https://stockfi.pro/?ref=someone',
    'https://stockfi.pro/admin', 'https://stockfi.notion.site/unknown', 'https://stockfi.pro.evil.test/',
    'http://stockfi.pro/', 'https://user@stockfi.pro/', 'https://stockfi.pro:443/', `${release}?ref=x`,
    'https://www.globenewswire.com/another-article',
  ]) assert.equal(safeExternalUrl(url), null, url);
});

test('Bitcoin references open only the exact reviewed public documents', () => {
  for (const { url } of bitcoinResources) assert.equal(safeExternalUrl(url), url, url);
  for (const url of [
    'https://bitcoin.org/en/download',
    'https://bitcoin.org/en/faq?ref=someone',
    'https://bitcoin.org/en/faq#other',
    'https://bitcoin.org:443/en/faq',
    'https://user@bitcoin.org/en/faq',
    'http://bitcoin.org/en/faq',
    'https://bitcoin.org.evil.test/en/faq',
    'https://github.com/bitcoin/bips/settings',
    'https://github.com/lightning/bolts/issues/new',
    'https://atomicbtc.notion.site/another-page',
    'https://developer.bitcoin.org/devguide/transactions.html?redirect=https://evil.test',
  ]) assert.equal(safeExternalUrl(url), null, url);
});

test('only explicitly allowed HTTPS resource links can leave the site', () => {
  assert.equal(safeExternalUrl('https://www.botchain.ai/'), 'https://www.botchain.ai/');
  for (const url of ['javascript:alert(1)', 'http://www.botchain.ai', 'https://www.botchain.ai.evil.test', 'https://evil.test', 'https://user:secret@www.botchain.ai', 'https://www.botchain.ai:444', 'https://www.botchain.ai/?ref=someone', 'https://www.botchain.ai/?redirect=https://evil.test']) {
    assert.equal(safeExternalUrl(url), null, url);
  }
});

test('guide search indexes only displayed words, never hidden JSON schema keys', () => {
  const text = searchableSections([{ title: '노드 조건', text: '비교 안내', bullets: ['OneAI 구독'], table: { headers: ['유형', '금액'], rows: [['탐험가', '1,000 U']], caption: '자료상 노드' } }]);
  assert.equal(matchesQuery(text, 'node 1000'), true);
  assert.equal(matchesQuery(text, 'oneai'), true);
  for (const query of ['text', 'title', 'rows', 'headers', 'caption', 'bullets']) assert.equal(matchesQuery(text, query), false, query);
});
test('approved OSEY channel and ODYSSEY home allow only the exact read-only destinations', () => {
  for (const url of ['https://www.odyssey.site/#/staking', 'https://www.youtube.com/@Osey-j7t#other']) assert.equal(safeExternalUrl(url), null, url);
  for (const url of ['https://www.youtube.com/@Osey-j7t', 'https://www.odyssey.site/']) assert.equal(safeExternalUrl(url), url);
  for (const url of ['https://www.youtube.com/@SomeoneElse', 'https://www.youtube.com/watch?v=AbCdef123_-', 'https://www.youtube.com/@Osey-j7t?ref=someone', 'https://www.odyssey.site/signup', 'https://www.odyssey.site/?ref=someone', 'https://www.odyssey.site.evil.test/', 'https://user@www.odyssey.site/', 'http://www.odyssey.site/']) assert.equal(safeExternalUrl(url), null, url);
});
test('YouTube uses a validated actual video ID, never a fabricated player URL', () => {
  assert.equal(youtubeVideoId('https://youtu.be/AbCdef123_-'), 'AbCdef123_-');
  assert.equal(youtubeVideoId('https://www.youtube.com/watch?v=AbCdef123_-'), 'AbCdef123_-');
  for (const url of ['', 'https://evil.test/watch?v=AbCdef123_-', 'https://youtube.com.evil.test/watch?v=AbCdef123_-', 'https://youtu.be/short', 'https://user@youtu.be/AbCdef123_-']) assert.equal(youtubeVideoId(url), null);
});
test('approved Shorts links extract only a validated YouTube video ID', () => {
  for (const url of ['https://youtube.com/shorts/lgdE_U85d4I?feature=share', 'https://www.youtube.com/shorts/lgdE_U85d4I']) {
    assert.equal(youtubeVideoId(url), 'lgdE_U85d4I', url);
  }
  for (const url of ['https://youtube.com.evil.test/shorts/lgdE_U85d4I', 'http://youtube.com/shorts/lgdE_U85d4I', 'https://user@youtube.com/shorts/lgdE_U85d4I', 'https://youtube.com:444/shorts/lgdE_U85d4I', 'https://youtube.com/shorts/short', 'https://youtube.com/shorts/lgdE_U85d4I/other', 'https://youtube.com/shorts/lgdE_U85d4I%22']) {
    assert.equal(youtubeVideoId(url), null, url);
  }
});
test('existing bilingual search recognizes aliases, token conjunction and price punctuation', () => {
  assert.equal(matchesQuery('ODS 스테이킹 1,000 U', 'staking 1000'), true);
  assert.equal(matchesQuery('BOT Chain 노드', '봇체인 node'), true);
  assert.equal(matchesQuery('OneAI 구독', 'one ai'), true);
  assert.equal(matchesQuery('Explorer 노드 1,000 U', 'node captain'), false);
  assert.equal(matchesQuery('가이드', '    '), true);
  assert.equal(matchesQuery('가입 준비', '<script>alert(1)</script>'), false);
});
