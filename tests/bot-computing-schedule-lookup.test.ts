import assert from 'node:assert/strict';
import test from 'node:test';
import { botComputingSchedule } from '../src/data/bot-computing-schedule.ts';

const helper = await import('../src/lib/bot-computing-schedule-lookup.ts').catch((error: NodeJS.ErrnoException) => {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
  return null;
});

test('a subscription date at either end of every period returns the original published row', () => {
  assert.ok(helper, 'a subscription date can select a published BOT schedule');
  const boundaries = [
    ['2026-11-15'],
    ['2026-11-16', '2026-11-20'],
    ['2026-11-21', '2026-11-25'],
    ['2026-11-26', '2026-11-30'],
    ['2026-12-01', '2026-12-05'],
    ['2026-12-06', '2026-12-10'],
  ];
  for (const [index, dates] of boundaries.entries()) {
    for (const date of dates) {
      const result = helper.lookupBotComputingSchedule(date);
      assert.equal(result.status, 'matched', date);
      if (result.status === 'matched') assert.equal(result.row, botComputingSchedule.rows[index], date);
    }
  }
});

test('the first published period accepts earlier valid calendar dates without inventing a start', () => {
  assert.ok(helper);
  for (const date of ['0001-01-01', '1900-02-28', '2000-02-29', '2024-02-29', '2026-11-14']) {
    const result = helper.lookupBotComputingSchedule(date);
    assert.equal(result.status, 'matched', date);
    if (result.status === 'matched') assert.equal(result.row, botComputingSchedule.rows[0], date);
  }
});

test('dates after the final published subscription period never invent another payment cycle', () => {
  assert.ok(helper);
  for (const date of ['2026-12-11', '2026-12-12', '2026-12-16', '2027-01-01', '9999-12-31']) {
    assert.deepEqual(helper.lookupBotComputingSchedule(date), { status: 'unpublished' }, date);
  }
});

test('blank, malformed and impossible dates cannot produce a schedule result', () => {
  assert.ok(helper);
  const invalid: unknown[] = [
    '', ' ', null, undefined, 20261115, {}, ['2026-11-15'],
    '2026-2-01', '2026-02-1', '2026/11/15', '2026-11-15T00:00:00Z',
    ' 2026-11-15', '2026-11-15 ', '2026-11-15\n', '2026-11-15junk',
    '0000-01-01', '2026-00-15', '2026-13-15', '2026-11-00', '2026-11-31',
    '2026-02-29', '1900-02-29', '2026-04-31', '2026-12-32',
  ];
  for (const value of invalid) assert.deepEqual(helper.lookupBotComputingSchedule(value), { status: 'invalid' });
});
