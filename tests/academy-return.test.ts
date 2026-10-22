import assert from 'node:assert/strict';
import { test } from 'node:test';
import { academyListReturnTarget, academyResultHref, getAcademyReturnTarget, parseAcademyListPosition } from '../src/lib/academy-return.ts';

test('academy return URLs preserve search and a published category in a canonical route', () => {
  assert.equal(getAcademyReturnTarget('/academy?category=사업+구상&q=계획&ignored=1'), '/academy?q=%EA%B3%84%ED%9A%8D&category=%EC%82%AC%EC%97%85+%EA%B5%AC%EC%83%81');
  assert.equal(academyListReturnTarget({ q: 'node', category: 'ODS·참여' }), '/academy?q=node&category=ODS%C2%B7%EC%B0%B8%EC%97%AC');
  assert.equal(academyListReturnTarget({ q: '', category: '전체' }), '/academy');
});

test('academy return destinations reject external, normalized, encoded and unrelated paths', () => {
  for (const value of [null, '', 'https://example.com/academy', '//example.com/academy', '/academy/../nodes', '/academy/', '/academy/01', '/guides?q=node', '%2Facademy', '/%61cademy?q=node', '/academy#curriculum-title', '/academy\\?q=node', '/academy\n?q=node']) {
    assert.equal(getAcademyReturnTarget(value), '/academy', String(value));
  }
});

test('academy query validation bounds search and discards unsupported category and keys', () => {
  assert.equal(getAcademyReturnTarget('/academy?category=bad&from=%2Fnodes'), '/academy');
  assert.equal(getAcademyReturnTarget('/academy?category=전체&q=first&q=second'), '/academy?q=first');
  assert.equal(new URLSearchParams(getAcademyReturnTarget(`/academy?q=${'가'.repeat(170)}`).split('?')[1]).get('q'), '가'.repeat(160));
  assert.equal(getAcademyReturnTarget(`/academy?q=${'x'.repeat(4100)}`), '/academy');
});

test('academy result links encode validated list routes once and accept only eight lesson IDs', () => {
  assert.equal(academyResultHref('08', '/academy?q=node'), '/academy/08?from=%2Facademy%3Fq%3Dnode');
  assert.equal(academyResultHref('01', '//example.com'), '/academy/01?from=%2Facademy');
  for (const id of ['1', '09', '../nodes', '01?from=//example.com']) assert.equal(academyResultHref(id, '/academy'), '/academy');
});

test('supplement links retain list and learning context while accepting only a video on the same lesson', () => {
  assert.equal(academyResultHref('06', '/academy?q=VIP', 'page', 'rewards', '06-1'), '/academy/06?from=%2Facademy%3Fq%3DVIP&learning=rewards#video-05-1');
  assert.equal(academyResultHref('06', null, 'page', null, '06'), '/academy/06#video-05');
  assert.equal(academyResultHref('06', null, 'reading', null, '06-1'), '/academy/06#lesson-summary');
  for (const key of ['06-2', '06-1#private', '05', 'https://example.com', '../support']) {
    assert.equal(academyResultHref('06', null, 'page', null, key), '/academy/06');
  }
  assert.equal(academyResultHref('05', null, 'page', null, '06-1'), '/academy/05');
});

test('academy list positions reject unrelated lessons, routes and unbounded coordinates', () => {
  assert.deepEqual(parseAcademyListPosition(JSON.stringify({ id: '08', target: '/academy?category=사업+구상&q=계획', scrollY: 900, offset: 120, ignored: true })), { id: '08', target: '/academy?q=%EA%B3%84%ED%9A%8D&category=%EC%82%AC%EC%97%85+%EA%B5%AC%EC%83%81', scrollY: 900, offset: 120 });
  for (const value of [null, {}, { id: '09', target: '/academy', scrollY: 0, offset: 0 }, { id: '01', target: '//example.com', scrollY: 0, offset: 0 }, { id: '01', target: '/academy', scrollY: -1, offset: 0 }, { id: '01', target: '/academy', scrollY: 100001, offset: 0 }, { id: '01', target: '/academy', scrollY: 100, offset: 10001 }, { id: '01', target: '/academy', scrollY: '100', offset: 0 }]) assert.equal(parseAcademyListPosition(JSON.stringify(value)), null);
  assert.equal(parseAcademyListPosition(null), null);
  assert.equal(parseAcademyListPosition('{broken'), null);
});


test('published video intent opens its own player without changing reading identity or context', () => {
  for (const [key, episode] of [['01','01'],['05','02'],['03','03'],['04','04'],['06','05']]) {
    assert.equal(academyResultHref(key, null, 'page', null, key), `/academy/${key}#video-${episode}`);
    assert.equal(academyResultHref(key, null, 'reading', null, key), `/academy/${key}#lesson-summary`);
  }
  assert.equal(academyResultHref('06', '/academy?q=VIP', 'page', 'rewards', '06'), '/academy/06?from=%2Facademy%3Fq%3DVIP&learning=rewards#video-05');
  assert.equal(academyResultHref('06', null), '/academy/06', 'Old guide URLs remain valid');
});

test('published-video positions distinguish primary and supplement rows on the same reading guide', () => {
  for (const videoKey of ['06', '06-1']) {
    const position = { id: '06', videoKey, target: '/academy', scrollY: 600, offset: 120 };
    assert.deepEqual(parseAcademyListPosition(JSON.stringify(position)), position);
  }
});

test('published-video positions reject keys outside the saved reading guide and malformed keys', () => {
  for (const videoKey of ['05', '06-2', '06-1"]', '../nodes', '', null, 6]) {
    assert.equal(parseAcademyListPosition(JSON.stringify({ id: '06', videoKey, target: '/academy', scrollY: 600, offset: 120 })), null, String(videoKey));
  }
});
