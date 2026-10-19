import test from 'node:test';
import assert from 'node:assert/strict';
import { quantityText, readingTimeText, secondaryDisplayName, formatDisplayName } from '../src/i18n/quantity-labels.ts';

test('month counts select singular and plural words with a separating space', () => {
  assert.equal(quantityText('en', 'months', 1), '1 month');
  assert.equal(quantityText('en', 'months', 6), '6 months');
  assert.equal(quantityText('es', 'months', 1), '1 mes');
  assert.equal(quantityText('es', 'months', 6), '6 meses');
});

test('reading minutes keep Indonesian spacing and Korean compact units', () => {
  assert.equal(quantityText('id', 'minutes', 1), '1 menit');
  assert.equal(quantityText('id', 'minutes', 4), '4 menit');
  assert.equal(quantityText('ko', 'minutes', 1), '1분');
  assert.equal(quantityText('ko', 'minutes', 4), '4분');
  assert.equal(readingTimeText('id', 1), 'Sekitar 1 menit');
  assert.equal(readingTimeText('id', 4), 'Sekitar 4 menit');
  assert.equal(readingTimeText('ko', 1), '약 1분');
  assert.equal(readingTimeText('ko', 4), '약 4분');
});

test('complete quantities keep the existing units across all six languages', () => {
  assert.equal(quantityText('ko', 'months', 1), '1개월');
  assert.equal(quantityText('zh-CN', 'months', 6), '6个月');
  assert.equal(quantityText('ja', 'months', 6), '6か月');
  assert.equal(quantityText('id', 'months', 6), '6 bulan');
  assert.equal(readingTimeText('en', 1), 'About 1 minute');
  assert.equal(readingTimeText('en', 4), 'About 4 minutes');
  assert.equal(readingTimeText('es', 1), 'Aprox. 1 minuto');
  assert.equal(readingTimeText('es', 4), 'Aprox. 4 minutos');
  assert.equal(readingTimeText('zh-CN', 4), '约4分钟');
  assert.equal(readingTimeText('ja', 4), '約4分');
});

test('node names suppress a normalized duplicate while keeping distinct translations', () => {
  assert.equal(secondaryDisplayName('Explorer', 'Explorer'), null);
  assert.equal(secondaryDisplayName('  explorer ', 'Explorer'), null);
  assert.equal(secondaryDisplayName('Ｅｘｐｌｏｒｅｒ', 'Explorer'), null);
  assert.equal(secondaryDisplayName('탐험가', 'Explorer'), 'Explorer');
  assert.equal(secondaryDisplayName('Explorador', 'Explorer'), 'Explorer');
  assert.equal(formatDisplayName('Explorer', 'Explorer'), 'Explorer');
  assert.equal(formatDisplayName('탐험가', 'Explorer'), '탐험가 Explorer');
  assert.equal(formatDisplayName('Explorador', 'Explorer'), 'Explorador Explorer');
});
