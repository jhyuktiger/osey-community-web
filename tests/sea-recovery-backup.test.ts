import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error Standalone browser module has no build step.
import { formatRecoveryBackup, parseRecoveryBackup, restoreRecoveryBackup } from '../public/sea/recovery-backup.js';

const ROOM = '44444444-4444-4444-8444-444444444444';
const OTHER_ROOM = '55555555-5555-4555-8555-555555555555';
const CODE = 'osey-' + 'a'.repeat(64);

test('a private backup carries its original beach and accepts legacy codes in their current room', () => {
  const backup = formatRecoveryBackup(CODE, ROOM);
  assert.equal(backup, 'osey-v1.' + ROOM + '.' + 'a'.repeat(64));
  assert.deepEqual(parseRecoveryBackup('  ' + backup + '\n', OTHER_ROOM), { roomId: ROOM, code: CODE });
  assert.deepEqual(parseRecoveryBackup(CODE, ROOM), { roomId: ROOM, code: CODE });
  for (const value of ['https://osey.app/sea?room=' + ROOM + '#code=' + CODE, backup + '.extra', backup.replace(ROOM, '../session'), 'osey-' + 'a'.repeat(63), null]) {
    assert.equal(parseRecoveryBackup(value, ROOM), null);
  }
  assert.equal(parseRecoveryBackup(CODE, 'not-a-room'), null);
});

test('restoring a backup first opens a clean session in the saved beach without submitting local profile preferences', async () => {
  const requests: {path:string;options:any}[] = [];
  const restored = await restoreRecoveryBackup({
    backup: { roomId: ROOM, code: CODE },
    request: async (path:string, options:any) => { requests.push({path, options}); return {}; },
  });
  assert.equal(restored, ROOM);
  assert.deepEqual(requests, [
    { path:'/api/sea/session', options:{method:'POST', body:{roomId:ROOM}} },
    { path:'/api/sea/rooms/' + ROOM + '/recovery', options:{method:'POST', body:{action:'redeem', code:CODE}} },
  ]);
  assert.equal(requests.some(({path}) => path.includes(CODE)), false);
});

test('an unsuccessful room session never consumes a one-use recovery code', async () => {
  const paths:string[] = [];
  await assert.rejects(restoreRecoveryBackup({backup:{roomId:ROOM,code:CODE}, request:async(path:string) => { paths.push(path); throw Error('room unavailable'); }}), /room unavailable/);
  assert.deepEqual(paths, ['/api/sea/session']);
});
